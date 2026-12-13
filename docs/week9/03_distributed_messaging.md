# Distributed messaging

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain why point-to-point connections between services don't scale.
    - Describe how a message broker decouples producers from consumers.
    - Compare queue (point-to-point), pub/sub and message bus patterns.
    - Recognise AMQP, RabbitMQ and Redis as broker options.

!!! prereq "Before you start"
    [Asynchronous task architecture](02_async_task_architecture.md).

!!! question "Start with a problem"
    When an order is placed, three things must happen: send an email, update stock, notify the warehouse. If the order code calls all three directly and the email service is down, the whole order fails.

    Message brokers let parts of a system communicate without depending on each other being up.

---

## When servers talk to servers

So far, communication has mostly been a browser talking to a web server. In a real system, servers also talk to each other: the web server to a background worker, the worker to an email service, one service to another.

### Direct connections don't scale

The obvious approach is for each server to call the others directly. With many services that all need to talk, the number of connections grows with the square of the number of servers: N servers need up to N × (N − 1) / 2 connections. Five servers need 10; a hundred need 4,950.

Each connection has to be set up, secured and kept alive, and each sender has to handle the other side being slow, down or changed. Worse, the sender takes on problems that aren't its job:

- **If the receiver is down**, the sender must notice, decide whether and when to retry, and accept losing the message if every retry fails. All of that is code in your app.
- **If the receiver is busy**, the sender has nowhere to put the work. It must either wait, blocking its own users, or drop the message.

In practice the traffic is also one-directional: **producers** (such as the web server, after a user does something) create work, and **consumers** (background workers) do it. That shape suits a different design.

### Put a broker in the middle

A **message broker** is a server whose only job is to receive messages from producers, hold them, and hand them to consumers.

=== "Direct connections"

    ```mermaid
    flowchart LR
        A[Web server] --> B[Email service]
        A --> C[Stock service]
        A --> D[Warehouse service]
    ```

    The web server must reach every service itself, and fails if any of them is down.

=== "With a broker"

    ```mermaid
    flowchart LR
        A[Web server] --> Q[(Broker)]
        Q --> B[Email service]
        Q --> C[Stock service]
        Q --> D[Warehouse service]
    ```

    The web server only talks to the broker, which holds each message until its service is ready.

Each service now has one connection, to the broker. And the producer and consumer no longer depend on each other:

- The **producer** doesn't need to know how many workers there are, which one will do the job, whether any is free right now, or how long the job takes.
- The **consumer** doesn't need to know which server sent the job, or when.
- They don't even need to be running at the same time. If the email service is down for five minutes, the messages wait in the broker and are sent when it comes back. This is called **temporal decoupling**.

---

## What a queue gives you

### The producer doesn't wait

The producer adds a message to the queue, which takes about a millisecond, and carries on. A worker picks the job up when it's ready:

```text
POST /upload
  → enqueue("process_image", image_id=42)    ~1 ms
  → return 202 Accepted                      the user gets an answer immediately

a few seconds or minutes later, on a worker:
  → take "process_image" from the queue, run it, store the result
```

### It absorbs spikes

If 1,000 tasks a second arrive but your workers can handle 100, a direct call would fail or time out for 900 of them. With a queue, the extra tasks wait their turn and are processed as workers free up. Work finishes **later** during a spike, but none is lost.

### It scales by adding workers

All workers take tasks from the same queue, so adding workers adds capacity with no change to the producer and no coordination between workers. The broker hands each message to one worker at a time.

### It tells you when you need more workers

The number of messages waiting (**queue depth**) is one of the most useful numbers to watch:

| Queue depth | What it means |
|---|---|
| Near zero | Workers are keeping up |
| Growing steadily | Not enough workers: add more |
| Stuck high | Sustained overload, or workers are failing |
| Messages arrive but never leave | Workers have stopped; check they are running |

Cloud platforms can add workers automatically when the queue grows. Messages that keep failing can be moved to a separate **dead-letter queue**, so you can inspect them instead of retrying forever.

### Other useful properties

- **Order:** a single queue normally hands out messages in the order they arrived (first in, first out). Some brokers also support **priority** queues.
- **Batching:** a consumer can take 100 messages and write them to the database in one statement, instead of 100 separate writes. Daily digest emails work this way too.

!!! mistake "Common mistake: assuming each message is processed exactly once"
    Most brokers guarantee **at least once**: if a worker crashes before confirming it finished, the message is given to another worker, so a task can occasionally run twice. Write tasks so that running them twice is harmless. For example, "set the report status to done" is safe to repeat; "add ₹100 to the balance" is not.

---

## Ways to send messages

### Queue: each message to one consumer

```mermaid
flowchart LR
    P1[Producer] --> Q[(Queue)]
    P2[Producer] --> Q
    Q -->|task 1| W1[Worker 1]
    Q -->|task 2| W2[Worker 2]
    Q -->|task 3| W1
```

Workers compete for messages, and each message goes to one of them. Use it to **share out work**: background jobs, emails to send, images to resize. Celery tasks work this way.

### Publish/subscribe: each message to every subscriber

```mermaid
flowchart LR
    P[Order service] -->|order.placed| T{{Topic}}
    T --> E[Email service]
    T --> S[Stock service]
    T --> A[Analytics]
```

The publisher sends an **event** to a **topic** without knowing who is listening, and every subscriber gets its own copy. Adding a new subscriber needs no change to the publisher. Use it to **announce that something happened** to everyone who cares. This is the answer to the opening problem: the order code publishes "order placed", and the email, stock and warehouse services each react on their own.

| | Queue | Publish/subscribe |
|---|---|---|
| Who gets a message | One consumer | Every subscriber |
| Used to | Share out work | Broadcast events |
| Examples | Celery, RabbitMQ work queues, Amazon SQS | Redis Pub/Sub, Kafka, Google Cloud Pub/Sub, RabbitMQ fanout exchanges |

A **message bus** is a shared channel where any service can both publish and subscribe, with routing rules deciding who receives what. It is pub/sub used as the backbone of a larger system, common in enterprise software (Azure Service Bus, for example).

### Why not just call an API?

Calling another service's REST API directly is simple and gives an immediate answer, so it is right when you **need the result now**, such as checking a payment went through. For background work it has the problems from the start of this page: if the other service is down or busy the call fails, the caller must handle retries itself, and it must know the other service's address. Use a queue when the caller doesn't need to wait for the result.

### Why not use the database as a queue?

It's tempting to make a `tasks` table, insert a row for each job, and have workers check it:

```sql
SELECT * FROM tasks WHERE status = 'pending' LIMIT 1 FOR UPDATE;
UPDATE tasks SET status = 'processing' WHERE id = ?;
```

This works for a handful of jobs, but it doesn't hold up under load:

- Workers must keep querying the table even when it's empty, because a database can't notify them when a row arrives.
- Several workers trying to claim the same row fight over locks.
- Queue traffic slows down the database your app depends on for everything else.
- There is no built-in way to broadcast to several consumers.

Use a real broker. (Recording a task in the database in the same transaction as the data change, then passing it to a broker, is a known pattern called the *transactional outbox*. It still uses a broker for delivery.)

---

## Brokers you'll meet

### Redis

**Redis** is an in-memory data store that you may already use as a cache. It also works as a simple broker, and it's the usual choice for Celery in MAD2 projects: one small program to install, almost no configuration, and very fast.

For a Celery queue, Redis keeps tasks in a **list**: Celery adds each task to one end (`LPUSH`), and workers wait for and take tasks from the other end (`BRPOP`). Redis also has built-in **pub/sub** channels, and **streams**, a durable log that several groups of consumers can read.

Because Redis keeps data in memory, think about what happens if it restarts. By default it saves a snapshot to disk every so often, so a crash can lose the most recent tasks. Turning on its **append-only file** logs every write to disk and loses far less, at some cost in speed.

### RabbitMQ and AMQP

**RabbitMQ** is a dedicated message broker and Celery's default. It is more work to run than Redis, but it stores messages on disk by default, supports much richer routing, and has a web dashboard for watching queues.

It implements **AMQP** (Advanced Message Queuing Protocol), an open standard for how producers, brokers and consumers talk. In AMQP, producers don't send to a queue directly. They send to an **exchange**, which uses **bindings** (rules) to decide which queues get a copy:

```mermaid
flowchart LR
    P[Producer] -->|routing key: email| X{{Exchange}}
    X -->|binding: email| Q1[(email_tasks)] --> C1[Email worker]
    X -->|binding: sms| Q2[(sms_tasks)] --> C2[SMS worker]
```

| Exchange type | Sends each message to |
|---|---|
| **Direct** | The queue whose binding matches the routing key exactly |
| **Fanout** | Every bound queue (publish/subscribe) |
| **Topic** | Queues whose pattern matches, such as `logs.*` or `*.error` |
| **Headers** | Queues matching values in the message headers |

### Choosing between them

| | Redis | RabbitMQ |
|---|---|---|
| Setting up | Very simple | More work |
| Speed | Very fast | Fast |
| Keeps messages through a restart | Partly by default; fully with the append-only file | Yes, if queues are marked durable |
| Routing | Basic | Rich (exchanges and bindings) |
| Monitoring | `redis-cli`, RedisInsight | Built-in web dashboard |
| Good for | Course projects, small and medium apps, apps that already use Redis | Larger systems where losing a message is unacceptable |

---

## Summary

!!! takeaways "Remember"
    - N services talking directly need about N² connections, and every service must know every other one. A broker turns that into a hub.
    - Brokers absorb traffic spikes, balance load across consumers, and let producers move on without waiting.
    - **Queue**: each message goes to *one* consumer (work distribution). **Pub/sub**: each message goes to *every* subscriber (broadcast).
    - Don't use your SQL database as a queue. Polling it under load causes lock contention and wasted queries.
    - In MAD2 projects, **Redis** is the usual Celery broker because it's simple to run.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    An order is placed, and email, inventory and analytics services must all react. Queue or pub/sub?

    ??? success "Show answer"
        **Pub/sub**. All three need their own copy of the event. A queue would give the message to only one of them.

!!! quiz "Question 2"
    How does a queue help when traffic suddenly triples?

    ??? success "Show answer"
        Producers keep enqueuing quickly, and the queue grows while workers process at their steady rate. Nothing crashes, you can add workers to drain it faster, and the work finishes later instead of failing.

!!! quiz "Question 3"
    A worker crashes halfway through a "send monthly report" task, and the broker gives the task to another worker. What could go wrong, and how do you prevent it?

    ??? success "Show answer"
        If the first worker had already sent some emails before crashing, those students get the report twice. Make the task safe to repeat: record who has been sent the report, and skip them on a retry.
