# Server architecture

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain load-balancing algorithms and sticky sessions.
    - Describe caching proxies and CDNs.
    - Choose a database and explain why writes are harder to scale than reads.
    - Weigh server-language factors: interpreted vs compiled, threading, async.

!!! prereq "Before you start"
    [Components of an application](06_components_of_an_app.md).

!!! question "Start with a problem"
    You add a second Flask server behind a load balancer. Now users are randomly logged out, and uploaded files sometimes "disappear".

    Both servers kept state locally. Scaling out needs stateless servers and shared storage, among other choices covered here.

---

## Four decisions that set your limits

When an app outgrows one server, four choices decide how far it can grow:

- **Load balancing:** how traffic is spread across several app servers.
- **Proxies and CDNs:** how much traffic is answered from a cache before it reaches your code.
- **The database:** which kind you use, and how you scale reads and writes.
- **The language and runtime:** how many requests each server can handle at once.

A poor choice in any of them becomes a ceiling that needs a redesign to get past. This page takes them in turn.

---

## Load balancing

A **load balancer** sits in front of several copies of your app and sends each request to one of them. It means:

- no single server is overloaded while others sit idle;
- if a server fails, traffic goes to the healthy ones;
- you can add or remove servers without downtime.

```mermaid
flowchart LR
    R([Incoming requests]) --> LB["Load balancer<br/><small>1. receive · 2. pick a server (algorithm)<br/>3. forward · 4. return the response</small>"]
    LB --> A["Server A<br/>Flask :5000"]
    LB --> B["Server B<br/>Flask :5001"]
    LB --> C["Server C<br/>Flask :5002"]
```

### Choosing a server

| Algorithm | How it picks | Good for | Weakness |
|---|---|---|---|
| **Round robin** | A, B, C, A, B, C… | Similar servers, similar requests | Ignores load: a server stuck on a 10-second request still gets its turn |
| **Weighted round robin** | Like round robin, but a weight-3 server gets three times the share of a weight-1 server | Servers of different sizes | Weights are fixed, not based on current load |
| **Least connections** | The server with the fewest requests in progress | Requests that take very different times | Needs to track connections (cheap in practice) |
| **IP hash** | `hash(client IP) % number of servers`, so a client always reaches the same server | Apps that keep sessions in server memory | Uneven if many users share one IP (a college network); clients move when servers are added |
| **Least response time** | Fewest connections and fastest recent responses | The most load-aware | Needs ongoing measurement |

### Health checks

The load balancer regularly calls an endpoint such as `GET /health` on each server. If a server stops answering, or answers with errors, it is taken out of rotation; once it answers correctly several times in a row, it is put back. A Flask health check can be as small as:

```python
@app.get("/health")
def health():
    return {"status": "ok"}
```

### Make the servers stateless

Back to the opening problem. Behind a load balancer, consecutive requests from one user can reach different servers, so nothing a user depends on may live only on one server:

| State | Where it must live instead |
|---|---|
| Logged-in sessions | Redis or the database (Flask-Session can store them there), or a signed token such as a JWT that the client sends every time |
| Uploaded files | Shared storage: an object store such as Amazon S3, or a shared disk |
| Cached data | A shared cache such as Redis, not a Python dictionary |
| Background jobs | A queue such as Celery with Redis, not a thread inside the web server |

IP hash ("sticky sessions") hides the session problem, but users are still logged out when their server restarts. Stateless servers are the real fix: any server can then handle any request, and you can add or remove servers freely.

??? info "Deep dive: managed and self-hosted load balancers"
    | Option | Notes |
    |---|---|
    | **AWS Application Load Balancer** | Works at the HTTP level: can route `/api/*` and `/static/*` to different server groups, shift a percentage of traffic to a new version, and add servers automatically with auto-scaling |
    | **AWS Network Load Balancer** | Works at the TCP level: very fast, for non-HTTP traffic |
    | **Google Cloud Load Balancing** | One global IP address; users connect to the nearest Google location, which routes to the nearest healthy server |
    | **Azure Load Balancer, Application Gateway, Front Door** | TCP-level, HTTP-level with a firewall, and global with a CDN, respectively |
    | **Nginx** | Load balancer, reverse proxy and static file server in one; the usual choice in front of Gunicorn |
    | **HAProxy** | A long-standing, very fast TCP and HTTP load balancer |
    | **Traefik** | Finds Docker and Kubernetes services automatically |
    | **Envoy** | The proxy used inside service meshes such as Istio |

---

## Caching proxies and CDNs

### Caching proxies

A **caching proxy** (for example Nginx with caching turned on) sits in front of your app, keeps copies of responses, and answers repeat requests itself.

The effect on capacity is large. If your Flask server can handle 500 requests per second and 90% of requests are answered from the cache, the server only sees one request in ten, so together they can serve around 5,000 per second.

Your app decides what may be cached, and for how long, with the `Cache-Control` response header: for example `public, max-age=60` for a public product list, and `no-store` for anything personal. [Caching](09_caching.md) covers these headers in detail.

The hard part is **invalidation**: making sure users don't keep getting an old copy after the data changes. The usual approaches are:

- **Expiry:** cache for a fixed time (`max-age`) and accept data that is up to that old.
- **Purge on write:** when data changes, delete the cached copy.
- **Versioned file names** for static files: `app.a3f9b2c1.js` gets a new name whenever its content changes, so it can be cached for a year. Vue CLI builds name files this way.

??? example "Deep dive: an Nginx proxy cache"
    ```nginx
    proxy_cache_path /var/cache/nginx keys_zone=app_cache:10m max_size=2g inactive=60m;

    server {
        location /api/ {
            proxy_pass          http://backend;
            proxy_cache         app_cache;
            proxy_cache_valid   200 302 10m;    # cache successful responses for 10 minutes
            proxy_cache_valid   404     1m;     # cache "not found" for 1 minute
            proxy_cache_use_stale error timeout updating;  # serve an old copy if the app is down
            add_header          X-Cache-Status $upstream_cache_status;  # HIT or MISS, for debugging
        }
    }
    ```

    Nginx builds each cache key from the method, host, path and query string, so `/api/products?category=shoes` and `/api/products?category=bags` are cached separately.

### CDNs

A **content delivery network (CDN)** is a caching proxy with copies in hundreds of cities. Users are routed to the nearest one, called an **edge** location or **point of presence**.

Distance matters because of the speed of light. A request from Tokyo to a server in London and back takes around 300 ms before any data arrives. From Tokyo to a CDN edge in Tokyo, it takes around 10 ms.

```mermaid
flowchart TD
    O["Origin server<br/>(London)"] --> T["Edge: Tokyo"] & N["Edge: New York"] & M["Edge: Mumbai"]
    T --> UA([Users in Asia])
    N --> UU([Users in the US])
    M --> UI([Users in India])
```

On each request, the edge checks its cache. On a hit it answers immediately; on a miss it fetches from your server, stores a copy and answers. Your server only sees the misses.

| Content | Put it on a CDN? |
|---|---|
| Images, fonts, CSS and JavaScript bundles | Yes, for up to a year, with versioned file names |
| HTML of a static site | Yes, for minutes to hours |
| Public API data, such as a course catalogue | Sometimes, for seconds to minutes |
| Anything specific to one user, or tokens | No |

CDNs also handle HTTPS certificates, absorb DDoS attacks and filter malicious requests at the edge, and some can run your code there (Cloudflare Workers, Lambda@Edge). Common providers are Cloudflare (with a free tier), Amazon CloudFront, Fastly and Akamai.

---

## The database

### Choosing one

There is no best database; the right one depends on the shape of your data and how you read it.

**Relational databases** store tables with fixed columns, linked by foreign keys and queried with SQL. Use one when the data has relationships (students, courses, enrolments), you need transactions that succeed or fail as a whole (a payment), or you need flexible queries with joins. This covers most web apps.

- **SQLite:** a single file, no server to run. Ideal for development and your course project, but only one write can happen at a time.
- **PostgreSQL:** the default choice for production. Strict, full-featured, open source, and good with JSON too.
- **MySQL / MariaDB:** widely hosted, also a good choice.

**Other ("NoSQL") databases** each solve one problem well:

| Kind | Example | Use it for |
|---|---|---|
| Key-value, in memory | **Redis** | Caching, sessions, queues, counters, leaderboards |
| Document | **MongoDB** | JSON-like records whose fields vary a lot |
| Key-value, managed | **DynamoDB** | Huge scale with simple lookups by key |
| Wide-column | **Cassandra** | Enormous numbers of writes, such as sensor data |
| Search | **Elasticsearch** | Full-text search and log analysis, alongside your main database |
| Graph | **Neo4j** | Data that is mostly relationships, such as social networks |
| Time series | **InfluxDB**, **TimescaleDB** | Metrics and measurements over time |

A typical app uses PostgreSQL as its main database, plus Redis for caching and queues. Add others only when a specific need appears.

### Why reads are easy to scale and writes are hard

Most apps read far more than they write: a news site or a social feed might read 50 to 100 times for every write. Chat is closer to half and half; logging and sensors are mostly writes.

**Reads** don't change anything, so any number of copies can answer them. **Read replicas** are copies of the database that receive every change from the main one (the **primary**) and answer `SELECT` queries:

```mermaid
flowchart TD
    W([Writes]) --> P[("Primary (leader)<br/><small>reads and writes</small>")]
    P -- replication --> R1[("Read replica 1<br/><small>SELECT only</small>")]
    P -- replication --> R2[("Read replica 2<br/><small>SELECT only</small>")]
    P -- replication --> R3[("Read replica 3<br/><small>SELECT only</small>")]
    Q([Reads]) --> R1 & R2 & R3
```

Replication is usually **asynchronous**: the primary confirms a write straight away and the replicas catch up a fraction of a second later. So a user who has just saved something might, briefly, not see it if their next read goes to a replica. Send reads that must be up to date to the primary.

Your code chooses where each query goes:

```python
from sqlalchemy import create_engine, text

primary = create_engine("postgresql://primary-host/mydb")
replica = create_engine("postgresql://replica-host/mydb")

def get_user(user_id):
    with replica.connect() as conn:          # reads can go to a replica
        return conn.execute(text("SELECT * FROM users WHERE id = :id"),
                            {"id": user_id}).first()

def rename_user(user_id, name):
    with primary.begin() as conn:            # writes must go to the primary
        conn.execute(text("UPDATE users SET name = :n WHERE id = :id"),
                     {"n": name, "id": user_id})
```

**Writes** are harder because every write must go through one place, so that two servers can't make conflicting changes (two students booking the last seat). The options, roughly in the order you'd try them:

1. **A bigger primary server:** more CPU, memory and faster disks. Easy, but there is a limit.
2. **Batch writes:** insert 100 rows in one statement instead of 100 statements, or collect events and write them every few seconds (accepting that a crash may lose the last few).
3. **Move slow writes out of the request:** put them on a [Celery](../week9/05_celery.md) queue.
4. **Sharding:** split the data across several databases by a key, such as users 0–999,999 on one and 1,000,000–1,999,999 on the next. Each shard has its own primary, so writes are spread out. But queries across shards become hard, and splitting a shard again later is painful. Most apps never need it.

??? info "Deep dive: CQRS, event sourcing and write-optimised databases"
    - **CQRS** (command query responsibility segregation) uses separate data models for writing and for reading, each shaped for its job, kept in step in the background.
    - **Event sourcing** never updates rows: it appends every change to a log, and works out the current state by replaying it. A bank statement works this way.
    - **Write-optimised databases** such as Cassandra store data in *log-structured merge trees*, where every write is a fast append to the end of a file. Reads are slower, because they may have to check several files.

    All three scale very well and add a lot of complexity. They are for very large systems.

---

## The language and runtime

### Does language speed matter?

Languages run at very different speeds. C, Rust and Go are compiled to machine code ahead of time. Java and C# are compiled to bytecode, which a **just-in-time (JIT) compiler** turns into machine code while the program runs. JavaScript in Node.js is JIT-compiled too. Python is interpreted and is often 50 to 100 times slower than C for pure computation.

For a typical web request, though, the app spends most of its time **waiting**:

```text
[app logic: 5 ms] [waiting for the database: 150 ms] [building the response: 5 ms]
```

Making the 10 ms of Python twice as fast barely changes the total. For web apps that mostly wait on databases and other services (**I/O-bound** work), what matters is how many requests a server can handle **at once** while they wait. Language speed matters for **CPU-bound** work such as image processing or machine learning, and there Python usually calls libraries written in C (NumPy, Pillow) or hands the job to a background worker.

### Handling many requests at once

| Model | How it works | Example | Strengths | Weaknesses |
|---|---|---|---|---|
| **Several processes** | Each worker is a separate copy of the app | Gunicorn running Flask with 4 workers | Simple; one crash doesn't affect the rest | Each process uses its own memory (often 50–100 MB), so a server runs tens, not thousands |
| **Several threads** | Workers share one process's memory | Java servers, Gunicorn with threads | Lighter than processes | Shared data needs care to avoid race conditions |
| **Event loop** | One thread starts many requests' I/O and resumes each when its result arrives | Node.js, Python `asyncio`, FastAPI | Thousands of open connections on one thread | Any slow computation blocks every request; code must use `async`/`await` |
| **Lightweight threads** | The runtime spreads very cheap threads across all CPU cores | Go's goroutines | Many thousands of concurrent tasks using all cores | Needs a language built for it |

A Flask app in production usually runs under Gunicorn with several worker processes (a common starting point is two per CPU core, plus one), behind Nginx.

!!! mistake "Common mistake: expecting threads to speed up Python computation"
    Standard Python (CPython) has a **global interpreter lock (GIL)**: only one thread runs Python code at a time. Threads still help while waiting on I/O, because a waiting thread releases the lock. For CPU-heavy work, use several processes, or a background worker.

    Python 3.13 added an experimental build without the GIL, but the normal build still has it.

??? example "Deep dive: the event loop in Python and Node.js"
    While one request waits for its database or HTTP call, the event loop serves others:

    ```python
    # FastAPI with an async HTTP client
    import httpx
    from fastapi import FastAPI

    app = FastAPI()

    @app.get("/users/{user_id}")
    async def get_user(user_id: int):
        async with httpx.AsyncClient() as client:
            r = await client.get(f"https://api.example.com/users/{user_id}")  # other requests run during this wait
        return r.json()
    ```

    ```javascript
    // Express in Node.js
    app.get('/users/:id', async (req, res) => {
      const user = await db.query('SELECT * FROM users WHERE id = $1', [req.params.id]);
      res.json(user);   // the event loop served other requests while the query ran
    });
    ```

### Programming style and concurrency

The programming paradigms from [Week 3](../week3/02_programming_paradigms.md) matter on the server too:

- **Declarative** code (SQL, infrastructure written as configuration) says what you want and leaves the how to the system. The database's query planner chooses how to use indexes for you.
- **Functional** code with **pure functions** and data that is never changed in place is safe to run in parallel: with no shared mutable data, there are no race conditions. Erlang and Elixir, built on these ideas, run famously reliable systems such as WhatsApp's servers.
- Most real code mixes styles: classes to organise the app, functional `map`/`filter`-style transformations, SQL for queries.

---

## Summary

!!! takeaways "Remember"
    - A load balancer spreads requests across servers. Use least connections when requests vary in length, and IP hash only if sessions are stored on one server.
    - Make app servers stateless: keep sessions, files and caches in shared storage so any server can handle any request.
    - Caching proxies and CDNs answer repeat requests before they reach your app. `Cache-Control` headers decide what they may cache.
    - Start with PostgreSQL (SQLite for development) and add Redis for caching and queues. Choose other databases only for a specific need.
    - Reads scale by adding replicas; writes are harder, so batch them, move them to background jobs, and shard only as a last resort.
    - Web apps mostly wait on I/O, so concurrency matters more than language speed. Python's GIL means CPU-heavy work needs processes, not threads.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Why does IP-hash load balancing help a Flask app that stores sessions in memory, and what's the better fix?

    ??? success "Show answer"
        IP hash sends each client to the same server, so its in-memory session is found. Better: store sessions in Redis or the database (or use signed tokens), so any server can handle any request and a server can fail without logging users out.

!!! quiz "Question 2"
    Your app has 95% reads and 5% writes and the database is overloaded. What's the first scaling step?

    ??? success "Show answer"
        Cache frequent reads (Redis or Flask-Caching) and/or add **read replicas**. Writes are few, so they can stay on the primary.

!!! quiz "Question 3"
    A student saves their profile, the page reloads, and briefly shows the old name. The app reads from a replica. Why, and what's the fix?

    ??? success "Show answer"
        Replication lag: the replica hadn't received the update yet. Read the user's own just-changed data from the primary (for example for a few seconds after a write), and use replicas for everything else.
