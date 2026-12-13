# Webhooks and alternative architectures

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Compare webhooks with WebSockets, pub/sub, polling and plain REST calls.
    - Choose the right mechanism for a given scenario.

!!! prereq "Before you start"
    [Webhooks](03_webhooks_deep_dive.md).

!!! question "Start with a problem"
    Webhooks, polling, WebSockets and message queues can all tell system B that something happened in system A. Pick the wrong one and you either flood a server with requests or miss events.

    This page compares them, so you can choose.

---

## Four alternatives

Webhooks are one way to tell another system that something happened. The alternatives:

- **WebSockets**: a connection that stays open, so both sides can send messages at any time.
- **Pub/sub**: a broker that copies each message to everyone who subscribed.
- **Polling**: the receiver asks again and again whether anything has changed.
- **Plain REST calls**: the receiver asks once, when it needs the data.

The questions that decide between them: *who* is talking (two companies' servers, or a browser and your server), *how often* things change, and *whether a message may be lost*.

---

## Webhooks and WebSockets

A **WebSocket** starts as an HTTP request that asks to "upgrade" the connection. After the server agrees (status `101 Switching Protocols`), the same connection stays open, and either side can send a message at any moment. The URLs start with `ws://`, or `wss://` when encrypted.

=== "Webhook: one request per event"

    ```mermaid
    sequenceDiagram
        participant GH as GitHub
        participant App as Your app
        GH->>App: POST /webhook (event 1)
        App-->>GH: 200 OK
        Note over GH,App: connection closed
        GH->>App: POST /webhook (event 2, later)
        App-->>GH: 200 OK
    ```

=== "WebSocket: one long-lived connection"

    ```mermaid
    sequenceDiagram
        participant B as Browser
        participant S as Server
        B->>S: GET /chat (Upgrade: websocket)
        S-->>B: 101 Switching Protocols
        Note over B,S: the connection stays open
        B->>S: "Hello!"
        S-->>B: "Hi back!"
        S-->>B: "New message from Asha"
    ```

| | Webhook | WebSocket |
|---|---|---|
| Direction | One way: sender to receiver | Both ways, at any time |
| Connection | A new HTTP request per event | One connection kept open |
| Usually between | Two servers | A browser and a server |
| Needs | A public URL on the receiver | A server that can hold many open connections |
| Good for | "This payment succeeded" | Chat, live dashboards, multiplayer games, shared editing |

So GitHub telling your CI server about a push, or Stripe telling your shop about a payment, is a webhook. Students chatting in your app is a WebSocket job. WebSockets are covered with the other browser-update techniques in [Client-side updates](06_client_side_updates_and_push_to_client.md).

---

## Webhooks and pub/sub

In **publish/subscribe**, a **publisher** sends each message to a named **topic** on a broker without knowing who's listening. The broker delivers it to every **subscriber** of that topic, keeps it until they confirm, and can often replay old messages. Examples are Kafka, Google Cloud Pub/Sub, AWS SNS with SQS, and RabbitMQ topic exchanges.

=== "Webhook: the sender calls each URL"

    ```mermaid
    flowchart LR
        GH["GitHub"] -->|"POST"| A1["App 1"]
        GH -->|"POST"| A2["App 2"]
        GH -->|"POST"| A3["App 3"]
    ```

=== "Pub/sub: the broker fans out"

    ```mermaid
    flowchart LR
        P["Order service"] -->|"publish order.paid"| T[("Broker topic")]
        T --> S1["Email service"]
        T --> S2["Invoice service"]
        T --> S3["Analytics"]
    ```

| | Webhook | Pub/sub |
|---|---|---|
| Broker | None | A shared broker |
| Fan-out | The sender calls every registered URL itself | The broker delivers to every subscriber |
| If the receiver is down | The sender retries for a while, then gives up | The broker keeps the message |
| Replay old messages | No | Often yes |
| Order | Not guaranteed | Can be kept (for example, within a Kafka partition) |
| Good for | Events between companies | High-volume events inside your own system |

The rule of thumb: **webhooks between organisations, pub/sub inside one.** A payment provider can't publish to your Kafka cluster, but your own services can.

---

## Webhooks and polling

**Polling** means asking on a timer: "anything new?". **Long polling** is a smarter variant where the server holds the request open until there's news; it's covered in [Polling and long polling](07_client_update_strategies_polling_and_long_polling.md).

Polling's cost grows with the number of clients, not with the number of events. If 10,000 clients each check a status every 5 seconds, that's 2,000 requests a second, nearly all answered "nothing new". With a webhook, the server sends one request per real event, perhaps ten a second, and each arrives the moment it happens instead of up to 5 seconds late.

| | Webhook (push) | Polling (pull) |
|---|---|---|
| Delay | Immediate | Up to one polling interval |
| Requests | One per event | One per client per interval, mostly empty |
| Receiver needs | A public HTTPS endpoint that stays up | Nothing special: a timer and a request |
| If the receiver is down | Events may be lost once retries run out | It simply catches up on the next check |

Polling is still the right choice when:

- the other service doesn't offer webhooks,
- your code can't be reached from the internet (a laptop script, or a server behind a firewall),
- you only need to check now and then, and a delay is fine.

Many systems use **both**: webhooks for speed, plus an occasional poll to catch anything a missed webhook would have told you.

---

## Webhooks and REST calls work together

A REST call is you asking for data when you want it. A webhook is the provider telling you that something changed. They complement each other: the webhook says **that** something happened, and a REST call fetches **the details**.

```mermaid
sequenceDiagram
    participant S as Stripe
    participant App as Your app
    S->>App: POST /webhooks/stripe {"type": "payment_intent.succeeded", "id": "pi_abc123"}
    App-->>S: 200 OK
    App->>S: GET /v1/payment_intents/pi_abc123
    S-->>App: {"amount": 5000, "currency": "inr", "status": "succeeded", …}
```

Fetching the current state, rather than trusting the event, also protects you when events arrive late or out of order.

---

## Choosing

| | Webhook | WebSocket | Pub/sub | Polling | REST call |
|---|---|---|---|---|---|
| Updates arrive | Immediately | Immediately | Immediately | After a delay | When you ask |
| Both directions | No | Yes | No | No | No |
| Typical parties | Server to server | Browser and server | Services in one system | Anyone | Anyone |
| Connection | Short | Long-lived | To the broker | Short | Short |
| Needs a broker | No | No | Yes | No | No |
| If the receiver is down | Retries, then lost | Messages missed | Kept by the broker | Caught up later | Not applicable |
| Receiver needs a public URL | Yes | No | No | No | No |
| Effort | Low | Medium | High | Lowest | Low |

!!! mistake "Common mistake: using webhooks to update the browser"
    A webhook goes to a **server**, never straight to a user's browser, because a browser has no public URL. To show "Payment received" on screen, the webhook updates your server, and your server tells the browser using SSE, WebSockets or polling. The rest of this week covers those.

## Summary

!!! takeaways "Remember"
    - **Webhook**: server → server, event-driven, one-off HTTP POSTs.
    - **WebSocket**: a persistent two-way connection, usually browser ↔ server, for real-time interaction.
    - **Pub/sub**: broker-based fan-out *inside* your system.
    - **Polling**: simple, but wasteful and delayed. Fine when changes are rare and delays are acceptable.
    - REST and webhooks work together: the webhook says "something changed", and you call REST to fetch the details.

Next: setting up, testing and securing a webhook, in [Webhook implementation, debugging, and security](05_webhook_implementation_debugging_security.md).

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Pick the mechanism: (a) a chat app between browser users (b) Razorpay telling your server a payment succeeded (c) your order service notifying 4 internal services

    ??? success "Show answer"
        (a) WebSocket, (b) webhook, (c) pub/sub through your broker.

!!! quiz "Question 2"
    A webhook payload contains only `{ "event": "order.updated", "id": 991 }`. What do you do next?

    ??? success "Show answer"
        Call the provider's REST API (`GET /orders/991`) to get the current, authoritative data. This also protects you if events arrive out of order.

!!! quiz "Question 3"
    A script on your laptop needs to know when a long export job on a SaaS service finishes. The service offers both webhooks and a status endpoint. Which do you use?

    ??? success "Show answer"
        Polling the status endpoint (every 30 seconds or so). A laptop has no public URL for the webhook to reach, and one job checked occasionally costs very little.
