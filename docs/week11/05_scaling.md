# Scaling

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Define scaling and compare vertical with horizontal scaling.
    - Separate static from dynamic content when scaling.
    - Reason about throughput, bottlenecks and sudden traffic spikes.
    - Locate the likely bottleneck (often the database) and know which page covers each component.

This page covers multi-user performance — how a web application behaves when many users access it simultaneously.

!!! question "Start with a problem"
    Your app runs perfectly for the five people testing it. On launch day, 3,000 students log in within ten minutes and it falls over.

    Scaling is about keeping that one-user experience when many users arrive at once.

---

## What is Scaling?

**Scaling** is the ability of a system to **handle increasing amounts of work** — more users, more requests, more data — without degrading in performance or availability.

Unlike **speed** (a single-user concern), scaling is about **many users at once**:

```
Speed:    1 user  ──▶ Server ──▶ Response in 200ms
                                ✅ Fast

Scaling:  1,000 users ──▶ Server ──▶ Response in 200ms each
                                     ✅ Scaled well

          10,000 users ──▶ Server ──▶ Response in 8,000ms or crash
                                      ❌ Not scaled
```

### Two Types of Scaling

| Type | Description | How |
|---|---|---|
| **Vertical Scaling** (Scale Up) | Add more power to the existing server — more CPU, more RAM | Upgrade the machine |
| **Horizontal Scaling** (Scale Out) | Add more servers and distribute load across them | Add more machines + load balancer |

```
Vertical Scaling:              Horizontal Scaling:
┌──────────────┐               ┌────┐ ┌────┐ ┌────┐
│  Server      │               │ S1 │ │ S2 │ │ S3 │
│  4 CPU → 16  │               └────┘ └────┘ └────┘
│  16GB → 64GB │                    ↑
└──────────────┘               Load Balancer distributes requests

Simple but has a ceiling         Complex but nearly unlimited capacity
```

---

## Static vs Dynamic Content

The nature of your content fundamentally determines how hard it is to scale.

### Static Content

**Definition:** Content that is the **same for every user** and does not change based on user input or database state. Generated at build time, not request time.

**Examples:**
- **Wikipedia** — Articles are mostly pre-rendered HTML. The same page is served to every visitor.
- **MDN (Mozilla Developer Network)** — Documentation pages are static HTML files.
- Personal blogs, marketing sites, documentation sites.

**Scaling characteristics:**
- Extremely easy to scale — files can be cached infinitely at every level (CDN, proxy, browser).
- No server-side computation per request.
- A single CDN can serve millions of static pages globally with minimal infrastructure.
- Cost is very low.

```
User in India ──▶ CDN Node (Mumbai) ──▶ cached HTML ──▶ Response < 10ms
User in USA   ──▶ CDN Node (Virginia) ──▶ cached HTML ──▶ Response < 10ms
(No origin server involved at all)
```

### Dynamic Content

**Definition:** Content that is **generated per request**, tailored to the specific user, their session, or the current state of the database.

**Examples:**
- **E-commerce** (Amazon, Flipkart) — Product pages show personalised recommendations, live inventory, user-specific prices.
- **Learning platforms** (Coursera, Udemy) — Dashboard shows a user's enrolled courses, progress, certificates.
- Social feeds, banking dashboards, booking systems.

**Scaling characteristics:**
- Hard to scale — every request requires computation (database query, business logic, template rendering).
- Cannot be fully cached (user-specific data must be fresh).
- More servers, smarter architecture, and caching strategies all required.
- Cost is significantly higher.

```
User request ──▶ Load Balancer ──▶ App Server ──▶ Database Query
                                                        │
                                               Personalised response
                                               assembled & returned
```

### Static vs Dynamic: Comparison

| Aspect | Static | Dynamic |
|---|---|---|
| **Content** | Same for everyone | Personalised per user |
| **Generated** | At build time | At request time |
| **Caching** | Fully cacheable | Partially cacheable at best |
| **Scaling ease** | Trivial (CDN) | Complex (servers, DB, cache layers) |
| **Examples** | Wikipedia, MDN, blogs | E-commerce, dashboards, social feeds |
| **Cost** | Very low | High |

---

## Response Under Load

### Requests Per Second (RPS) / Throughput

**Throughput** is the number of requests a system can handle per unit of time.

- Also expressed as **RPS** (Requests Per Second) or **TPS** (Transactions Per Second).
- A server has a maximum throughput — beyond that, responses slow down or requests are dropped.

**What happens as load increases:**

```
Response Time
     │
     │                                          ╭──── Requests dropped / errors
     │                              ╭──────────╯
     │                   ╭─────────╯  ← Degradation zone
     │─────────────────╮╯
     │  Stable zone     │
     └──────────────────────────────────────────────────────▶ Requests/Second
     0       100       200       300       400       500
             ↑                   ↑
         Normal load          Capacity limit
```

- In the **stable zone**: response time is consistent regardless of load.
- In the **degradation zone**: response time increases as resources become saturated.
- Beyond capacity: requests queue up, timeouts occur, errors increase, server may crash.

### Bottlenecks Under Load

When a system struggles under load, the bottleneck is usually one of:

| Bottleneck | Symptom | Solution |
|---|---|---|
| **CPU** | 100% CPU, slow processing | Scale horizontally, optimize code |
| **Memory** | OOM errors, swapping to disk | Add RAM, fix memory leaks, limit cache size |
| **Database** | Slow queries, DB connection pool exhausted | Query optimization, DB replicas, caching |
| **Network I/O** | High network latency, timeouts | CDN, HTTP/2, compression |
| **Disk I/O** | Slow file reads/writes | SSD, in-memory storage (Redis), caching |

---

## Response Under Sudden Changes in Load

Gradual load increase is manageable. **Sudden spikes** are far more dangerous.

### Real-World Spike Scenarios

- **Flash sale** — Thousands of users simultaneously hit "Buy Now" at 12:00:00.
- **Viral content** — A post goes viral; site traffic multiplies 50× in minutes.
- **News event** — A breaking news site suddenly gets 100× its usual traffic.
- **DDoS attack** — Malicious flood of requests intended to overwhelm the server.

### Problems Caused by Spikes

```
Normal traffic:     ──────────────────────────────────
Spike:              ──────────────────╭──╮────────────
                                       │  │
                                 Spike arrives
                                       │
                    ┌──────────────────▼──────────────┐
                    │  Server overwhelmed              │
                    │  ├── Queue fills up             │
                    │  ├── Response times spike       │
                    │  ├── Errors / 503s              │
                    │  └── Possible crash             │
                    └─────────────────────────────────┘
```

### Strategies for Handling Spikes

| Strategy | Description |
|---|---|
| **Auto-scaling** | Cloud infrastructure automatically adds servers when load rises (AWS Auto Scaling, GCP Managed Instance Groups) |
| **Rate limiting** | Cap requests per user/IP to prevent any single source from overwhelming the server |
| **Queue-based architecture** | Put requests into a queue (e.g., RabbitMQ, Kafka); workers process at a controlled rate |
| **Circuit breaker** | Automatically reject or return cached responses when system is under stress, to prevent total collapse |
| **CDN offloading** | Serve as much as possible from CDN — takes a huge proportion of load off the origin server |
| **Graceful degradation** | Return a simplified version of the page under extreme load (e.g., disable recommendations, show cached data) |

---

## Predictability of Load

Knowing *when* load will come is as important as being able to handle it.

### Types of Load Patterns

| Pattern | Description | Example |
|---|---|---|
| **Predictable cyclical** | Regular peaks at known times | News site peaks in morning; e-commerce peaks weekday evenings |
| **Predictable spikes** | Known events with predictable high load | Black Friday, IPL match streaming, exam results |
| **Unpredictable spikes** | Sudden, unforeseeable events | Viral content, breaking news, server going down causing retry storms |
| **Steady / flat** | Consistent load, little variation | Internal enterprise tools, B2B SaaS |

### Why Predictability Matters

- **Predictable:** You can pre-scale — provision extra servers *before* the event, not after.
- **Unpredictable:** You need **auto-scaling** and **resilience** built in from day one.

**Example:**
A Diwali sale announcement is sent at 10am for a 12pm sale start — the dev team can manually scale up the fleet at 11:30am. A news story going viral at 3am gives no such warning.

---

## Where the bottlenecks live

Every request passes through several components, and any one of them can become the bottleneck when load grows. The next three pages cover them in detail.

```mermaid
flowchart LR
    U([Users]) --> LB[Load balancer]
    LB --> A1[App server 1]
    LB --> A2[App server 2]
    LB --> A3[App server 3]
    A1 & A2 & A3 --> C[(Redis cache)]
    A1 & A2 & A3 --> DB[(Database)]
    CDN[CDN / proxy] -. static files .-> U
```

| Page | What it covers | The scaling question |
|---|---|---|
| [Components of an app](06_components_of_an_app.md) | Frontend and database servers, load balancer, proxy, network, data- vs asset-heavy apps | Which component will run out first? |
| [Server architecture](07_server_architecture.md) | Load-balancing algorithms, reverse proxies and CDNs, database replicas and sharding, language and async choices | How do we add capacity to that component? |
| [Monitoring and measuring](08_monitoring_and_measuring.md) | Server logs, ELK, Prometheus and Grafana, alerting | How do we *see* the bottleneck before users do? |

!!! tip "Rule of thumb"
    Reads are easy to scale (cache them, add read replicas). Writes are hard, because every copy must agree. When a Flask app slows down under load, check the database first.

## Summary

!!! takeaways "Remember"
    - **Scaling = multi-user performance.** Speed is for one user; scaling is for thousands.
    - **Vertical scaling** (bigger machine) is simple but has a ceiling. **Horizontal scaling** (more machines) is complex but unlimited.
    - **Static content scales trivially** (CDN); **dynamic content** is where the real scaling challenges live.
    - Know your load patterns — **predictable spikes** can be pre-scaled; **unpredictable spikes** require auto-scaling and resilience.
    - Every component — **load balancer, proxy/CDN, app server, database, language/runtime** — is a potential bottleneck.
    - **Reads scale easily** (replicas); **writes are the hard part** in database scaling.
    - **Language choice matters:** interpreted languages (Python) are slower and have concurrency limitations (GIL); async I/O (asyncio, Node.js) is key for I/O-bound scaling.
    - **You cannot scale what you cannot see** — implement server logs and live monitoring (ELK + Prometheus/Grafana) from day one.
    - **Measure first, then scale** — find your actual bottleneck before throwing more hardware at the problem.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Your Flask app stores uploaded files on the server's local disk. Why does this block horizontal scaling?

    ??? success "Show answer"
        With several servers, a file saved on server A isn't on server B, so later requests that land elsewhere fail. Use shared storage (an object store such as S3, or a shared volume) so every server sees the same files.

!!! quiz "Question 2"
    Results day brings 50× normal traffic for an hour. Name two strategies.

    ??? success "Show answer"
        Cache the results pages or API (CDN or Redis), scale out app servers in advance or with autoscaling, queue non-urgent work, or serve a lighter page under load.
