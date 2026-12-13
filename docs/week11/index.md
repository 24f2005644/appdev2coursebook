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
    C --> E[Cache: HTTP headers, Redis, Flask-Caching]
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [Performance fundamentals](01_performance.md) | ~10 min |
| 2 | [Speed](02_speed.md) | ~14 min |
| 3 | [User experience](03_user_experience.md) | ~9 min |
| 4 | [Tools and measurement](04_tools_and_measurement.md) | ~18 min |
| 5 | [Scaling](05_scaling.md) | ~21 min |
| 6 | [Components of an application](06_components_of_an_app.md) | ~17 min |
| 7 | [Server architecture](07_server_architecture.md) | ~27 min |
| 8 | [Monitoring and measuring](08_monitoring_and_measuring.md) | ~21 min |
| 9 | [Caching](09_caching.md) | ~30 min |
| 10 | [Summary](10_summary.md) | ~12 min |

**Total: about 179 minutes** of reading, plus time to try the examples.

## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. Performance fundamentals

- Performance is what users *perceive*, not just server response time.
- Measure first, then optimise. Guessing usually fixes the wrong thing.
- Core Web Vitals: **LCP** (loading), **INP/TBT** (responsiveness), **CLS** (visual stability).
- Lab tools (Lighthouse) are repeatable. Field data (real users) is the truth.

### 2. Speed

- Under 100 ms feels instant, about 1 s keeps the user's flow, and over 10 s loses their attention.
- **Latency** × **number of round trips** often matters more than bandwidth.
- Fewer and smaller requests: bundle, minify, compress (gzip/brotli), and resize images.
- HTTP/2 multiplexes many requests over one connection, which reduces the cost of many small files.
- Perceived speed can be improved with skeleton screens, optimistic UI and progressive loading.

### 3. User experience

- UI = what it looks like. UX = how it feels to use, and speed is a big part of that.
- Always give feedback: loading states, disabled buttons while submitting, progress for long tasks.
- Avoid layout shift: reserve space for images and ads.
- Combine analytics (numbers) with user testing (why people struggle).

### 4. Tools and measurement

- Lighthouse is in Chrome DevTools: use an Incognito window (no extensions) and mobile throttling for realistic results.
- FCP = first pixel of content. LCP = main content shown (aim for under 2.5 s). TBT = time the main thread is blocked (under 200 ms). CLS = layout jumps (under 0.1).
- Big JavaScript bundles hurt TBT and TTI the most, which is a common problem in SPAs.
- The score is a weighted mix of metrics. Look at each metric and the listed opportunities, not just the number.

### 5. Scaling

- **Vertical**: a bigger machine, simple but limited. **Horizontal**: more machines, which needs stateless servers.
- Serve static files from a CDN, so app servers only handle dynamic requests.
- The bottleneck is usually the **database**. Cache reads and scale reads with replicas.
- Plan for spikes: queues, autoscaling, caching, and degrading gracefully.

### 6. Components of an application

- A request may pass through DNS → CDN → load balancer → reverse proxy → app server → cache or database, and back.
- A reverse proxy (Nginx) handles TLS, compression, static files and caching in front of Flask.
- Mobile networks: higher latency and more variation, so reduce round trips and payload size.
- Data-heavy apps scale the database and caches. Media-heavy apps scale the CDN and storage.

### 7. Server architecture

- Round robin, least connections and IP hash: sticky sessions are a workaround for servers that keep state.
- Reads scale with replicas and caches. Writes need sharding or a different data model, which is much harder.
- SQLite is great for development and small apps, but it allows only one writer at a time, so production apps with many users use PostgreSQL or MySQL.
- Language speed rarely limits a web app. I/O and database design usually do.

### 8. Monitoring and measuring

- **Logs**: what happened (events). **Metrics**: how much and how often (numbers over time). **Traces**: where the time went in one request.
- Log in a structured way (JSON), with levels, and never log passwords or tokens.
- ELK = Elasticsearch (store and search) + Logstash (collect and process) + Kibana (dashboards).
- Prometheus pulls metrics and evaluates alert rules. Grafana visualises them.
- Watch latency (p95/p99, not only the average), error rate, traffic and saturation.

### 9. Caching

- Cache what's expensive to compute and read often. Set a TTL that matches how stale the data may be.
- `Cache-Control: max-age=...` (fresh for N seconds), `no-cache` (revalidate first), `no-store` (never cache), `private` (browser only).
- An ETag plus `If-None-Match` gives a `304 Not Modified` with no body when nothing changed.
- `@cache.cached` caches a whole view per URL. `@cache.memoize` caches a function per set of arguments.
- **Invalidate** when the data changes (`cache.delete_memoized(...)`), or users see stale results.

### 10. Summary

- **Measure → find the bottleneck → fix → measure again.**
- Frontend: smaller bundles, fewer requests, compression, no layout shift.
- Backend: stateless servers that scale out, a database tuned for reads, Redis caching, background jobs.
- Operations: logs, metrics and alerts, so you know before users complain.
