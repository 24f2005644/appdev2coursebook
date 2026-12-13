# Client-side updates and push to client

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Identify scenarios that need server → browser updates.
    - Explain why HTTP's request–response model makes push difficult.
    - Outline the two families of solution: persistent connections and managed push services.

!!! question "Start with a problem"
    A Celery task finishes on the server while the student's browser still shows a spinner. HTTP gives the server no way to start the conversation.

    This page sets out the options for getting updates to the browser.

---

## From server-to-server to server-to-browser

Webhooks work because both ends are **servers**: always on, with public addresses, ready to accept requests. A browser is different:

- It sits behind home routers and firewalls, with **no public address** anyone can connect to.
- It **doesn't accept incoming connections** at all; it only makes them.
- It comes and goes: tabs close, laptops sleep, phones change networks.

So "just send the browser a request" isn't possible. Yet many apps need exactly that:

| Situation | What the server has to tell the browser |
|---|---|
| A background job finishes | "Your report is ready", replacing the spinner |
| Food delivery tracking | "Your order is out for delivery" |
| Chat | A new message from someone else |
| Live scores or prices | The number just changed |
| CI dashboard | The build turned green |
| Shared documents | A teammate's edit |
| Reminders | "Quiz closes in 1 hour", even with the tab closed |

## Why HTTP makes this hard

HTTP was designed for fetching documents, and **the client starts every exchange**. The server can only answer a request; it can never begin one.

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Flask server
    participant W as Celery worker
    B->>S: GET /reports/new
    S-->>B: 202 Accepted (job 42 started)
    Note over B: shows a spinner
    W->>S: job 42 finished
    Note over S: has news, but no request to answer
```

Keeping the TCP connection open (`keep-alive`, standard since HTTP/1.1) doesn't change this: the browser still has to send each request. And `fetch()` in JavaScript avoids reloading the page but is still the browser asking, not the server telling. (HTTP/2 added a "server push" feature, but it could only send files such as CSS along with a page the browser had requested, and browsers have since removed it.)

So pushing to the browser means getting around HTTP's pull model in one of two ways.

## Way 1: keep a connection open

The browser opens a connection and leaves it open, and the server writes to it whenever it has news. That's how **long polling**, **Server-Sent Events** and **WebSockets** work. It only works while the page is open.

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    B->>S: open a connection
    Note over B,S: the connection stays open
    S-->>B: update
    S-->>B: update
    S-->>B: update
    Note over B: tab closed, so the connection ends
```

## Way 2: use a push service

The browser or phone's operating system already keeps **one** connection open to a push service run by Google, Apple or Mozilla. Your server sends a message to that service, and the service delivers it to the device, even when your page or app is **closed**. That's **Web Push** and mobile notifications.

```mermaid
flowchart LR
    S["Your server"] -->|"send message"| P["Push service<br>(Google, Apple, Mozilla)"]
    P -->|"connection the device keeps open"| D["Browser or phone"]
```

## The options this week

| Technique | How it works | Delay | Server cost | Works with the tab closed |
|---|---|---|---|---|
| [Polling](07_client_update_strategies_polling_and_long_polling.md) | Ask again every few seconds | Up to one interval | Many mostly-empty requests | No |
| [Long polling](07_client_update_strategies_polling_and_long_polling.md) | Ask, and the server waits until there's news | Small | One waiting request per client | No |
| [Server-Sent Events](08_server_sent_events_sse.md) | One open HTTP response the server keeps writing to | Small | One open connection per client | No |
| WebSockets | One open two-way connection | Small | One open connection per client | No |
| [Web Push](09_push_notifications_and_modern_push_protocols.md) | Through the platform's push service | Usually seconds | Low | **Yes** |

For the opening problem, a report finishing while the student watches, polling every few seconds or an SSE stream both work well. To reach the student after they've closed the tab, you need Web Push. Each option trades simplicity against delay against how much work the server does.

!!! mistake "Common mistake: reaching for WebSockets for every update"
    WebSockets are two-way and powerful, but they need connection handling, reconnection logic and server support. If updates are rare or flow only from server to browser (a notification count, a job's progress), Server-Sent Events or simple polling is often enough and much simpler to run.

## Summary

!!! takeaways "Remember"
    - Webhooks solve server → server. Browsers can't host a webhook endpoint.
    - HTTP is *pull*: the server can only answer a request the client made.
    - Options: poll, long-poll, Server-Sent Events, WebSockets, and Web Push (even when the tab is closed). The next pages cover each.
    - Every option trades simplicity against delay against server cost.

Next: the two simplest options, in [Polling and long polling](07_client_update_strategies_polling_and_long_polling.md).

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Why can't your Flask server simply send an HTTP request to a user's browser when a report is ready?

    ??? success "Show answer"
        Browsers don't run servers or accept incoming connections, and they sit behind NAT and firewalls with no public address. The browser has to open the connection, or a push service has to deliver the message.

!!! quiz "Question 2"
    A student starts an export, closes the laptop, and opens it an hour later. Which technique could have told them the export was ready while the laptop was closed? Which ones couldn't?

    ??? success "Show answer"
        None could reach a sleeping laptop at that moment, but Web Push is the only one that would deliver the notification later without the page being open: the push service holds it and delivers it when the device comes back online. Polling, long polling, SSE and WebSockets all need the page to be open; when the student reopens it, the page can simply fetch the current status.
