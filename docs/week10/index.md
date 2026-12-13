# Week 10: Messaging and Client Updates

This week extends messaging concepts to distributed services and browsers, covering webhooks, polling, Server-Sent Events, and push notifications.

!!! info "Why this week matters"
    Once work happens in the background, other systems and users need to hear about it. This week covers notifying servers (webhooks) and browsers (polling, SSE, push).

- **Builds on:** [Week 9: Asynchronous Tasks](../week9/index.md)
- **Leads to:** [Week 11: Performance and Scaling](../week11/index.md)

## How the topics fit together

```mermaid
flowchart TD
    A[Messaging recap] --> B[Lightweight API calls]
    B --> C[Webhooks: design, debugging, HMAC security]
    A --> D[Pushing updates to the browser]
    D --> E[Polling and long polling]
    E --> F[Server-Sent Events]
    F --> G[Web Push notifications]
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [Inter-service messaging and message queues](01_inter_service_messaging_and_message_queues_recap.md) | ~5 min |
| 2 | [Lightweight API calls and messaging patterns](02_lightweight_api_calls_and_messaging_patterns.md) | ~8 min |
| 3 | [Webhooks](03_webhooks_deep_dive.md) | ~10 min |
| 4 | [Webhooks and alternative architectures](04_webhooks_vs_alternative_architectures.md) | ~10 min |
| 5 | [Webhook implementation, debugging, and security](05_webhook_implementation_debugging_security.md) | ~12 min |
| 6 | [Client-side updates and push to client](06_client_side_updates_and_push_to_client.md) | ~7 min |
| 7 | [Polling and long polling](07_client_update_strategies_polling_and_long_polling.md) | ~13 min |
| 8 | [Server-Sent Events](08_server_sent_events_sse.md) | ~15 min |
| 9 | [Push notifications and modern push protocols](09_push_notifications_and_modern_push_protocols.md) | ~14 min |

**Total: about 94 minutes** of core reading, plus time to try the examples.


## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. Inter-service messaging and message queues

- Inside one system, a broker (RabbitMQ, Redis) is ideal: it's trusted, low-latency and on a private network.
- Across companies you can't share a broker. Firewalls, trust, protocols and ownership all get in the way.
- So messaging over the internet falls back to plain HTTP, which leads to lightweight API calls and webhooks.

### 2. Lightweight API calls and messaging patterns

- Notify with a small `POST` carrying an event payload. The receiver replies quickly with 2xx.
- `POST`, because the call delivers data and triggers an action, which `GET` must not do.
- Polling another company's API every few seconds wastes resources on both sides and still adds delay.
- This pattern is the basis of webhooks.

### 3. Webhooks

- Webhook = you register a URL, and the provider POSTs an event to it when something happens.
- **Respond first, process later**: return `200` within a few seconds, and hand the slow work to a Celery task.
- Non-2xx responses or timeouts usually trigger **retries**, so handle duplicate events idempotently, for example by event id.
- It's just an HTTP endpoint on your existing Flask app.

### 4. Webhooks and alternative architectures

- **Webhook**: server → server, event-driven, one-off HTTP POSTs.
- **WebSocket**: a persistent two-way connection, usually browser ↔ server, for real-time interaction.
- **Pub/sub**: broker-based fan-out *inside* your system.
- **Polling**: simple, but wasteful and delayed. Fine when changes are rare and delays are acceptable.
- REST and webhooks work together: the webhook says "something changed", and you call REST to fetch the details.

### 5. Webhook implementation, debugging, and security

- Use **ngrok** to expose `localhost:5000` to the internet while developing.
- Anyone can POST to your URL, so **verify the sender**.
- HMAC: the provider signs the raw body with a shared secret. You recompute the signature and compare with `hmac.compare_digest`.
- Verify against the **raw** request bytes, not re-serialised JSON, and reject old timestamps to stop replays.
- IP allow-lists are fragile, because providers change IP ranges.

### 6. Client-side updates and push to client

- Webhooks solve server → server. Browsers can't host a webhook endpoint.
- HTTP is *pull*: the server can only answer a request the client made.
- Options: poll, long-poll, Server-Sent Events, WebSockets, and Web Push (even when the tab is closed). The next pages cover each.
- Every option trades simplicity against delay against server cost.

### 7. Polling and long polling

- **Polling**: ask every N seconds. Simple, but the delay is up to N seconds and most responses are empty.
- **Long polling**: the server holds the request until there's news (or a timeout), and the client re-asks immediately. Updates arrive almost at once.
- Long polling ties up a connection per client, so synchronous Flask workers run out quickly.
- In Vue, start the polling in `mounted` and **stop it in `beforeDestroy`**.

### 8. Server-Sent Events

- SSE = server → client only, over plain HTTP, with **automatic reconnection** built into `EventSource`.
- Wire format: lines like `data: ...` and `event: ...`, with a blank line ending each message.
- Flask: return a generator with `mimetype='text/event-stream'`. Each open stream holds a worker.
- Need client → server too? Use normal `fetch` POSTs alongside SSE, or switch to WebSockets for heavy two-way traffic.
- Close the `EventSource` in `beforeDestroy`.

### 9. Push notifications and modern push protocols

- When the tab is closed, no connection is open, so a **push service** run by the browser vendor delivers the message.
- Flow: ask permission → `pushManager.subscribe()` → send the subscription to your server → server sends with VAPID keys → the service worker shows the notification.
- Push payloads are encrypted, and only the user's browser can read them.
- Ask for permission at a meaningful moment, not on page load.
