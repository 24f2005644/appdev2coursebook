# Task queue mechanics

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Trace a task from producer through broker to worker and result.
    - Explain FIFO vs priority queues and the lack of real-time guarantees.
    - Explain delivery guarantees (at-most-once vs at-least-once) and why tasks should be idempotent.
    - Identify capacity problems (workers that can't keep up, overflowing queues) and push vs pull delivery.

!!! prereq "Before you start"
    [Distributed messaging](03_distributed_messaging.md).

!!! question "Start with a problem"
    Your worker crashes halfway through sending 500 emails. When it restarts, which emails went out: all, some, none, or some twice?

    Acknowledgements, retries and idempotent tasks decide the answer.

---

## The life of a task

```mermaid
flowchart LR
    R([HTTP request]) --> H[Request handler]
    H -- "enqueue task" --> Q[["Broker / queue"]]
    H -- "returns at once" --> A([HTTP 202 Accepted])
    Q --> W[Worker pulls the task]
    W --> X[Worker runs the task]
    X --> B[(Result backend)]
    B --> N([User is notified or polls for the result])
```

1. The Flask route checks the request, sends a small message to the broker ("run `generate_report` for course 7") and replies **202 Accepted**. This part happens while the user waits, so it must take milliseconds.
2. The broker stores the message until a worker is free.
3. A worker takes the message and runs the task. This can take seconds or minutes, and the user isn't waiting for it.
4. The worker saves the result or status in the **result backend** (often Redis too).
5. The browser asks for the status every few seconds, or is notified when it's done.

### Queues promise "eventually", not "now"

A task runs when a worker is free. If all workers are busy, it waits. So a task queue guarantees that work will be **done**, not **when**. A sensible promise for queued work is "reports are ready within five minutes under normal load", not "within 500 ms". Anything the user needs in the response itself shouldn't go through a queue.

### Order and priority

A queue hands out tasks in the order they arrived: **first in, first out (FIFO)**. When some tasks are more urgent, the usual approach is **separate queues**, with workers that check the urgent one first, or dedicated workers for it. In Celery:

```python
send_password_reset.apply_async(args=[user_id], queue="urgent")
generate_monthly_report.apply_async(args=[course_id], queue="reports")
```

```bash
celery -A tasks worker -Q urgent,celery     # urgent first, then the default queue
celery -A tasks worker -Q reports           # a separate worker just for reports
```

---

## Two rules that keep a queue healthy

### 1. Enqueuing must be much faster than running the task

The whole point is that the web request can finish before the task does. If putting a task on the queue were slow, the user would be waiting anyway.

So keep messages **small**. Send an ID or a file path, not the data itself:

```python
process_image.delay(image_bytes)   # Wrong: megabytes through the broker, slow to send
process_image.delay(image_id=42)   # Right: the worker loads the image itself
```

This also avoids working from stale data: by the time the task runs, the record may have changed, and loading it fresh gets the current version.

### 2. Workers must keep up, on average

Over time, workers must finish tasks at least as fast as they arrive. If tasks arrive at 100 a minute and your workers finish 80, the queue grows by 20 every minute, without limit. Eventually the broker runs out of memory, or starts rejecting or losing messages.

Short spikes are fine (that's what the queue is for), as long as the queue drains again afterwards. If it doesn't:

1. **Add workers**, or more processes per worker.
2. **Make tasks faster**, for example by using bulk database queries.
3. **Do less work**, for example by not regenerating a report that hasn't changed.
4. **Limit how fast tasks are created**, for example one export per user per minute.

Watch the queue length; it is the earliest warning that workers are falling behind.

---

## When things fail

### Delivery guarantees

What happens if a worker crashes halfway through a task? It depends on when the worker tells the broker "done" (**acknowledges** the message):

| Guarantee | How it works | Risk |
|---|---|---|
| **At most once** | The worker acknowledges as soon as it receives the task | If it crashes, the task is lost |
| **At least once** | The worker acknowledges only after finishing; unacknowledged tasks are given to another worker | The task may run **twice** |
| **Exactly once** | What everyone wants | Not achievable in general across a network |

Celery acknowledges as soon as a worker receives the task by default (at most once). Setting `task_acks_late=True` acknowledges after the task finishes instead (at least once), which is safer when losing a task is worse than repeating it.

In practice, "exactly once" is achieved by combining **at-least-once delivery** with **idempotent** tasks: tasks that give the same result however many times they run.

### Making tasks idempotent

This is the answer to the opening problem. Record what has been done, and skip it on a repeat run:

```python
@celery.task
def send_invoice_email(invoice_id):
    invoice = Invoice.query.get(invoice_id)
    if invoice.emailed_at:              # already sent by an earlier attempt
        return
    send_email(invoice.student.email, render_invoice(invoice))
    invoice.emailed_at = datetime.utcnow()
    db.session.commit()
```

For the 500 emails, mark each one as sent as you go, so a restarted task carries on from where it stopped instead of starting again.

!!! mistake "Common mistake: tasks that aren't safe to repeat"
    "Add ₹100 to the balance", "append a row", "send the email" all do damage if repeated. "Set the balance to ₹600", "insert if not already there" and "send if not already sent" don't.

### Retries

When a task fails for a temporary reason (the email server is down, an API times out), retry it later rather than giving up:

```python
@celery.task(autoretry_for=(ConnectionError,), retry_backoff=True, max_retries=5)
def send_email_task(user_id):
    send_email(user_id)
```

`retry_backoff=True` waits longer after each failure (about 1 s, 2 s, 4 s, 8 s…), so thousands of tasks don't all hammer a struggling service at the same moment. After the last attempt, record the failure, or move the message to a **dead-letter queue** to inspect later.

### When the broker itself is down

If Redis or RabbitMQ is down, `.delay()` fails or hangs, and workers sit idle. Decide in advance what each part of your app should do:

- **Show an error and let the user try again**, for things the user asked for, such as an export.
- **Log it and carry on**, for things that don't matter much if lost, such as an analytics event.
- **Write it to the database and send it later**, for things that must never be lost.

Wrap `.delay()` calls in `try`/`except` so a broker outage doesn't turn into a 500 error on every page.

??? warning "Deep dive: two ways a queue can lose or stall work"
    **Waiting for a task inside a task.** If task A starts task B and then calls `.get()` to wait for B's result, A blocks a worker while it waits. If every worker is blocked like this, B never gets a worker, and everything stops (a **deadlock**). Celery refuses `.get()` inside a task by default for this reason. Chain the tasks instead, so B runs after A finishes: `chain(task_a.s(), task_b.s())()`.

    **Redis evicting tasks.** If you give Redis a memory limit (`maxmemory`), its `maxmemory-policy` decides what happens when the limit is reached. The default, `noeviction`, refuses new writes, so `.delay()` fails visibly. A policy such as `allkeys-lru`, often set when Redis is used as a cache, quietly deletes keys, which can include your queue. Use a separate Redis database or server for the broker, or keep `noeviction`. RabbitMQ lets you cap a queue's length and choose whether to reject new messages or send old ones to a dead-letter queue.

---

## How tasks reach workers

### Push and pull

| | **Push** | **Pull** |
|---|---|---|
| How | Workers keep a connection open; the broker sends each task to a free worker straight away | Workers ask the broker for tasks when they are ready |
| Delay before a task starts | Milliseconds | Depends on how workers ask (below) |
| Who controls the pace | The broker | Each worker, which only asks when it can take more |
| Examples | RabbitMQ consumers, Celery with RabbitMQ | Amazon SQS |

Celery workers also take a few extra tasks in advance (**prefetch**), so they are never idle waiting for the next one. For long tasks, set `worker_prefetch_multiplier = 1`, so one worker doesn't hoard tasks that another idle worker could run.

### Short and long polling

With pull, how workers ask matters:

- **Short polling:** ask, get "nothing", sleep a few seconds, ask again. Simple, but most requests are wasted when the queue is quiet, and a task can wait a whole sleep interval before anyone notices it.
- **Long polling:** ask, and the broker **holds the request open** until a task arrives or a timeout (such as 20 seconds) passes. The task is delivered as soon as it arrives, with very few wasted requests. Amazon SQS supports this, and Celery's Redis transport works similarly, waiting on the list with a blocking `BRPOP`.

```python
# Short polling
while True:
    task = queue.get_nowait()
    if task: run(task)
    else:    time.sleep(5)            # a new task may wait up to 5 s

# Long polling
while True:
    task = queue.get(timeout=20)      # returns as soon as a task arrives
    if task: run(task)
```

You saw the same idea between browsers and servers in [Polling and long polling](../week10/07_client_update_strategies_polling_and_long_polling.md).

---

## Task queue tools

**[Celery](05_celery.md)**, covered next, is the standard choice for Flask and Django. Others you may meet:

| Tool | Notes |
|---|---|
| **RQ** (Redis Queue) | Much simpler than Celery, Redis only. Good for small projects |
| **Dramatiq** | A modern alternative with simpler defaults; Redis or RabbitMQ |
| **Huey** | Lightweight; Redis or SQLite |
| **arq** | Built for `asyncio` code; Redis |

Cloud providers also run queues for you, so there is no broker server to maintain: **Amazon SQS** (often with AWS Lambda as the worker), **Google Cloud Tasks** and **Cloud Pub/Sub**, and **Azure Service Bus**. You pay per message and are tied to that provider.

??? info "Deep dive: Celery's worker pools"
    A Celery worker runs tasks using a **pool**, chosen with `--pool`:

    ```bash
    celery -A tasks worker --pool=prefork --concurrency=4     # 4 processes: CPU-heavy tasks
    celery -A tasks worker --pool=threads --concurrency=8     # 8 threads: tasks that mostly wait
    celery -A tasks worker --pool=gevent  --concurrency=100   # 100 green threads: many network calls
    celery -A tasks worker --pool=solo                        # one task at a time; often needed on Windows
    ```

    The reasoning is the same as for web servers in [Web servers and concurrency](01_web_servers_concurrency.md): processes get around Python's GIL for computation; threads and green threads are cheaper for work that mostly waits on the network or database.

---

## Summary

!!! takeaways "Remember"
    - Enqueuing must be far faster than executing, or there's no point in queuing.
    - If tasks arrive faster than workers finish them, the queue grows without limit. Add workers or reduce the work.
    - At-least-once delivery means a task may run **twice**, so make tasks idempotent (safe to repeat).
    - Pull queues: workers fetch when ready (natural backpressure). Push queues: the broker sends to workers.
    - Task queues promise *eventually*, not *within 100 ms*.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A `send_invoice_email` task might run twice under at-least-once delivery. How do you make it safe?

    ??? success "Show answer"
        Make it idempotent: record `invoice.emailed_at` in the database and skip if it's already set, or use a unique idempotency key per invoice.

!!! quiz "Question 2"
    Tasks arrive at 100/min and each worker handles 20/min. How many workers keep the queue stable?

    ??? success "Show answer"
        At least **5** (5 × 20 = 100/min), plus spare capacity for spikes and retries.

!!! quiz "Question 3"
    A route calls `make_thumbnail.delay(request.files["photo"].read())`. What two problems does this cause?

    ??? success "Show answer"
        The whole image goes through the broker, so enqueuing is slow and Redis fills with large messages. Save the file first (to disk or object storage) and pass only its ID or path; the worker then loads it itself.
