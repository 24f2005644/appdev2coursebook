# Server-Sent Events

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain SSE: one long-lived HTTP response streaming events.
    - Read and write the `text/event-stream` format.
    - Use `EventSource` in the browser and stream from Flask.
    - Choose between SSE, long polling and WebSockets.

!!! prereq "Before you start"
    [Polling and long polling](07_client_update_strategies_polling_and_long_polling.md).

!!! question "Start with a problem"
    Polling every 2 seconds during a 60-second export makes 30 requests, almost all answering "not yet", and each progress update arrives up to 2 seconds late.

    Server-Sent Events keep one connection open so the server can send updates as they happen.

---

## One response that never ends

Long polling works, but every event ends the response, so the client must open a new request each time, and each implementation invents its own conventions for timeouts and retries.

**Server-Sent Events (SSE)** make this a standard feature of the web platform. The browser sends one ordinary `GET`; the server replies with the content type `text/event-stream` and **never finishes the response**. Whenever it has news, it writes another event into that same response. The browser's built-in `EventSource` object opens the connection, parses the events, and **reconnects automatically** if the connection drops.

| | |
|---|---|
| Direction | Server to browser only |
| Transport | Plain HTTP or HTTPS, no special protocol |
| Content type | `text/event-stream` |
| Connections | One long-lived response per open page |
| Browser API | `EventSource`, in every modern browser |
| Reconnecting | Automatic, resuming from the last event ID |
| Standard | Part of the HTML Living Standard |

## The format

The stream is plain text. Each event is a few `field: value` lines, and a **blank line** ends it:

```text
id: 1
event: message
data: {"user": "Asha", "text": "Hello!"}

id: 2
event: score
data: {"team": "India", "runs": 150}

: keep-alive

data: an event with no name
```

| Field | Meaning |
|---|---|
| `data:` | The content; several `data:` lines are joined with newlines |
| `event:` | A name, so the page can listen for that kind of event; without one it's a `message` |
| `id:` | An ID; after a reconnect the browser sends the last one in a `Last-Event-ID` header |
| `retry:` | How many milliseconds the browser should wait before reconnecting |
| `: …` | A comment, ignored by the browser; sent now and then to keep proxies from closing an idle connection |

## How a stream runs

```mermaid
sequenceDiagram
    participant B as Browser (EventSource)
    participant S as Flask server
    B->>S: GET /api/events (Accept: text/event-stream)
    S-->>B: 200, Content-Type: text/event-stream (response stays open)
    S-->>B: id: 1, data: {"runs": 150}
    S-->>B: id: 2, data: {"runs": 154}
    S-->>B: : keep-alive
    Note over B,S: the network drops
    B->>S: GET /api/events (Last-Event-ID: 2)
    S-->>B: id: 3, data: {"runs": 160}
```

Because the browser reports the last ID it saw, the server can resend anything missed while the connection was down, if it keeps recent events.

## In the browser

```javascript
const source = new EventSource("/api/events");

source.onmessage = (e) => {              // events without an event: name
  console.log(JSON.parse(e.data));
};

source.addEventListener("score", (e) => {  // events named "score"
  const s = JSON.parse(e.data);
  document.querySelector("#score").textContent = `${s.team}: ${s.runs}`;
});

source.onerror = () => {
  // the browser is already reconnecting; nothing to do unless you want to show it
};

// when finished: source.close();
```

In a Vue 2 component, open the stream when the component appears and close it when it goes, or the connection stays open after the user leaves the page:

```javascript
export default {
  data: () => ({ percent: 0 }),
  mounted() {
    this.source = new EventSource(`/api/exports/${this.jobId}/events`);
    this.source.addEventListener("progress", (e) => {
      this.percent = JSON.parse(e.data).percent;
    });
    this.source.addEventListener("done", () => this.source.close());
  },
  beforeDestroy() {
    this.source.close();
  },
};
```

## In Flask

A Flask route streams by returning a **generator**: each `yield` is sent to the browser as it's produced. A longer-running version waits for real events, for example from Redis pub/sub, and sends a comment now and then to keep the connection alive:

```python
import json
from flask import Response, stream_with_context

@app.get("/api/events")
def events():
    def stream():
        pubsub = redis_client.pubsub()
        pubsub.subscribe("scores")
        while True:
            message = pubsub.get_message(timeout=15)
            if message and message["type"] == "message":
                yield f"event: score\ndata: {message['data'].decode()}\n\n"
            else:
                yield ": keep-alive\n\n"
    return Response(stream_with_context(stream()),
                    mimetype="text/event-stream",
                    headers={"Cache-Control": "no-cache",
                             "X-Accel-Buffering": "no"})   # tell Nginx not to buffer
```

Any part of your app, such as a Celery task, can then `redis_client.publish("scores", json.dumps(...))`, and every open page receives it. The [Flask-SSE](https://flask-sse.readthedocs.io/) extension packages this pattern.

!!! mistake "Common mistake: expecting `EventSource` to send your token"
    `EventSource` can't add headers, so an `Authorization: Bearer …` token from `localStorage` is never sent and your protected stream returns `401`. Cookies are sent (with `withCredentials: true` for another origin), so use cookie-based login for the stream, or a short-lived token made for that one stream. Avoid putting a long-lived token in the URL, where it ends up in server logs.

---

## SSE, long polling or WebSockets?

| | Long polling | SSE | WebSockets |
|---|---|---|---|
| Direction | Server to browser | Server to browser | Both ways |
| Transport | Plain HTTP | Plain HTTP | A separate protocol (`ws://`, `wss://`) after an HTTP upgrade |
| Connection | A new request after every event | One long-lived response | One long-lived connection |
| Browser API | A `fetch` loop you write | `EventSource` | `WebSocket` |
| Reconnects | Your code | Automatically | Your code |
| Resume after a drop | Your code | `Last-Event-ID` | Your code |
| Proxies and firewalls | Fine | Fine, if they don't buffer | Occasionally blocked |
| Data | Anything | Text only (binary must be encoded, such as Base64) | Text or binary |
| Best for | Old systems, simple cases | Live feeds, progress, notifications | Chat, games, shared editing |

SSE beats long polling for one-way updates: one connection, a standard format, and reconnecting built in. When the **browser also sends a lot**, such as chat messages or game moves, WebSockets fit better, although the page can always send occasional data with ordinary `fetch` `POST`s alongside an SSE stream.

**Where you'll see SSE:** progress bars for long jobs, live scores and prices, notification badges, and the word-by-word "typing" of AI chat apps, whose streaming APIs (OpenAI's and Anthropic's, for example) use SSE.

**Limits to know:**

- Each open page holds a connection, and in Flask a worker, for as long as it's open. Serving many users needs an async server (such as gunicorn with gevent workers) or a dedicated service.
- Some proxies buffer responses and deliver the events in clumps; that's why the example sends `X-Accel-Buffering: no` for Nginx.
- Over HTTP/1.1, a browser allows about 6 connections per site, and each open stream uses one; with several tabs open, the page can stall. HTTP/2 removes this limit.

??? info "Deep dive: SSE with Web Workers and Service Workers"
    A **Web Worker** runs JavaScript on a separate thread while the page is open. If a stream delivers many events a second (market data, say), a worker can open the `EventSource`, do the heavy parsing, and `postMessage` only the results to the page, so scrolling and typing stay smooth.

    A **Service Worker** is a background script that the browser can run even when no page is open. It isn't used for SSE, which needs an open page; it's what receives **Web Push** messages after the tab is closed, covered on the [next page](09_push_notifications_and_modern_push_protocols.md).

---

## Worked example: what an SSE stream looks like on the wire

An SSE endpoint is a Flask route that returns a **generator** with the `text/event-stream` type. Reading the raw response shows exactly what the browser's `EventSource` receives.

``` { .python title="sse.py" }
import json
from flask import Flask, Response

app = Flask(__name__)

@app.get("/api/stream")
def stream():
    def events():
        for pct in (25, 50, 100):
            yield f"event: progress\ndata: {json.dumps({'percent': pct})}\n\n"
        yield "event: done\ndata: {}\n\n"
    return Response(events(), mimetype="text/event-stream")

client = app.test_client()
r = client.get("/api/stream")
print(r.headers["Content-Type"])
print(r.get_data(as_text=True))
```

The last lines use Flask's **test client** to call the route without starting a server, so you can save the file and run `python sse.py` to see the same output.

**Output:**

```text
text/event-stream; charset=utf-8
event: progress
data: {"percent": 25}

event: progress
data: {"percent": 50}

event: progress
data: {"percent": 100}

event: done
data: {}
```

!!! tip "What to notice"
    - Each event is plain text: optional `event:` name, a `data:` line, then a **blank line** that ends the event.
    - In the browser, `source.addEventListener("progress", e => JSON.parse(e.data))` handles the named events.
    - With a real server, each `yield` is sent as soon as it happens. Run behind a server that supports streaming (gunicorn with gevent, for example); the Flask dev server is fine for learning.

## Summary

!!! takeaways "Remember"
    - SSE = server → client only, over plain HTTP, with **automatic reconnection** built into `EventSource`.
    - Wire format: lines like `data: ...` and `event: ...`, with a blank line ending each message.
    - Flask: return a generator with `mimetype='text/event-stream'`. Each open stream holds a worker.
    - Need client → server too? Use normal `fetch` POSTs alongside SSE, or switch to WebSockets for heavy two-way traffic.
    - Close the `EventSource` in `beforeDestroy`.

??? abstract "Recap card"
    | | |
    |---|---|
    | What | One HTTP response that the server keeps writing events to |
    | Format | `text/event-stream`: `event:`, `data:`, `id:` lines, a blank line after each event |
    | Browser | `EventSource`: reconnects by itself and sends `Last-Event-ID` |
    | Flask | Return a generator with `mimetype="text/event-stream"` |
    | Direction | Server to browser only; send with `fetch` if needed |
    | Better than long polling | One connection, a standard format, automatic reconnecting |
    | Watch out for | One worker per open stream, proxy buffering, no custom headers |

Next: reaching users after they close the tab, in [Push notifications and modern push protocols](09_push_notifications_and_modern_push_protocols.md).

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Write the browser code to listen to `/api/stream` and log each message.

    ??? success "Show answer"
        ```javascript
        const es = new EventSource('/api/stream');
        es.onmessage = (e) => console.log(e.data);
        // later: es.close();
        ```

!!! quiz "Question 2"
    A live cricket score page only needs updates from the server. SSE or WebSocket?

    ??? success "Show answer"
        **SSE**. It's one-way and simpler, works over normal HTTP and proxies, and reconnects automatically.

!!! quiz "Question 3"
    Your SSE stream works in development but returns `401` in production, where the API uses JWTs in an `Authorization` header. Why?

    ??? success "Show answer"
        `EventSource` can't set request headers, so the token is never sent. Authenticate the stream with a cookie (sent automatically), or issue a short-lived token just for that stream.

!!! quiz "Question 4"
    What does an SSE message carrying the JSON `{"score": 42}` look like on the wire?

    ??? success "Show answer"
        ```text
        data: {"score": 42}

        ```
        The blank line ends the message.
