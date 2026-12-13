# Web servers and concurrency

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Describe the basic accept → handle → respond loop of a web server.
    - Compare Flask's non-threaded and threaded modes.
    - Explain request-per-thread and its limits.
    - Explain why long-running work inside a request is a problem even with threads.

!!! question "Start with a problem"
    Your server has four worker processes. Four students start a 30-second export at the same moment. A fifth student, who only wants the home page, now waits too.

    How many requests a server handles at once depends on its concurrency model.

---

## How Web Servers Work

A web server, at its simplest, is a program that listens on a network port (typically port 80 for HTTP, port 443 for HTTPS) for incoming client connections and sends back responses.

### Minimal HTTP Server Loop

Every web server — no matter how complex — is built on this fundamental cycle:

```
1. LISTEN   — Open a socket, bind to port 80, wait for connections
2. ACCEPT   — A client connects; accept the TCP connection
3. READ     — Read the raw bytes of the HTTP request from the socket
4. PARSE    — Parse the HTTP request: method (GET/POST), path, headers, body
5. PROCESS  — Run application logic to generate the appropriate response
6. RESPOND  — Serialize & send back HTTP response: status line + headers + body
7. CLOSE    — Close the connection (or keep-alive for HTTP/1.1 persistent connections)
8. REPEAT   — Go back to step 1 (or 2 if already listening)
```

### Simplest Implementation (Single-Threaded, Synchronous)

In the most naive implementation, all 8 steps happen sequentially in a single loop on a single thread:

```python
while True:
    conn = socket.accept()       # Step 2
    request = conn.read()        # Step 3-4
    response = handle(request)   # Step 5
    conn.write(response)         # Step 6
    conn.close()                 # Step 7
```

- After finishing request A, the server loops back and handles request B.
- While handling A, no other request can be accepted or processed.
- This is a **single-threaded synchronous** (blocking) server.

---

## Connection Handling Modes in Web Frameworks (Flask)

Flask's built-in development server exposes a `threaded` parameter in `app.run()` that controls how it handles multiple simultaneous requests.

### Non-Threaded Mode (`threaded=False`)

```python
app.run(threaded=False)
```

- Processes one request at a time — all others wait in the OS accept queue.
- If request A is slow (e.g., 10 seconds), request B waits the full 10 seconds before even starting.
- **Use when:** Simple single-user debugging, no concurrency required.

### Threaded Mode (`threaded=True`)

```python
app.run(threaded=True)   # Flask default
```

- Spawns a new OS thread per incoming request.
- Each request runs independently; a slow request on Thread 1 does not delay Thread 2.
- **Use when:** Development with multiple simultaneous clients, testing concurrent behaviour.

### Summary Table

| Mode | Behaviour | Blocked by slow request? |
|---|---|---|
| `threaded=False` | Sequential, one at a time | Yes — all clients wait |
| `threaded=True` *(default)* | New thread per request | No — threads are isolated |

> **Flask's built-in server is NOT production-ready.** In production, use a proper **WSGI server** like:
> - **Gunicorn** — pre-fork worker model (multiple processes)
> - **uWSGI** — highly configurable, supports multiple concurrency modes
> - **Waitress** — pure Python, good for Windows
>
> These manage worker pools, process recycling, and concurrency far more robustly.

---

## Threaded Web Server Architecture

### The Request-per-Thread Model

The most common simple concurrency approach: spin up one OS thread per incoming request.

```mermaid
flowchart LR
    A["Client A"] --> T1["Thread 1"] --> RA["Response A"]
    B["Client B"] --> T2["Thread 2"] --> RB["Response B"]
    C["Client C"] --> T3["Thread 3"] --> RC["Response C"]
```

Each thread independently owns its entire request lifecycle — from parsing the HTTP bytes to sending the response. Threads share the process's memory space but have their own call stack.

### Limitations of Request-per-Thread

#### Memory / Resource Consumption
- Each OS thread requires its own **stack memory** (~1–8 MB per thread depending on OS).
- 1000 concurrent requests = 1000 threads = potentially ~8 GB of RAM just for thread stacks.
- CPU has overhead for context switching — when the OS switches between threads, it must save/restore register state.

#### OS-Controlled Scheduling
- Thread scheduling is done by the **OS kernel**, not the application.
- The app cannot say "prioritize Thread 3 over Thread 1" — the OS decides.
- This introduces non-determinism in execution order.
- Context switch overhead adds latency especially when many threads are competing.

#### Thread Pool Exhaustion
- In practice, servers use a **fixed-size thread pool** (e.g., 100 threads max) rather than unbounded spawning.
- When all threads are busy, new requests must wait or be dropped.
- Under bursty load, even a 200-thread pool can saturate instantly.

### Concurrency vs. Parallelism

These two terms are frequently conflated but are fundamentally different:

| Concept | What It Means | Hardware Needed |
|---|---|---|
| **Concurrency** | Multiple tasks are *in progress* simultaneously (interleaved/time-sliced) | Works on a single core |
| **Parallelism** | Multiple tasks are *physically executing* at the exact same instant | Requires multiple CPU cores |

**Key insight:**
- **Concurrency** is a *program structure* — about managing many things at once.
- **Parallelism** is a *hardware execution* — about doing many things at once.
- You can have concurrency without parallelism (single-core time-slicing).
- You can't have parallelism without concurrency.

```
Concurrency on 1 core (time-slicing):
Core 1: [─A─][─B─][─A─][─C─][─B─][─A─]   ← tasks interleaved

Parallelism on 3 cores:
Core 1: [────────── A ──────────]
Core 2: [────────── B ──────────]           ← tasks truly simultaneous
Core 3: [────────── C ──────────]
```

> **Python's GIL (Global Interpreter Lock):**
> CPython (the standard Python interpreter) has a GIL — a mutex that allows only one thread to execute Python bytecode at a time.
> - **CPU-bound tasks** (heavy computation): threads give concurrency but NOT true parallelism — GIL blocks simultaneous execution.
> - **I/O-bound tasks** (network, disk, database): the GIL is released during I/O waits, so threading is genuinely beneficial — other threads run while one waits for I/O.
>
> For true CPU parallelism in Python: use `multiprocessing` (separate processes, no GIL) or external workers.

!!! mistake "Common mistake: deploying with the Flask development server"
    `flask run` and `app.run()` start a development server: fine for testing, but not built for real traffic or security, and Flask prints a warning saying so. In production, run the app under a WSGI server such as Gunicorn (`gunicorn -w 4 app:app`, Linux and macOS) or Waitress (Windows), usually behind a reverse proxy like Nginx.

---

## The Blocking Server Problem

### What Is Blocking?

A server is blocking when it holds an operation (or the entire server) in a wait state while a task executes — preventing other work from proceeding.

### Client-Side Perspective

When a client's request triggers a long synchronous operation on the server:
- The HTTP connection stays open for the entire duration of the task.
- The browser/client is stuck waiting for a response.
- The user cannot navigate away without cancelling the request mid-execution.
- **Network timeouts** may fire before the task completes (e.g., Nginx default 60s timeout, some browsers timeout at 30s).
- The page appears frozen / unresponsive — terrible UX.

### Single-Threaded Blocking Server

```mermaid
%%{init: {"themeVariables": {"titleColor": "#8a8a8a", "sectionBkgColor": "transparent", "altSectionBkgColor": "transparent", "sectionBkgColor2": "transparent", "gridColor": "#8a8a8a55"}}}%%
gantt
    title One thread, one 30-second task at a time
    dateFormat HH:mm:ss
    axisFormat %S s
    section Client A
    Long task                 :t1, 00:00:00, 30s
    section Client B
    Waiting                   :crit, t2, 00:00:00, 30s
    Served                    :t3, 00:00:30, 1s
    section Client C
    Waiting                   :crit, t4, 00:00:00, 31s
    Served                    :t5, 00:00:31, 1s
```

- Client B and C cannot even start until Client A's task finishes.
- The server is completely unavailable for the duration of any slow request.
- A single rogue slow request degrades the entire service for all users.

### Threaded Server — Thread Isolation

```mermaid
%%{init: {"themeVariables": {"titleColor": "#8a8a8a", "sectionBkgColor": "transparent", "altSectionBkgColor": "transparent", "sectionBkgColor2": "transparent", "gridColor": "#8a8a8a55"}}}%%
gantt
    title One thread per request
    dateFormat HH:mm:ss
    axisFormat %S s
    section Thread 1 (Client A)
    Long task                 :t6, 00:00:00, 30s
    section Thread 2 (Client B)
    Short task                :t7, 00:00:00, 1s
    section Thread 3 (Client C)
    Short task                :t8, 00:00:00, 1s
```

- Threading isolates the block — Client B and C are unaffected by Client A's long task.
- But Thread 1 is occupied for 30 seconds, holding memory and a thread slot.
- Under high load with many long-running requests: thread pool exhausts, server degrades.

---

## Long-Running Tasks Case Study: Face Recognition on Photo Upload

### Scenario

A social photo-sharing platform. When a user uploads a photo, the server must:

| Stage | Task | Speed |
|---|---|---|
| **Stage 1** | Detect faces in uploaded photo | ⚡ Fast (~ms) |
| **Stage 2** | Run deep learning face recognition model | Slow (~seconds to minutes) |
| **Stage 3** | Search recognized faces against user database | Slow (DB query, large dataset) |
| **Stage 4** | Send push/email notifications to tagged users | Variable (external service calls) |

The full pipeline could take minutes per photo.

---

### Failure Mode 1: Single-Threaded (Blocking) Server

```mermaid
sequenceDiagram
    actor U as User
    participant S as Server (one request)
    U->>S: uploads a photo
    S->>S: 1 · face detection
    S->>S: 2 · face recognition (~2 min)
    S->>S: 3 · database search (~30 s)
    S->>S: 4 · send notifications (~15 s)
    S-->>U: "Upload complete!"
    Note over U,S: The user waited for all of it, and so did this server worker.
```

**Problems:**
- User's browser is frozen for ~3 minutes.
- User cannot do anything else on the platform during this time.
- All other users are completely blocked for those 3 minutes.
- Any network hiccup → timeout → the whole task is lost.

---

### Failure Mode 2: Naive Threaded Server

```mermaid
flowchart TD
    A["100 users upload at once"] --> B["100 threads, each running the whole 4-stage pipeline"]
    B --> C["100 copies of the face-recognition model in memory"]
    C --> D["RAM runs out; the OS swaps to disk; everything slows"]
    D --> E["The server crashes or stops responding"]
```

**Problems:**
- Threading isolates each user's block, but resource exhaustion remains.
- Face recognition is CPU + memory intensive — running 100 simultaneously is impractical.
- **Uncontrolled thread spawning**: no upper limit on threads = no upper limit on resource usage.
- Even with a fixed thread pool (say, 10 threads): 90 users wait anyway, pool fills instantly.
- Server **degradation under load** is unpredictable and catastrophic.

---

### Root Problem: Tight Coupling of HTTP Request & Background Computation

The core architectural mistake is that the HTTP request-response cycle is used to control the lifetime of a background computation.

=== "Wrong: the request does the work"

    ```mermaid
    flowchart LR
        H["HTTP request"] -->|"runs"| W["Heavy computation"]
    ```

    - If the connection drops, the work is lost.
    - The user waits until it finishes.
    - A server thread is tied up the whole time.

=== "Right: the request queues the work"

    ```mermaid
    flowchart LR
        H["HTTP request"] -->|"enqueues"| Q[("Task queue")] -->|"runs on"| W["Worker process"]
    ```

    - The request returns within milliseconds.
    - The user gets an immediate confirmation.
    - The worker runs independently and can retry on failure.

**The solution is architectural decoupling:**
- The web server's job is to **enqueue the task** (fast, ~milliseconds) and immediately return `202 Accepted`.
- A separate worker process picks up and executes the task independently of any client connection.
- The user can be notified of completion later via webhooks, polling, or push notifications.

> This is the core motivation for **Asynchronous Task Queues** — the subject of the rest of Week 9.

## Summary

!!! takeaways "Remember"
    - A single-threaded server handles one request at a time, so one slow request blocks everyone.
    - Threads isolate requests from each other, but each thread costs memory, and the *client* still waits for its own slow request.
    - HTTP clients, proxies and browsers time out (often after 30–60 s), so a 5-minute job can't live inside a request.
    - The real fix is to **decouple**: accept the request, queue the work, return immediately. That's the rest of this week.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A photo upload triggers 2 minutes of face recognition inside the Flask route. With threading on, what problems remain?

    ??? success "Show answer"
        The uploading user waits 2 minutes and probably hits a timeout. Many uploads at once use up threads and CPU and slow down everyone. If the server restarts, the work is lost, and there is no progress tracking or retry.

!!! quiz "Question 2"
    Concurrency vs parallelism: which does a threaded Flask server on one CPU core provide?

    ??? success "Show answer"
        **Concurrency**: requests interleave (especially while waiting on I/O), but only one runs on the CPU at any instant. Python's GIL also limits CPU parallelism across threads.
