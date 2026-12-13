# Inter-service messaging and message queues

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Recap why services communicate through messages.
    - Compare a point-to-point mesh with a central broker.
    - Explain why internal message brokers don't work across organisations on the public internet.

!!! prereq "Before you start"
    [Distributed messaging](../week9/03_distributed_messaging.md).

!!! question "Start with a problem"
    Inside your app, Celery and Redis pass messages between your own processes. But GitHub, a payment gateway and an SMS provider aren't connected to your Redis.

    Talking to *other* organisations' systems needs different tools, which this week introduces.

---

## Context & Motivation: Why Inter-Service Messaging?

In modern web applications, monolithic architectures are broken down into microservices or independent components (e.g., Frontend Web Server, Authentication Service, Background Workers, Email Notification Service, Database, and Media/Image Processing Service).

These independent components must communicate to complete business workflows. For example:
- A user uploads an avatar image $\rightarrow$ The frontend needs to notify the image processing service to generate thumbnails.
- An order is placed $\rightarrow$ Payment service, inventory service, and email confirmation service need to coordinate.

How these services talk to each other defines the coupling, scalability, and reliability of the system.

---

## Evolution of Service Communication Architecture

### A. Point-to-Point Mesh (Direct Interconnection)

In an early or naive setup, every service directly initiates network connections (e.g., direct HTTP/RPC/TCP calls) to every other service it needs to communicate with.

```mermaid
graph LR
    A[Server A<br/>Frontend] <--> B[Server B<br/>Email Service]
    A <--> C[Server C<br/>Database/Storage]
    A <--> D[Server D<br/>Image Processing]
    B <--> C
    B <--> D
    C <--> D
```

#### Drawbacks of Direct Mesh:
1. **$O(N^2)$ Complexity**: For $N$ services, there can be up to $\frac{N(N-1)}{2}$ direct connections. Adding a single new service requires configuring and authenticating connections with many existing services.
2. **Tight Temporal & Spatial Coupling**: If Server B (Email) is temporarily down or overwhelmed, Server A (Frontend) blocks, fails, or has to implement its own retry logic and buffers.
3. **Cascading Failures**: Failures in downstream services propagate upstream, bringing down the entire application.
4. **Configuration Nightmare**: Managing firewall rules, service discovery, SSL certificates, and network topology across all pairs of servers is difficult.

---

### B. Centralized Message Broker Architecture

To solve the mesh problem, modern distributed systems introduce an intermediary abstraction: the **Message Broker** (e.g., RabbitMQ, Redis Streams, Celery with Redis/RabbitMQ broker, Apache Kafka).

```mermaid
graph TD
    A[Server A<br/>Frontend / API] -->|Publishes Task| MB((Message Broker<br/>Queue / Exchange))
    MB -->|Delivers Message| B[Server B<br/>Email Worker]
    MB -->|Delivers Message| C[Server C<br/>Database / Sync Worker]
    MB -->|Delivers Message| D[Server D<br/>Image Processor]
```

#### Advantages of a Central Broker:
- **Decoupling (Star Topology)**: Each service only knows the broker’s address. Adding a new worker or service doesn't require touching any existing service code.
- **Load Leveling / Buffering**: If there is a sudden spike in requests (e.g., flash sale, bulk uploads), the message broker absorbs the spikes into queues without crashing worker servers.
- **Asynchronous Execution**: Producers push messages onto the queue and immediately return an acknowledgement to the user without waiting for the slow worker to finish.

---

## Core Characteristics of Traditional Message Queues

Traditional message queues (typically implemented inside an internal private network or virtual private cloud) have distinct properties:

| Property | Description |
| :--- | :--- |
| **Co-location / Closely Related** | Services generally run inside the same data center, private subnet, or tightly integrated enterprise cluster. |
| **Close Coupling of Schemas** | Services usually share common data models, serialization protocols (Protobuf, JSON schemas, Avro), and trusted security boundaries. |
| **Asynchronous Delivery** | The sender does not wait for the consumer to finish processing; delivery is decoupled across time. |
| **Guarantees of Delivery** | Provides persistent message stores, acknowledgements (`ACK`), and retries with semantics like *at-least-once* or *exactly-once* delivery. |
| **Ordered Transactions** | Message brokers can enforce FIFO (First-In, First-Out) ordering within queues, ensuring chronological state transitions. |

### Typical Internal Use Cases
- **Email & Notification Dispatch**: Offloading user registration confirmation emails.
- **Media Transcoding**: Resizing user profile pictures, processing video uploads.
- **Data Warehousing & Analytics**: Streaming audit logs and user activity events to long-term storage.
- **Database Synchronization**: Propagating writes to secondary read-replicas or Elasticsearch indexes.

!!! mistake "Common mistake: assuming each message arrives exactly once"
    Most brokers promise *at-least-once* delivery: if a consumer crashes before acknowledging a message, the broker sends it again. So a "charge the card" message can be processed twice. Make consumers *idempotent*: record each message's ID and skip ones you've already handled.

---

## The Transition: What About Internet-Distributed Services?

Traditional message queues work smoothly within a single organization's managed infrastructure, but modern web ecosystems operate across the public internet between distinct, autonomous organizations:

```mermaid
graph TD
    subgraph "Internal Infrastructure (Message Broker Works Great)"
        Web[Web App] <--> MB((Message Broker))
        MB <--> Worker[Worker Service]
    end

    subgraph "Public Internet (No Common Broker)"
        Web -.->|Public Internet| Ext1[GitHub]
        Web -.->|Public Internet| Ext2[Twilio]
        Web -.->|Public Internet| Ext3[Stripe / Payment Gateway]
    end
```

### Why Message Brokers Fail on the Public Internet:
1. **No Common Message Broker**: Organization A (e.g., your app) and Organization B (e.g., GitHub or Stripe) cannot share a private RabbitMQ/Kafka cluster due to security, firewall, network isolation, and liability reasons.
2. **Public Endpoint Exposure**: Services across the internet communicate via standard public protocols, specifically **HTTP/HTTPS**.
3. **Relaxed Guarantees**: Delivery ordering or complex distributed transaction locks across third-party internet services are neither practical nor required.
4. **Need for Simplicity**: What is needed is lightweight messaging built on open, ubiquitous standards (like REST / HTTP POST callbacks).

---

## Summary

!!! takeaways "Remember"
    - Inside one system, a broker (RabbitMQ, Redis) is ideal: it's trusted, low-latency and on a private network.
    - Across companies you can't share a broker. Firewalls, trust, protocols and ownership all get in the way.
    - So messaging over the internet falls back to plain HTTP, which leads to lightweight API calls and webhooks.

### Transition to Next Topic

- **Internal / Microservice Messaging** $\rightarrow$ Solved efficiently with Message Queues / Brokers (RabbitMQ, Redis, Celery).
- **Cross-Organization / Internet-Distributed Messaging** $\rightarrow$ Requires Lightweight API Calls & Webhooks using standard HTTP infrastructure.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Why can't Stripe just put payment events onto *your* RabbitMQ queue?

    ??? success "Show answer"
        It would need network access into your private infrastructure and broker credentials, and it would depend on your broker's protocol and uptime. That raises security, trust and coupling problems. Plain HTTPS POSTs (webhooks) avoid all of them.
