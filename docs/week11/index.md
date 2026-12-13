# Week 11: Performance and Scaling

This week focuses on measuring web performance, improving user experience, and designing systems that continue to work as traffic and data grow.

!!! info "Why this week matters"
    An app that works for 10 users can fail at 10,000. This week teaches how to measure performance, find bottlenecks, and use caching and scaling to fix them.

- **Builds on:** [Week 10: Messaging and Client Updates](../week10/index.md)
- **Leads to:** [Week 12: Privacy and Security](../week12/index.md)

## How the topics fit together

```mermaid
flowchart TD
    A[Performance: speed and UX] --> B[Measure: Lighthouse and Web Vitals]
    B --> C[Scale: load balancers, proxies, CDN, DB]
    C --> D[Monitor: logs, metrics, alerts]
    C --> E[Cache: layers and HTTP headers]
    E --> F[Caching in Flask with Redis]
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [Performance fundamentals](01_performance.md) | ~3 min |
| 2 | [Speed](02_speed.md) | ~14 min |
| 3 | [User experience](03_user_experience.md) | ~9 min |
| 4 | [Tools and measurement](04_tools_and_measurement.md) | ~18 min |
| 5 | [Scaling](05_scaling.md) | ~9 min |
| 6 | [Components of an application](06_components_of_an_app.md) | ~15 min |
| 7 | [Server architecture](07_server_architecture.md) | ~26 min |
| 8 | [Monitoring and measuring](08_monitoring_and_measuring.md) | ~20 min |
| 9 | [Caching](09_caching.md) | ~14 min |
| 10 | [Caching in Flask](10_flask_caching.md) | ~17 min |
| 11 | [Summary](11_summary.md) | ~12 min |

**Total: about 157 minutes** of core reading, plus time to try the examples.


## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. Performance fundamentals

- **Performance = Speed + Scaling.** Speed is single-user; scaling is multi-user.
- Speed depends on **network latency, request count, response size, HTTP version and compression**.
- **UX is inseparable from performance**: how fast a page *feels* matters as much as how fast it is.
- Measure with tools such as **Lighthouse**, but remember a lab test is not your real users.
- **Measure first, then optimize.** Never prematurely optimize without data.

### 2. Speed

- **Speed is a single-user concern** — how fast does one request-response cycle feel?
- The **100ms rule**: responses under 100ms feel instant; over 1s, users feel the wait.
- **Perceived performance** can be improved independently of actual performance using skeleton screens and optimistic UI.
- The **5 main contributing factors** are: Network, Number of Requests, Size of Response, HTTP version, and Compression.
- **HTTP/2 multiplexing** is the single biggest protocol-level improvement — enable it on your server.
- **Compression (Brotli preferred)** can cut text asset sizes by 60–75% for free.
- **Images** are often the largest contributors to page weight — use modern formats (WebP/AVIF), resize correctly, and lazy-load.
- Always **measure with Lighthouse and DevTools Network tab** before and after optimization.

### 3. User experience

- **UI ≠ UX.** UI is how it looks; UX is how it feels. A beautiful UI can have terrible UX.
- **Performance is a first-class UX concern** — slowness, layout shifts, and unresponsive elements are UX failures.
- Users associate **speed with quality, trust, and brand credibility**.
- **Perceived performance** matters as much as actual performance — use skeleton screens, optimistic UI, and progressive loading.
- **Always show system status** — a loading indicator is better than a blank or frozen screen.
- Performance is an **accessibility and inclusion issue** — not just a luxury for fast connections.
- Measure UX with both **quantitative** (bounce rate, Core Web Vitals) and **qualitative** (user testing, recordings) methods.
- Performance and good UX create a **virtuous cycle** that compounds into business outcomes.

### 4. Tools and measurement

- **Always measure before optimizing** — guessing leads to wasted effort.
- Use **both lab (Lighthouse) and field (RUM) data** for a complete picture.
- **Lighthouse architecture:** headless Chrome + throttling + 50+ audits → 0–100 category scores.
- Know the **6 performance metrics**, what each measures, and what "good" looks like.
- **LCP, TBT, and CLS** carry the most weight in the Lighthouse Performance score (70% combined).
- **LCP and CLS are Core Web Vitals** — they directly influence Google Search ranking.
- Lighthouse also audits **Accessibility, Best Practices, and SEO** — treat all four categories seriously.
- **Automated checks have real limits** — a high score doesn't guarantee a good experience. Use them as starting points, not final verdicts.

### 5. Scaling

- **Scaling = multi-user performance.** Speed is for one user; scaling is for thousands.
- **Vertical scaling** (bigger machine) is simple but has a ceiling. **Horizontal scaling** (more machines) is complex but unlimited.
- **Static content scales trivially** (CDN); **dynamic content** is where the real scaling challenges live.
- Know your load patterns — **predictable spikes** can be pre-scaled; **unpredictable spikes** require auto-scaling and resilience.
- Every component — **load balancer, proxy/CDN, app server, database, language/runtime** — is a potential bottleneck.
- **Reads scale easily** (replicas); **writes are the hard part** in database scaling.
- **Language choice matters:** interpreted languages (Python) are slower and have concurrency limitations (GIL); async I/O (asyncio, Node.js) is key for I/O-bound scaling.
- **You cannot scale what you cannot see** — implement server logs and live monitoring (ELK + Prometheus/Grafana) from day one.
- **Measure first, then scale** — find your actual bottleneck before throwing more hardware at the problem.

### 6. Components of an application

- A production app is **never just one server** — it is a system of specialized components, each with a distinct role.
- **Frontend server** (Nginx) handles static assets efficiently, freeing the app server for dynamic work.
- **Database server** is the most common scaling bottleneck — separate it from the app server and scale it independently with replicas.
- **Load balancer** enables horizontal scaling — add more app servers and distribute traffic across them.
- **Proxy** adds caching, security, compression, and routing between clients and servers.
- **Mobile networks** have much higher latency and lower bandwidth than broadband — optimize for mobile users by minimizing payload size and request count.
- **Data-intensive apps** bottleneck at the database → optimize with indexes, caching, and read replicas.
- **Image/script-intensive apps** bottleneck at asset delivery → optimize with CDN, compression, and modern formats.
- Understanding which component is the bottleneck guides every scaling decision.

### 7. Server architecture

- **Load balancing** enables horizontal scaling — choose the right algorithm (Round Robin for simplicity, Least Connections for variable-duration requests, IP Hash for sticky sessions).
- **AWS ALB and GCP Cloud Load Balancing** are the dominant managed offerings — ALB for flexible L7 routing, GCP for true global anycast.
- **Caching proxies** multiply effective server capacity — proper `Cache-Control` headers are what makes this work.
- **CDNs** solve the latency and origin-load problem globally — serve static assets from the nearest edge node.
- **Database choice** is the most consequential architectural decision — match the DB type to your data model and access pattern, not to trends.
- **Reads scale easily** (add replicas); **writes are hard to scale** (sharding, CQRS, batching).
- **Language performance matters less than concurrency model** for I/O-bound web apps — Python with asyncio or Go outperforms synchronous Java despite being "slower" languages.
- **The GIL** makes Python multi-threading ineffective for CPU-bound work — use multiple processes (Gunicorn) or async I/O (FastAPI) instead.
- **Async/event-loop** models (Node.js, asyncio, Go goroutines) are the most scalable for I/O-heavy workloads — thousands of concurrent connections on a single thread.
- **Functional programming principles** (pure functions, immutability) make concurrent code dramatically safer and easier to reason about.

### 8. Monitoring and measuring

- **Observability has three pillars:** Logs (what happened), Metrics (how much/how fast), Traces (how a request travelled). A mature system uses all three.
- **Server logs** are the most fundamental tool — access logs, error logs, application logs, and slow query logs each reveal different problems.
- **Structured logging** (JSON) makes logs machine-searchable and dramatically more useful in an ELK stack.
- **Log rotation** is essential to prevent disk exhaustion — configure it on every server.
- **ELK Stack** = collect logs (Filebeat/Logstash) → index them (Elasticsearch) → visualize and search (Kibana). Ideal for log aggregation and search.
- **Prometheus** uses a pull model — it scrapes a `/metrics` endpoint from services. Stores numeric time-series data.
- **The 4 metric types** in Prometheus: Counter (total counts), Gauge (current values), Histogram (distributions), Summary (pre-calculated quantiles).
- **The Four Golden Signals** (Google SRE): Latency, Traffic, Errors, Saturation — monitor all four for every critical service.
- **Grafana** visualizes data from any source (Prometheus, Elasticsearch, PostgreSQL) in unified dashboards with alerting.
- **Alertmanager** routes alerts to Slack/PagerDuty/email when thresholds are breached — essential for on-call response.
- Monitor at **every layer**: web server, app server, database, and system resources — the bottleneck can be anywhere.

### 9. Caching

- **Caching = store expensive results, skip the work next time.** The core trade-off is freshness vs performance.
- Cache exists at **every layer**: browser, CDN, proxy, app, DB — each with different scope and control.
- **`Cache-Control` headers** tell every cache layer what to do: `max-age`, `public`/`private`, `no-store`, `no-cache`, `immutable`.
- **ETag** enables conditional requests: the browser asks "has this changed?" and gets a cheap 304 if it hasn't.
- **Caching distorts analytics**: requests served by browser or CDN caches never reach your server.

### 10. Caching in Flask

- **Flask-Caching** wraps caching in decorators: `@cache.cached()` for views, `@cache.memoize()` for any function.
- **Cache keys must be unique per variant**: include query parameters, user id and language in the key.
- **Memoization** caches return values keyed by arguments: `functools.lru_cache` in-process, `@cache.memoize()` backed by Redis.
- Use NullCache for tests, SimpleCache for local development, and **RedisCache in production**.
- **Invalidation is the hard part**: short TTLs for low-risk data, `delete_memoized` after writes for data that must be correct.

### 11. Summary

- **Measure → find the bottleneck → fix → measure again.**
- Frontend: smaller bundles, fewer requests, compression, no layout shift.
- Backend: stateless servers that scale out, a database tuned for reads, Redis caching, background jobs.
- Operations: logs, metrics and alerts, so you know before users complain.
