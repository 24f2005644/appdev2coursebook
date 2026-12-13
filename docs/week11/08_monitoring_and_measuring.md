# Monitoring and measuring

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain why monitoring matters, and the three types of observability data: logs, metrics, traces.
    - Read and analyse server logs with command-line tools.
    - Describe the ELK stack and Prometheus + Grafana.
    - Choose which metrics to watch and when to alert.

!!! question "Start with a problem"
    A student reports "it was broken yesterday around 3 p.m.". You have no logs and no metrics, so there is nothing to look at.

    Monitoring lets you see problems, often before users report them.

---

## Why monitor

In production, things break in ways you didn't foresee. **Monitoring** means collecting data about your running system all the time, so that you can:

- **notice** problems before (many) users do,
- **find the cause** afterwards, from what was recorded,
- **see limits coming**, such as a disk filling up or the database getting slower each week,
- **catch regressions**, such as a deployment that made a page twice as slow, and
- **prove** you met a promised level of service, such as 99.9% uptime.

The data comes in three kinds, often called the three pillars of **observability**:

| | What it is | Example | Common tools |
|---|---|---|---|
| **Logs** | A timestamped record of each event | "User 4521 submitted quiz 3 at 15:01:02" | ELK, Loki |
| **Metrics** | Numbers measured over time | 420 requests/s, 95th-percentile latency 340 ms, CPU 73% | Prometheus, Grafana |
| **Traces** | One request's journey through every service, with timings | 200 ms in the database, 10 ms in Flask, 5 ms serialising | Jaeger, Tempo, OpenTelemetry |

Logs answer "what exactly happened?", metrics answer "how much, how fast, how often?", and traces answer "where did the time go in this request?".

---

## Logs

### Kinds of log

- **Access logs** record every HTTP request. Nginx's default format:

    ```text
    203.0.113.42 - - [03/Sep/2026:10:32:04 +0530] "GET /api/courses HTTP/2.0" 200 1842 "-" "Mozilla/5.0 (iPhone)"
    10.0.0.5     - - [03/Sep/2026:10:32:06 +0530] "GET /admin/users HTTP/1.1" 403 128 "-" "curl/8.5"
    ```

    The fields are the client address, the time, the request line, the status code, the response size, the page it came from, and the browser. From these you get traffic over time, error rates, the busiest URLs and the devices people use.

- **Error logs** record problems in the server itself, such as Nginx failing to reach Flask:

    ```text
    2026/09/03 10:35:22 [error] connect() to 127.0.0.1:5000 failed (111: Connection refused)
    ```

- **Application logs** are what your own code writes, and are the most useful, because only your code knows what a request meant:

    ```python
    import logging

    logger = logging.getLogger(__name__)

    def submit_quiz(user_id, quiz_id):
        logger.info("Quiz submitted", extra={"user_id": user_id, "quiz_id": quiz_id})
        try:
            grade(quiz_id, user_id)
        except GradingError:
            logger.exception("Grading failed", extra={"user_id": user_id, "quiz_id": quiz_id})
            raise
    ```

- **Slow-query logs** record database queries that take longer than a limit; in PostgreSQL, set `log_min_duration_statement = 1000` (milliseconds). They're the quickest way to find a missing index.

### Log levels

| Level | For |
|---|---|
| `DEBUG` | Detailed information for developers; normally off in production |
| `INFO` | Normal events: a login, a submission |
| `WARNING` | Something odd but handled: a retry, a deprecated call |
| `ERROR` | Something failed and needs attention |
| `CRITICAL` | The app can't work: database down, disk full |

### Good habits

- **Write structured logs.** A JSON line such as `{"event": "quiz_submitted", "user_id": 4521, "quiz_id": 3}` can be filtered by field; a sentence can only be searched as text. Libraries such as `python-json-logger` format Python's logging as JSON.
- **Collect logs in one place.** With several servers, logging into each to read files doesn't work. Ship every server's logs to one store you can search.
- **Rotate logs.** Logs grow forever and can fill the disk and crash the server. `logrotate` (on Linux) archives, compresses and deletes old logs on a schedule.
- **Never log passwords, tokens or full card numbers.** Log files are read by more people, and kept longer, than your database.

### Reading logs from the command line

Before you have any monitoring tools, standard Unix commands answer most questions:

```bash
# how many responses of each status code?
awk '{print $9}' access.log | sort | uniq -c | sort -rn

# the 10 most requested URLs
awk '{print $7}' access.log | sort | uniq -c | sort -rn | head -10

# every 5xx error between 15:00 and 15:59 on 2 September
grep '02/Sep/2026:15:' access.log | awk '$9 >= 500'

# watch new requests arrive, live
tail -f access.log
```

### Worked example: what happened at 3 p.m.?

Back to the opening problem. With access logs kept, a short script counts server errors per minute and per URL around the time reported:

``` { .python title="errors_by_minute.py" }
import re
from collections import Counter

LINE = re.compile(r'\[(?P<time>[^\]]+)\] "(?P<method>\S+) (?P<path>\S+)[^"]*" (?P<status>\d{3})')

log = """\
203.0.113.42 - - [02/Sep/2026:14:58:10 +0530] "GET /api/courses HTTP/1.1" 200 1842 "-" "Mozilla/5.0"
203.0.113.51 - - [02/Sep/2026:15:01:02 +0530] "POST /api/submit HTTP/1.1" 500 120 "-" "Mozilla/5.0"
198.51.100.7 - - [02/Sep/2026:15:01:40 +0530] "POST /api/submit HTTP/1.1" 500 120 "-" "Mozilla/5.0"
198.51.100.9 - - [02/Sep/2026:15:02:05 +0530] "GET /api/courses HTTP/1.1" 200 1842 "-" "Mozilla/5.0"
203.0.113.60 - - [02/Sep/2026:15:02:31 +0530] "POST /api/submit HTTP/1.1" 500 120 "-" "Mozilla/5.0"
"""

errors = Counter()
for line in log.splitlines():                # in real use: open("access.log")
    m = LINE.search(line)
    if m and m["status"].startswith("5"):
        minute = m["time"][:17]              # 02/Sep/2026:15:01
        errors[(minute, m["path"])] += 1

for (minute, path), count in sorted(errors.items()):
    print(minute, path, count)
```

```text
02/Sep/2026:15:01 /api/submit 2
02/Sep/2026:15:02 /api/submit 1
```

Now you know *which* endpoint failed and *when*, and you can open the application log for those minutes to see the exception. Without logs, there was nothing to look at.

---

## Monitoring tools

Reading files works for one server and for looking back. For many servers, and for knowing **right now** that something is wrong, there are two standard toolsets, often used together:

| | Handles | Made of |
|---|---|---|
| **ELK** (the Elastic Stack) | Logs: collect, search, chart | Elasticsearch, Logstash or Beats, Kibana |
| **Prometheus + Grafana** | Metrics: collect, graph, alert | Prometheus, Alertmanager, Grafana |

### The ELK stack

```mermaid
flowchart LR
    S1["App servers"] --> FB["Filebeat<br><small>on each server: ships log lines</small>"]
    S2["Nginx, database"] --> FB
    FB --> LS["Logstash<br><small>parses and enriches</small>"]
    LS --> ES[("Elasticsearch<br><small>stores and indexes</small>")]
    ES --> K["Kibana<br><small>search, charts, dashboards</small>"]
```

- **Filebeat** is a small agent on every server that reads log files and sends new lines on.
- **Logstash** turns each raw line into fields, for example splitting an access-log line into IP address, path and status, and adds extras such as the country an IP address is in. (Filebeat can send straight to Elasticsearch when no such processing is needed.)
- **Elasticsearch** stores each log entry as a JSON document and **indexes every field**, like the index at the back of a book, so searching millions of entries takes well under a second.
- **Kibana** is the web interface: search logs (*Discover*), build charts such as the error rate over time, and combine them into dashboards.

Searching in Kibana's query language looks like:

```text
status >= 500 and url.path : "/api/submit"
level : "ERROR" and user_id : 4521
```

??? example "Deep dive: a Logstash pipeline"
    ```ruby
    input {
      file { path => "/var/log/nginx/access.log" }
    }

    filter {
      grok  { match => { "message" => "%{COMBINEDAPACHELOG}" } }   # split into fields
      date  { match => ["timestamp", "dd/MMM/yyyy:HH:mm:ss Z"] }   # use the log's own time
      geoip { source => "clientip" }                                 # add country and city
    }

    output {
      elasticsearch {
        hosts => ["elasticsearch:9200"]
        index => "nginx-logs-%{+YYYY.MM.dd}"                         # one index per day
      }
    }
    ```

    Filebeat is light (a small Go program on every server); Logstash is heavier (a Java service) and usually runs once, centrally. **Loki**, from Grafana Labs, is a lighter alternative to Elasticsearch for logs that indexes only labels, not every word.

### Prometheus and Grafana

**Prometheus** is a database for metrics. Unlike most tools, it **pulls**: each service exposes a page, usually `/metrics`, listing its current numbers, and Prometheus fetches ("scrapes") it every 15 seconds or so:

```text
http_requests_total{method="GET", endpoint="/api/courses", status="200"} 42301
http_requests_total{method="POST", endpoint="/api/submit", status="500"} 12
process_resident_memory_bytes 52428800
```

Pulling means Prometheus keeps the list of what should exist, and if a server stops answering, that's itself a signal. For Flask, the `prometheus-flask-exporter` package adds a `/metrics` page with request counts and timings.

Each metric is one of four kinds:

| Type | Behaviour | Example |
|---|---|---|
| **Counter** | Only goes up (resets on restart) | Total requests, total errors |
| **Gauge** | Goes up and down | Memory in use, queue length |
| **Histogram** | Counts values into ranges ("buckets") | Request durations: how many under 0.1 s, 0.5 s, 1 s… |
| **Summary** | Percentiles worked out by the app itself | 95th-percentile duration |

Prometheus's query language, **PromQL**, turns these into useful numbers:

```promql
# requests per second, averaged over the last 5 minutes
rate(http_requests_total[5m])

# fraction of requests that are server errors
sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))

# 95th-percentile response time, from a histogram
histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))
```

**Alertmanager** sends notifications (email, Slack, PagerDuty, a webhook) when a rule stays true for a while:

```yaml
groups:
  - name: web
    rules:
      - alert: HighErrorRate
        expr: sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m])) > 0.01
        for: 5m                   # only if it lasts 5 minutes, not for one blip
        labels:
          severity: critical
```

**Grafana** draws the dashboards. It stores no data itself; it queries Prometheus, Elasticsearch, Loki, PostgreSQL and many others, so one dashboard can show metrics and logs side by side.

```mermaid
flowchart LR
    APP["Flask app"] -- "exposes /metrics" --> P
    APP -- "writes logs" --> FB
    subgraph metrics["Metrics"]
        P["Prometheus<br/><small>scrape and store</small>"] --> AM["Alertmanager"]
        P --> G["Grafana<br/><small>dashboards</small>"]
    end
    subgraph logs["Logs"]
        FB["Filebeat"] --> LS["Logstash"] --> ES[("Elasticsearch")] --> K["Kibana<br/><small>log search</small>"]
    end
    ES -.-> G
    AM --> AL(["Slack · PagerDuty · email · webhook"])
```

Hosted services such as Grafana Cloud, Datadog, New Relic and Sentry (for errors) do the same jobs without running these servers yourself, which suits a small project.

---

## What to watch

Google's Site Reliability Engineering book suggests four **golden signals** for every service:

| Signal | Question | Measure |
|---|---|---|
| **Latency** | How long do requests take? | 50th, 95th and 99th percentile response times, separately for successes and errors |
| **Traffic** | How much demand is there? | Requests per second |
| **Errors** | How many requests fail? | The share of 5xx responses, plus exceptions |
| **Saturation** | How full is the system? | CPU, memory, disk, database connections in use, queue lengths |

Then add a few for each component: for the **database**, query times, connections in use and replica lag; for **Redis**, memory and cache hit rate; for **Celery**, queue length and task failures; for each **machine**, CPU, memory, disk space and network.

!!! mistake "Common mistake: watching the average response time"
    An average of 200 ms can hide 1 request in 100 taking 10 seconds, and those slow ones are often your most active users, on the heaviest pages. Watch **percentiles** (p95, p99) instead. Likewise, alert on what users feel (error rate, latency), and only after the problem lasts a few minutes; alerts that fire for every blip soon get ignored.

## Summary

!!! takeaways "Remember"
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

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Why is the 99th percentile latency (p99) more useful than the average?

    ??? success "Show answer"
        Averages hide the slow tail. If 1% of requests take 10 s, the average can still look fine, yet many users see the slow ones, and heavy users see them often.

!!! quiz "Question 2"
    Write a shell pipeline that counts HTTP 500 responses in a standard access log `access.log`.

    ??? success "Show answer"
        `grep '" 500 ' access.log | wc -l`. The status code follows the quoted request line in the common log format.

!!! quiz "Question 3"
    Prometheus shows `http_requests_total` as 1,204,553. Is that a problem? What would you look at instead?

    ??? success "Show answer"
        On its own it says nothing: it's a counter, the total since the app started. What matters is how fast it grows, `rate(http_requests_total[5m])` (requests per second), and the error share, the rate of 5xx responses divided by the rate of all responses.
