# Week 9: Asynchronous Tasks

This week explains web-server concurrency, message brokers, task queues, and the use of Celery for moving long-running work out of request handlers.

!!! info "Why this week matters"
    Some work is too slow for a request–response cycle. This week shows how to move it to background workers with Celery and Redis, which you'll need for scheduled jobs and exports.

- **Builds on:** [Week 8: Web APIs and Application Integration](../week8/index.md)
- **Leads to:** [Week 10: Messaging and Client Updates](../week10/index.md)

## How the topics fit together

```mermaid
flowchart TD
    A[Web servers and blocking] --> B[Separate requests from background work]
    B --> C[Message brokers: queue vs pub/sub]
    C --> D[Task queue mechanics and reliability]
    D --> E[Celery + Redis in Flask]
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [Web servers and concurrency](01_web_servers_concurrency.md) | ~10 min |
| 2 | [Asynchronous task architecture](02_async_task_architecture.md) | ~12 min |
| 3 | [Distributed messaging](03_distributed_messaging.md) | ~11 min |
| 4 | [Task queue mechanics](04_task_queue_mechanics.md) | ~11 min |
| 5 | [Celery](05_celery.md) | ~15 min |

**Total: about 59 minutes** of core reading, plus time to try the examples.


## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. Web servers and concurrency

- A single-threaded server handles one request at a time, so one slow request blocks everyone.
- Threads isolate requests from each other, but each thread costs memory, and the *client* still waits for its own slow request.
- HTTP clients, proxies and browsers time out (often after 30–60 s), so a 5-minute job can't live inside a request.
- The real fix is to **decouple**: accept the request, queue the work, return immediately. That's the rest of this week.

### 2. Asynchronous task architecture

- Web server = quick replies. Workers = slow jobs. Each can scale on its own.
- Pattern: the route **enqueues** a task and returns `202 Accepted` with a task id, and the client checks the status later.
- Good candidates: emails, reports and exports, image or video processing, scheduled jobs, calls to slow third-party APIs.
- Bad candidates: anything the user needs *right now* to continue, such as validating a login.
- Backend async (task queues) is a different idea from frontend async (`fetch`/`await`).

### 3. Distributed messaging

- N services talking directly need about N² connections, and every service must know every other one. A broker turns that into a hub.
- Brokers absorb traffic spikes, balance load across consumers, and let producers move on without waiting.
- **Queue**: each message goes to *one* consumer (work distribution). **Pub/sub**: each message goes to *every* subscriber (broadcast).
- Don't use your SQL database as a queue. Polling it under load causes lock contention and wasted queries.
- In MAD2 projects, **Redis** is the usual Celery broker because it's simple to run.

### 4. Task queue mechanics

- Enqueuing must be far faster than executing, or there's no point in queuing.
- If tasks arrive faster than workers finish them, the queue grows without limit. Add workers or reduce the work.
- At-least-once delivery means a task may run **twice**, so make tasks idempotent (safe to repeat).
- Pull queues: workers fetch when ready (natural backpressure). Push queues: the broker sends to workers.
- Task queues promise *eventually*, not *within 100 ms*.

### 5. Celery

- `task.delay(args)` puts a message on the broker and returns an `AsyncResult` immediately.
- Run at least three processes: the Flask app, `celery -A app.celery worker`, and Redis. Add `celery beat` for scheduled jobs.
- Pass **ids**, not ORM objects, to tasks. Arguments must be serialisable, and the worker should load fresh data.
- A task needs Flask's app context to use the database or the mail extension.
- More moving parts means more to deploy and monitor. Tools such as Flower help.
