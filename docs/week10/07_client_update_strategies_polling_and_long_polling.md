# Polling and long polling

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Implement fixed-interval polling on the client and server.
    - Explain how long polling holds a request open until data arrives.
    - Compare their latency, server load and complexity.

!!! prereq "Before you start"
    [Client-side updates](06_client_side_updates_and_push_to_client.md).

!!! question "Start with a problem"
    A user clicks "Export" and the work starts in Celery. The export finishes 30 seconds later, but HTTP only lets the browser *ask*; the server can't simply tell the page "done".

    Polling and long polling are the simplest ways for the page to find out.

---

## Two ways to fake push with ordinary HTTP

The browser can only ask, so both techniques here are about **when** it asks and **when** the server answers:

1. **Polling**: ask on a timer, and the server answers straight away.
2. **Long polling**: ask, and the server **waits** to answer until it has news.

Neither needs anything beyond normal HTTP, which is why they work everywhere.

---

## Polling

The page asks every few seconds whether anything has changed:

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    B->>S: GET /api/updates (t = 0 s)
    S-->>B: {"items": []}
    B->>S: GET /api/updates (t = 5 s)
    S-->>B: {"items": []}
    Note over S: new data arrives (t = 7 s)
    B->>S: GET /api/updates (t = 10 s)
    S-->>B: {"items": [ … ]}
```

The client is a timer and a `fetch`; `since` asks only for items newer than the last one seen:

```javascript
let lastSeen = 0;

async function poll() {
  try {
    const res = await fetch(`/api/updates?since=${lastSeen}`);
    const data = await res.json();
    if (data.items.length) {
      showItems(data.items);
      lastSeen = data.items[data.items.length - 1].created_at;
    }
  } catch (err) {
    console.error("Poll failed", err);   // the next tick simply tries again
  }
}

setInterval(poll, 5000);
```

The Flask route just returns whatever exists **right now**, empty or not:

```python
@app.get("/api/updates")
def updates():
    since = request.args.get("since", 0, type=float)
    rows = Update.query.filter(Update.created_at > since).all()
    return jsonify(items=[r.to_dict() for r in rows])
```

**What's good:** it's the simplest option; every request is short and independent, so the server keeps no state; it works through every proxy and firewall; and a failed request fixes itself at the next tick.

**What's not:**

- **Most answers are empty.** If something changes once an hour and you poll every 5 seconds, that's 720 requests for 1 useful answer.
- **Updates are late**, by up to one interval. Polling more often cuts the delay but multiplies the load: every second instead of every 5 means 5 times the requests.
- **Load grows with users, not events.** 50,000 viewers of a live score polling every 5 seconds make 10,000 requests a second, even while nothing happens in the match.

---

## Long polling

The server holds each request open until it has something to say, or until a time limit (say 30 seconds) passes and it answers "nothing yet". Either way, the client immediately asks again, so there's **always one request waiting** at the server:

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    B->>S: GET /api/updates?wait=30 (t = 0 s)
    Note over S: holds the request…
    Note over S: new data arrives (t = 22 s)
    S-->>B: {"items": [ … ]} (t = 22 s)
    B->>S: GET /api/updates?wait=30 (asks again at once)
    Note over S: nothing for 30 s
    S-->>B: {"items": []} (time limit)
    B->>S: GET /api/updates?wait=30
```

With 5-second polling, that update would have arrived at 25 seconds; long polling delivers it at 22, the moment it happened.

The client loops instead of using a timer:

```javascript
async function longPoll() {
  try {
    const res = await fetch(`/api/updates?wait=30&since=${lastSeen}`);
    const data = await res.json();
    if (data.items.length) {
      showItems(data.items);
      lastSeen = data.items[data.items.length - 1].created_at;
    }
  } catch (err) {
    await new Promise(r => setTimeout(r, 1000));   // back off after a network error
  }
  longPoll();                                      // ask again straight away
}

longPoll();
```

A simple Flask version checks repeatedly until the deadline:

```python
import time

@app.get("/api/updates")
def long_poll_updates():
    since = request.args.get("since", 0, type=float)
    deadline = time.time() + 30
    while time.time() < deadline:
        rows = Update.query.filter(Update.created_at > since).all()
        if rows:
            return jsonify(items=[r.to_dict() for r in rows])
        time.sleep(0.5)
    return jsonify(items=[])        # time limit: the client will ask again
```

This checks the database twice a second for every waiting client. A real implementation waits for a **signal** instead, for example a Redis pub/sub message published when new data is saved.

**What's good:** updates arrive almost immediately, there are far fewer empty responses, and it's still plain HTTP that passes through proxies. Before Server-Sent Events and WebSockets were widely supported, this was how web chat worked.

**What's not:**

- **Each waiting client holds a connection, and in Flask a worker.** A synchronous Flask server with 16 worker threads can hold only 16 long polls; client 17 waits. Long polling needs an asynchronous server (gevent workers, or an async framework) that can keep thousands of idle requests open cheaply.
- **The client needs care.** A time-limit reply isn't an error; a network error needs a pause before retrying, or thousands of clients will retry in a tight loop together.
- **Browser connection limits.** Over HTTP/1.1 a browser opens at most about 6 connections per site, and a waiting long poll uses one. HTTP/2 sends everything over one connection and removes the problem.

You can try a long-polling chat in the browser in the [javascript.info long-polling tutorial](https://javascript.info/long-polling).

!!! mistake "Common mistake: polling that never stops"
    An interval started to check an export's status keeps firing after the export is finished, after an error, and after the user leaves the page. Stop polling when you reach a final state (`done` or `failed`), clear the interval in `beforeDestroy`, and don't poll faster than the data can change.

---

## Comparison

| | Polling | Long polling |
|---|---|---|
| Server answers | Immediately, empty or not | When there's news, or at the time limit |
| Delay | Up to one interval | Almost none |
| Empty responses | Most of them | Only at time limits |
| Server holds connections | No | Yes, one per client |
| Server type | Any | Needs an async server at scale |
| Client code | A timer | A loop with error handling |
| Good for | Status checks, rare changes, prototypes | Near-real-time updates with plain HTTP |

| Situation | Choose |
|---|---|
| A job status the user is watching, a dashboard refreshed each minute | Polling |
| Chat or notifications that should feel instant, with plain HTTP | Long polling, or better, [SSE](08_server_sent_events_sse.md) |
| Frequent updates in both directions (games, shared editing) | WebSockets |
| Reaching users whose tab is closed | [Web Push](09_push_notifications_and_modern_push_protocols.md) |

---

## Worked example: polling a background export

The client starts a long job, gets a job id, then asks "is it done yet?" every couple of seconds. This is the pattern the [build-along](../project/build-along.md) uses for its CSV export.

``` { .python title="polling.py" }
from flask import Flask, jsonify

app = Flask(__name__)
jobs = {"7": {"progress": 0}}   # in a real app: Celery's AsyncResult

@app.get("/api/exports/<job_id>")
def export_status(job_id):
    job = jobs[job_id]
    job["progress"] = min(job["progress"] + 40, 100)   # pretend the worker made progress
    state = "SUCCESS" if job["progress"] == 100 else "PROGRESS"
    return jsonify(state=state, progress=job["progress"])

# --- the client: poll until finished ---
client = app.test_client()
while True:
    data = client.get("/api/exports/7").get_json()
    print(data)
    if data["state"] == "SUCCESS":
        break
    # in the browser: setTimeout(poll, 2000)
```

The last lines use Flask's **test client** to call the route without starting a server, so you can save the file and run `python polling.py` to see the same output.

**Output:**

```text
{'progress': 40, 'state': 'PROGRESS'}
{'progress': 80, 'state': 'PROGRESS'}
{'progress': 100, 'state': 'SUCCESS'}
```

!!! tip "What to notice"
    - Each poll is an ordinary, short GET request: easy to cache, retry and debug.
    - The client stops as soon as it sees a final state (`SUCCESS`, or `FAILURE` in a real app). Always handle failure too, or the spinner runs forever.
    - In Vue, start polling in a method, keep the timer id, and clear it in `beforeDestroy()`.

## Summary

!!! takeaways "Remember"
    - **Polling**: ask every N seconds. Simple, but the delay is up to N seconds and most responses are empty.
    - **Long polling**: the server holds the request until there's news (or a timeout), and the client re-asks immediately. Updates arrive almost at once.
    - Long polling ties up a connection per client, so synchronous Flask workers run out quickly.
    - In Vue, start the polling in `mounted` and **stop it in `beforeDestroy`**.

??? abstract "Recap card"
    | Polling | Long polling |
    |---|---|
    | The client asks every N seconds | The client asks; the server waits for news |
    | The server answers at once | The server answers when there's data or at the time limit |
    | Many empty answers | Few empty answers |
    | Delay up to N seconds | Almost no delay |
    | Any server will do | Needs an async server for many users |
    | `setInterval` + `fetch` | A loop that re-asks immediately |

Next: a cleaner way for the server to push, in [Server-Sent Events](08_server_sent_events_sse.md).

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A Vue component polls `/api/task/42` every 2 s. Write the start and stop code.

    ??? success "Show answer"
        ```javascript
        mounted() {
          this.timer = setInterval(this.checkStatus, 2000);
        },
        beforeDestroy() {
          clearInterval(this.timer);
        }
        ```
        Also stop polling once the status is `SUCCESS` or `FAILURE`.

!!! quiz "Question 2"
    1,000 users long-poll a Flask app served by 4 sync workers with 4 threads each. What happens?

    ??? success "Show answer"
        Only 16 requests can be open at once, so the held requests use up every worker and everyone else waits or times out. Long polling needs async servers (for example gevent or ASGI) or a separate push service.
