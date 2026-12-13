# Asynchronous task architecture

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain separating the request–response path from background computation.
    - State the goals of a task framework: define, dispatch, execute and track.
    - Decide when background tasks are and aren't appropriate.
    - Name the two essential components: a messaging system and workers.

!!! prereq "Before you start"
    [Web servers and concurrency](01_web_servers_concurrency.md).

!!! question "Start with a problem"
    A "Download all results as PDF" button takes 40 seconds to build the file. While it runs, the user stares at a spinner, the request may time out, and that server worker can't serve anyone else.

    The fix is to move slow work out of the request: answer at once, and do the work in the background.

---

## Core Architectural Separation

### The Fundamental Problem

As established in [Web servers and concurrency](01_web_servers_concurrency.md), web servers handle HTTP request-response cycles. They are optimized for:
- **Fast responses** (milliseconds to low seconds)
- **High concurrency** (many simultaneous lightweight connections)
- **Stateless request handling**

Heavy compute tasks are the opposite of this:
- **Slow** (seconds, minutes, sometimes hours)
- **Resource-intensive** (CPU, RAM, GPU)
- **Stateful** (need to track progress, store intermediate results)

Trying to run heavy compute inside the web server process is the root cause of all the problems seen in [Web servers and concurrency](01_web_servers_concurrency.md).

### The Solution: Architectural Separation

The key insight is to split responsibilities across two distinct tiers:

```mermaid
flowchart LR
    subgraph web["Web server tier · optimised for speed and I/O"]
        W1["Handle HTTP requests<br/>Serve HTML / JSON / files<br/>Fast business logic<br/>Auth, sessions, validation"]
    end
    subgraph work["Worker tier · optimised for throughput"]
        W2["Heavy CPU/GPU work<br/>Long-running jobs<br/>Bulk external API calls<br/>Batch operations"]
    end
    W1 -- "enqueue task (fast)<br/>via broker" --> W2
```

### What Gets Separated?

| Web Server Handles | Worker Tier Handles |
|---|---|
| Serving HTML pages & templates | Image / video processing |
| REST API responses | Machine learning inference |
| User authentication | Sending bulk emails / SMS |
| File uploads (receiving) | PDF generation |
| Database reads (fast queries) | Large report generation |
| Session management | Web scraping / crawling |
| Input validation | Data aggregation / ETL pipelines |

### Offloading to Specialized Compute Nodes

Workers (compute nodes) are separate processes — they can run:
- On the same machine as the web server (simple setup, shares resources)
- On **separate machines** (dedicated compute servers, GPU machines)
- On **cloud infrastructure** (auto-scaling worker pools, spot instances)

This separation means you can run workers on hardware optimized for compute (high RAM, GPU, many CPU cores) while the web server runs on hardware optimized for network I/O (many small cores, high network bandwidth).

### Independent Scaling

One of the biggest architectural wins of separation is **independent scaling**:

```
Traffic spike (many users):          Heavy compute spike (many uploads):
                                      
Web servers:  [S1][S2][S3][S4]        Web servers:  [S1][S2]
Workers:      [W1]                    Workers:      [W1][W2][W3][W4][W5]

→ Scale web tier horizontally         → Scale worker tier horizontally
  without touching workers              without touching web servers
```

- During a **traffic spike**: scale web servers up, workers stay the same.
- During a **compute spike** (e.g., many uploads): scale workers up, web servers stay the same.
- Each tier scales to its own bottleneck independently — cost-efficient and precise.

---

## Goals of Asynchronous Task Frameworks

An async task framework provides the infrastructure to:

### Goal 1: Task Definition

A way to declare a unit of work — a function or callable — as a "task" that can be dispatched for background execution.

```python
# Example with Celery
@celery.task
def send_welcome_email(user_id):
    user = User.query.get(user_id)
    send_email(user.email, "Welcome!")
```

The framework needs to know:
- **What** to run (the function)
- **What arguments** to pass (serialized and sent via the queue)
- **Which queue** to send it to (routing)

!!! mistake "Common mistake: passing whole objects to a task"
    ```python
    send_receipt.delay(order)        # the object must be serialised and may be stale when the task runs
    send_receipt.delay(order.id)     # pass the ID; the task loads the current order itself
    ```

    Task arguments travel through the broker as JSON, so database objects can't be sent at all, or arrive as an out-of-date copy. Pass IDs and small values, and let the worker read fresh data.

### Goal 2: Dispatch Mechanism ("Fire and Forget" / Execute Later)

A way to submit a task for execution without waiting for it to complete.

```python
# Dispatch immediately — returns instantly, task runs in background
send_welcome_email.delay(user_id=42)

# Schedule for later execution
send_welcome_email.apply_async(user_id=42, countdown=300)  # run in 5 minutes

# Schedule at a specific time
send_welcome_email.apply_async(user_id=42, eta=datetime(2026, 9, 5, 9, 0))
```

- **"Fire and forget"**: Dispatch the task and move on — no waiting.
- The web request handler returns `HTTP 202 Accepted` immediately.
- The task executes asynchronously on a worker, independently of the client connection.

### Goal 3: Asynchronous Execution, Completion, and Status Tracking

The framework must provide a way to:
- **Execute** tasks on workers concurrently
- **Report completion** (success or failure)
- **Track status** (pending → started → success/failure)
- **Store results** (so the caller can retrieve the output later)

```python
# Get a handle to the task
result = send_welcome_email.delay(user_id=42)

# Check status later (polling)
result.status    # "PENDING" | "STARTED" | "SUCCESS" | "FAILURE"
result.ready()   # True if done
result.get()     # Blocking wait for result (use carefully!)
```

**Lifecycle of an async task:**

```
[DISPATCH] → [PENDING] → [STARTED] → [SUCCESS]
                                    ↘ [FAILURE] → [RETRY] → ...
```

---

## Decision Framework: When to Use vs. When NOT to Use Async Tasks

Not every task should be made asynchronous. The key question is:

> **"Does the user's immediate response depend on the result of this operation?"**

### When TO Use Async Tasks

Use async tasks when the user does not need the result right away — when you can return a confirmation immediately and complete the work later.

| Use Case | Why Async? |
|---|---|
| Sending welcome/confirmation emails | User doesn't need to wait for email delivery |
| Generating a PDF report | User can be notified when ready to download |
| Processing an uploaded video | Encoding takes minutes; show "processing..." |
| Sending push notifications to followers | Fan-out to thousands — user doesn't wait |
| Running a machine learning model | Inference can take seconds/minutes |
| Resizing / compressing uploaded images | Store thumbnail URL when done |
| Scheduled jobs (daily digest emails) | Inherently time-based, not request-response |
| Updating a search index after content edit | Index update can lag slightly |

**Pattern:** Submit task → return `202 Accepted` or "Your request is being processed" → notify user when done (polling endpoint, WebSocket push, email, notification).

### When NOT to Use Async Tasks

Do not use async tasks when the response depends directly on the task result — when the user is actively waiting for the answer.

| Use Case | Why NOT Async? |
|---|---|
| Fetching live stock price for display | User needs the current value to see the page |
| Login / authentication check | Must know if credentials are valid right now |
| Form validation against a database | Must show errors before submission succeeds |
| Returning paginated search results | User is waiting for search output |
| Payment processing status | Must know success/failure to show next page |

Using async in these cases adds complexity with no benefit — you'd dispatch a task, immediately poll for the result, and wait — which is just synchronous execution with extra steps and added latency.

### The Critical Clarification: Backend vs. Frontend Async

A very common source of confusion:

| Term | What It Means | Example |
|---|---|---|
| **Backend Async Tasks** | Heavy operations offloaded to worker processes via a task queue | Celery, RQ, background jobs |
| **Frontend Async (JavaScript)** | Non-blocking UI updates using `async/await`, Promises, AJAX | `fetch()`, `axios`, reactive state updates |

These are completely different concepts that happen to share the word "asynchronous":
- **Frontend async** is about keeping the browser UI responsive while waiting for an HTTP response (which completes in seconds).
- **Backend async tasks** are about offloading work that takes too long to complete within a single HTTP request-response cycle.

=== "Frontend async"

    ```mermaid
    sequenceDiagram
        participant U as User
        participant B as Browser
        participant S as Server
        U->>B: clicks Submit
        B->>S: fetch (doesn't block)
        Note over B: the page stays usable
        S-->>B: response (about 200 ms)
    ```

=== "Backend async task"

    ```mermaid
    sequenceDiagram
        participant B as Browser
        participant S as Flask
        participant W as Celery worker
        B->>S: POST /reports
        S->>W: enqueue the task (about 5 ms)
        S-->>B: 202 Accepted
        Note over W: the heavy task runs for 3 minutes
        W->>W: store the result / send a notification
    ```

---

## Essential Architectural Components

An async task system requires two fundamental subsystems working together:

### Component 1: Messaging / Communication System

Responsible for transmitting task definitions and their arguments from the dispatcher (web server) to the executor (worker).

#### Sub-components:

**Message Queue**
- A **FIFO buffer** that holds task messages until a worker picks them up.
- Decouples producer (web server) from consumer (worker) in time.
- Provides durability — if the worker crashes, messages remain in the queue.
- Enables backpressure — queue depth signals when the system is overloaded.

**Message Broker**
- Software that manages the message queue(s).
- Handles routing, persistence, delivery guarantees, and consumer management.
- Examples: **RabbitMQ**, **Redis**, **Apache Kafka**, **AWS SQS**

**Result Backend**
- A separate storage for task results once they complete.
- Workers write results here; callers read results from here.
- Must be separate from the broker because result lookup patterns differ from message queue patterns.
- Examples: Redis, **Memcached**, **Database (SQLAlchemy)**, **Amazon S3**

```mermaid
flowchart LR
    WS["Web server"] -->|"dispatch task"| Q[("Broker queue")]
    Q --> W["Worker runs the task"]
    W -->|"stores the result"| RB[("Result backend<br>Redis or a database")]
    WS -.->|"checks the result later"| RB
```

### Component 2: Execution System (Workers)

Responsible for actually running the task functions.

Workers can be implemented using different concurrency primitives:

| Execution Model | Description | Best For |
|---|---|---|
| **Threads** | OS threads within a process | I/O-bound tasks, simple parallelism |
| **Processes** | Separate OS processes (no GIL) | CPU-bound tasks in Python |
| **Coroutines** | Cooperative multitasking (`async/await`) | High-concurrency I/O tasks |
| **Greenlets** | Lightweight cooperative threads (gevent) | High-concurrency with monkey-patching |
| **Separate Runtimes** | Workers on entirely different machines | Large-scale distributed systems |

Workers typically run in a **worker pool**:
```mermaid
flowchart LR
    Q[("Broker queue")] --> W1["Worker 1"]
    Q --> W2["Worker 2"]
    Q --> W3["Worker 3"]
    Q --> WN["Worker N"]
```

Each worker takes the next task from the queue when it's free.

Multiple workers process tasks concurrently — the queue provides work; workers consume it.

### Python Ecosystem Example: Celery

**Celery** is the most widely used async task framework for Python. It provides both components:

```mermaid
flowchart LR
    A["Your Flask app"] -->|".delay() / .apply_async()"| B[("Broker<br>RabbitMQ or Redis")]
    B --> W["Celery workers"]
    W --> R[("Result backend<br>Redis or a database")]
```

- **Celery** handles task definition, serialization, dispatch, routing, retries, and result storage.
- **Message Broker** (RabbitMQ / Redis) handles the actual queue storage and delivery.
- **Result Backend** (Redis / DB) stores return values and task states.
- Your application only needs to call `.delay()` — Celery handles everything else.

> Celery is covered in detail in [Celery](05_celery.md). The next topics (3 & 4) build the foundations of how messaging and queues actually work.

## Worked example: blocking vs queued work

A route that does slow work itself makes every user wait. A route that enqueues the work answers at once. Here a Python `queue` and a thread stand in for Redis and a Celery worker, so you can run it without either.

``` { .python title="background.py" }
import time, threading, queue
from flask import Flask, jsonify

app = Flask(__name__)
tasks = queue.Queue()            # stands in for Redis + Celery

def send_report():
    time.sleep(2)                # slow work: build a PDF, send email...

@app.post("/report/blocking")
def blocking():
    send_report()
    return jsonify(status="sent")

@app.post("/report/queued")
def queued():
    tasks.put(send_report)       # Celery: send_report.delay()
    return jsonify(status="queued"), 202

def worker():                    # Celery: a separate `celery worker` process
    while True:
        job = tasks.get()
        job()

threading.Thread(target=worker, daemon=True).start()

client = app.test_client()
for url in ("/report/blocking", "/report/queued"):
    t = time.perf_counter()
    r = client.post(url)
    print(f"{url:18} -> {r.status_code} in {time.perf_counter() - t:.2f}s")
```

The last lines use Flask's test client to call the route without starting a server, so you can save the file and run `python background.py` to see the same output.

**Output:**

```text
/report/blocking   -> 200 in 2.00s
/report/queued     -> 202 in 0.00s
```

!!! tip "What to notice"
    - The blocking route holds the request (and a server worker) for the full 2 seconds.
    - The queued route returns 202 Accepted almost instantly; the work still happens, just elsewhere.
    - With Celery the shape is identical: `send_report.delay()` instead of `tasks.put(...)`, and a `celery worker` process instead of the thread.

## Summary

!!! takeaways "Remember"
    - Web server = quick replies. Workers = slow jobs. Each can scale on its own.
    - Pattern: the route enqueues a task and returns `202 Accepted` with a task id, and the client checks the status later.
    - Good candidates: emails, reports and exports, image or video processing, scheduled jobs, calls to slow third-party APIs.
    - Bad candidates: anything the user needs *right now* to continue, such as validating a login.
    - Backend async (task queues) is a different idea from frontend async (`fetch`/`await`).

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Which of these should be a background task? (a) checking a password at login (b) emailing a monthly report to 5,000 users (c) generating a CSV export of 200k rows

    ??? success "Show answer"
        (b) and (c). (a) must happen during the request, because the user can't continue without the answer.

!!! quiz "Question 2"
    After queuing a CSV export, how does the Vue frontend find out it's done?

    ??? success "Show answer"
        The API returns a task id. The frontend polls `GET /api/tasks/<id>` until the status is `SUCCESS` and then downloads the file. Alternatives: the server pushes a notification (SSE, Week 10) or emails a link.
