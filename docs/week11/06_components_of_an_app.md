# Components of an application

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Identify the server-side components: frontend server, database, load balancer, proxy.
    - Explain how network type (mobile vs broadband) affects design.
    - Match the application type (data-heavy vs media-heavy) to the architecture.
    - Trace a full request through every component.

!!! question "Start with a problem"
    Under load the app slows down. Is it the network, the app server, the database, or the images? Adding servers only helps if you know which.

    This page goes through each component that can become the bottleneck.

---

## The pieces of a production app

In development, one `flask run` process does everything. In production, the work is split between components, each good at one job and each able to be scaled or replaced on its own:

```mermaid
flowchart TD
    I([Internet]) --> CDN["CDN / proxy<br/><small>serves static files, caches responses</small>"]
    CDN --> LB["Load balancer<br/><small>spreads requests across app servers</small>"]
    LB --> A1["App server 1<br/><small>business logic</small>"]
    LB --> A2["App server 2<br/><small>business logic</small>"]
    A1 & A2 --> C[("Cache<br/><small>Redis / Memcached</small>")]
    C --> DB[("Database<br/><small>PostgreSQL, MongoDB</small>")]
```

Each one can be the bottleneck, so it helps to know what each does.

---

## The frontend (static file) server

The frontend server sends **files that are the same for everyone**: your built Vue app's HTML, JavaScript and CSS, plus images and fonts. It runs no business logic and never touches the database.

Flask can serve these files, but slowly, and every file it sends ties up a worker that could be handling an API request. A web server such as **Nginx** sends static files very fast with little CPU, so the usual arrangement is: Nginx serves `/static/` straight from disk and forwards everything else to Flask.

```nginx
server {
    listen 80;
    server_name example.com;

    location /static/ {                       # files: served by Nginx directly
        root /var/www/myapp;
        expires 1y;                           # browsers may cache for a year
        add_header Cache-Control "public";
    }

    location / {                              # everything else: passed to Flask
        proxy_pass http://127.0.0.1:5000;
    }
}
```

Other common choices are **Apache**, **Caddy** (which sets up HTTPS automatically), and managed hosting such as **Netlify**, **Vercel**, or **S3 with CloudFront**, which put your files on a CDN for you.

---

## The database server

The database stores everything that must last: users, enrolments, submissions. In production it runs as its **own server**, often on its own machine, because it needs a lot of memory (for indexes and cached data) and disk speed, and shouldn't compete with the app for them. Separating them also lets you give the database more resources without touching the app servers.

**Connection pooling.** Opening a database connection costs a network round trip, authentication and setup. A **connection pool** keeps a few connections open and lends them to requests in turn; when all are busy, the next request waits for one. SQLAlchemy (and so Flask-SQLAlchemy) pools connections for you; PgBouncer does it in front of PostgreSQL for many app servers.

**Scaling the database.** Most apps read far more than they write, which suggests the first step:

```mermaid
flowchart LR
    W["Writes<br>INSERT, UPDATE, DELETE"] --> P[("Primary")]
    P -->|"copies changes"| R1[("Replica 1")]
    P -->|"copies changes"| R2[("Replica 2")]
    R1 --> Q["Reads<br>SELECT"]
    R2 --> Q
```

- **Read replicas** are copies of the database that answer `SELECT` queries, while the single **primary** takes all writes. Replicas lag slightly behind, so a page that must show the user's own fresh write should read from the primary.
- **Sharding** splits the data itself across several databases, for example by user ID. It's powerful and complicated, and needed only at very large scale.

---

## The load balancer

Once one app server isn't enough, you run several, and a **load balancer** in front spreads requests between them. It also:

| Job | What it means |
|---|---|
| Health checks | Every few seconds it requests something like `/health` from each server and stops sending traffic to any that fail, until they recover |
| TLS termination | It handles HTTPS, so app servers receive plain HTTP on the private network |
| Sticky sessions | It can send a user back to the same server each time, if the app needs that |
| Draining | It lets a server finish its current requests before taking it out, so deployments cause no errors |

How it chooses a server:

- **Round robin**: each server in turn, A, B, C, A, B, C…
- **Least connections**: whichever server has the fewest requests in progress; better when some requests take much longer than others.
- **IP hash**: the same client address always goes to the same server.

A **layer 4** load balancer sees only TCP connections (addresses and ports) and is very fast. A **layer 7** load balancer understands HTTP, so it can route by URL or header, for example `/api/` to API servers and `/static/` to file servers. Nginx, HAProxy and cloud load balancers can do both.

!!! mistake "Common mistake: keeping state on one app server"
    With several app servers, a user's next request may go to a different one. Anything kept in one server's memory, such as a Python dict of logged-in users, uploaded files on its local disk, or the default in-memory Flask-Caching backend, then seems to vanish. Keep shared state in the database, Redis or object storage, and the servers become interchangeable.

---

## The proxy

A **proxy** passes requests on for someone else.

- A **forward proxy** acts for **clients**: a company's proxy that employees' browsers go through to reach the internet.
- A **reverse proxy** acts for **servers**: clients connect to it as if it were your site, and it passes the requests to your app servers behind it. Nginx in the config above is a reverse proxy, and so are CDNs and load balancers.

A reverse proxy is the natural place for jobs that every request needs: **caching**, **TLS**, **compression**, **rate limiting**, **routing** different paths to different services, and hiding the app servers' addresses. Nginx can cache API responses for a short time:

```nginx
proxy_cache_path /var/cache/nginx keys_zone=api_cache:10m max_size=1g;

server {
    location /api/courses {
        proxy_pass http://127.0.0.1:5000;
        proxy_cache api_cache;
        proxy_cache_valid 200 60s;           # keep successful answers for 60 s
    }
}
```

The first request in each minute reaches Flask and the database; every other request in that minute is answered by Nginx straight from its cache. Caching is covered fully in [Caching](09_caching.md).

---

## The network: mobile and broadband

The [Speed](02_speed.md) page covers latency and bandwidth. What matters here is how different your users' connections can be:

| | Fibre broadband | 4G | Weak mobile signal |
|---|---|---|---|
| Download | 100 to 1,000 Mbit/s | 10 to 50 Mbit/s | 1 to 5 Mbit/s |
| Latency | 5 to 20 ms | 30 to 70 ms | 100 to 500 ms |
| Stability | Steady | Varies | Drops out |
| Data | Usually unlimited | Often limited by plan | Often limited by plan |

Many of your users will be on phones, so design for the slow case:

- **Send fewer bytes:** on a metered plan a heavy page costs the user money, and on a weak signal a 2 MB JavaScript bundle can take many seconds. Compress, code-split and lazy-load.
- **Make fewer round trips:** at 100 ms each, 20 sequential requests take 2 seconds before any data arrives. Bundle files, use HTTP/2, and cut third-party scripts.
- **Send images at the right size** with `srcset`, in WebP or AVIF.
- **Cope with dropped connections:** a service worker can cache the app so it still opens offline (see the PWA section of [SPA architecture](../week7/04_spa_modern_web_architecture.md)).

---

## The kind of application

What your app mostly does decides where it will struggle.

**Data-intensive apps**, such as dashboards, feeds, search and transaction histories, run many or heavy database queries per request, so the **database** is the bottleneck. In roughly this order:

1. Add **indexes** on the columns you filter and sort by, and look at slow queries with `EXPLAIN`.
2. **Paginate**: never return every row.
3. **Cache** expensive results in Redis for a few minutes.
4. Move heavy reports to **background tasks** (Celery).
5. Add **read replicas**, or store precomputed totals instead of computing them on every request.

Caching a slow aggregate with Redis:

```python
import json

def sales_by_region():
    cached = redis_client.get("sales_by_region")
    if cached:
        return json.loads(cached)
    rows = db.session.execute(
        text("SELECT region, SUM(amount) AS total FROM orders GROUP BY region")
    ).mappings().all()
    result = [dict(r) for r in rows]
    redis_client.setex("sales_by_region", 300, json.dumps(result))   # 5 minutes
    return result
```

**Media- and script-heavy apps**, such as shop catalogues, photo sites, news sites and large single-page apps, have quick database work but **many large files**, so bandwidth and the browser are the bottleneck. The fixes are on the client side: a CDN, modern image formats at the right sizes, lazy loading, code-splitting, long cache lifetimes for static files, and streaming video rather than downloading it. Resizing and converting images is usually done once, on upload, with a library such as Pillow or a service such as Cloudinary.

| App type | Usual bottleneck | Main fixes |
|---|---|---|
| Data-intensive | The database | Indexes, pagination, Redis cache, replicas, background jobs |
| Image-heavy | Bandwidth | CDN, WebP/AVIF, `srcset`, lazy loading |
| Script-heavy | The user's browser and CPU | Code-splitting, less JavaScript, server-side or static rendering |
| Compute-heavy (video, ML) | Server CPU or GPU | Job queues (Celery) and separate worker machines |

---

## One request through every component

```mermaid
flowchart TD
    A([User types a URL]) --> B["1 · DNS: example.com → CDN"]
    B --> C{"2 · CDN edge:<br/>static file?"}
    C -- "yes: CSS, JS, image" --> Z1(["Served from the CDN cache, ~5 ms"])
    C -- "no: dynamic request" --> D["3 · Load balancer picks a healthy app server"]
    D --> E["4 · App server: authenticate, run the logic"]
    E --> F{"Redis cache hit?"}
    F -- yes --> H
    F -- no --> G["5 · Database query;<br/>result saved in Redis"]
    G --> H["6 · Build the HTML / JSON response"]
    H --> I["7–8 · Back through the load balancer;<br/>Nginx may compress it"]
    I --> J(["9 · Browser renders the page"])
```

To find the bottleneck from the opening problem, measure each step rather than guess: the browser's Network tab shows time spent downloading files, server logs or [monitoring](08_monitoring_and_measuring.md) show time inside Flask, and slow-query logs show time in the database.

## Summary

!!! takeaways "Remember"
    - A production app is **never just one server** — it is a system of specialized components, each with a distinct role.
    - **Frontend server** (Nginx) handles static assets efficiently, freeing the app server for dynamic work.
    - **Database server** is the most common scaling bottleneck — separate it from the app server and scale it independently with replicas.
    - **Load balancer** enables horizontal scaling — add more app servers and distribute traffic across them.
    - **Proxy** adds caching, security, compression, and routing between clients and servers.
    - **Mobile networks** have much higher latency and lower bandwidth than broadband — optimize for mobile users by minimizing payload size and request count.
    - **Data-intensive apps** bottleneck at the database → optimize with indexes, caching, and read replicas.
    - **Image/script-intensive apps** bottleneck at asset delivery → optimize with CDN, compression, and modern formats.
    - Understanding which component is the bottleneck guides every scaling decision.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    What's the difference between a forward proxy and a reverse proxy?

    ??? success "Show answer"
        A **forward** proxy acts for *clients* (for example a corporate proxy filtering employees' browsing). A **reverse** proxy acts for *servers*: it sits in front of your app (for example Nginx) to balance load, cache and terminate TLS.

!!! quiz "Question 2"
    You add a second Flask server behind a load balancer, and users start getting logged out at random. What's the likely cause?

    ??? success "Show answer"
        Something about the login lives on one server only, for example sessions kept in that server's memory, or each server using a different `SECRET_KEY` so it can't read the other's session cookies. Use the same secret key everywhere and keep server-side session data in Redis or the database (or turn on sticky sessions as a stopgap).
