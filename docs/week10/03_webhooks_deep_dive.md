# Webhooks

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Define a webhook and the "reverse API" mental model.
    - Describe the execution model: receive, respond quickly, process later.
    - Read a webhook payload and return the right status code.
    - Explain why webhooks need no new infrastructure.

!!! prereq "Before you start"
    [Lightweight API calls](02_lightweight_api_calls_and_messaging_patterns.md).

!!! question "Start with a problem"
    Your app needs to know when a payment succeeds. You could ask the payment provider "is it paid yet?" every 10 seconds, for every order, forever. Nearly all of those requests return "not yet".

    A webhook reverses the direction: the provider calls *your* URL the moment something happens.

---

## What a webhook is

A **webhook** is an **HTTP callback**: you give another service a URL, and it sends an HTTP request to that URL whenever a particular event happens. The term was coined by Jeff Lindsay in 2007. You'll also see it called a *web callback*, an *HTTP push API* or a **reverse API**.

"Reverse", because the usual roles swap. With a normal API **you** are the client and pull data when you want it. With a webhook the other service is the client, and **your app is the server** that receives the data:

=== "Normal API (you pull)"

    ```mermaid
    sequenceDiagram
        participant App as Your app
        participant GH as GitHub
        App->>GH: GET /repos/me/project/commits
        GH-->>App: [{"sha": "abc", "message": "fix bug"}, …]
    ```

=== "Webhook (they push)"

    ```mermaid
    sequenceDiagram
        participant GH as GitHub
        participant App as Your app
        GH->>App: POST /webhooks/github {"ref": "refs/heads/main", "commits": […]}
        App-->>GH: 200 OK
    ```

## How a webhook delivery works

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant GH as GitHub
    participant App as Your Flask app
    participant W as Celery worker
    App->>GH: 1. Register https://myapp.com/webhooks/github for "push" (once, in settings)
    Dev->>GH: 2. git push
    GH->>App: 3. POST /webhooks/github (event headers + JSON body)
    App->>W: 4. Queue the slow work
    App-->>GH: 5. 200 OK, within a few seconds
    W->>W: 6. Run tests, post to chat, update the database
```

### Respond first, process later

The sender waits only a short time for your reply; GitHub, for example, gives up after 10 seconds. If you're slower, it records the delivery as failed and may **send it again**, so slow work causes duplicates. So the handler should check the request, queue the real work, and return straight away:

```python
@app.post("/webhooks/github")
def github_push():
    payload = request.get_json()
    process_push.delay(payload)    # a Celery task does the slow part
    return "", 204
```

If your server is down and the sender stops retrying, the event is simply lost: unlike a message broker, no one stores it for you. Most providers let you see and redeliver failed deliveries in their dashboard, and their normal API lets you catch up on anything you missed.

## The payload

There is no standard format: GitHub, Stripe and Twilio each define their own. What they have in common:

- It's in the request **body**, usually as JSON (`application/json`), sometimes as form data (`application/x-www-form-urlencoded`, as Twilio uses).
- It describes **what happened**, with IDs, rather than sending everything. If you need more, such as a full diff, call the provider's normal API with those IDs.

A shortened GitHub `push` payload:

```json
{
  "ref": "refs/heads/main",
  "repository": { "id": 123456, "full_name": "vinay/my-project" },
  "pusher": { "name": "vinay" },
  "commits": [
    { "id": "e5f6a7b8", "message": "Fix login bug", "timestamp": "2026-09-04T12:00:00Z" }
  ]
}
```

## What to reply

The sender only looks at the **status code**; the body of your reply is ignored, so leave it empty or send `{"status": "ok"}`.

| Your reply | What the sender does |
|---|---|
| `200`, `201` or `204` | Treats it as delivered |
| `4xx` (400, 401, 403…) | Treats it as rejected; many providers don't retry, some do |
| `5xx` (500, 503…) | Retries later, waiting longer each time |
| No reply in time | Treats it as failed and retries |

!!! mistake "Common mistake: returning an error for events you don't handle"
    Providers send many event types to the same URL. If your handler returns `400` or `500` for ones it doesn't recognise, some providers retry them for days and may disable your webhook after repeated failures. Reply `200` to anything correctly signed, and simply ignore the event types you don't need.

## No new infrastructure

A webhook receiver is just another route in the Flask app you already run. It uses ordinary HTTPS on port 443, which firewalls allow, and there's no broker to install. Setting up an integration is as simple as pasting a URL into the provider's settings page. The catch is that the URL must be reachable from the internet; see the [next pages](05_webhook_implementation_debugging_security.md) for testing locally and keeping strangers out.

---

## Worked example: a webhook receiver that survives retries

Providers resend a webhook if your reply is slow or fails, so the same event can arrive twice. This receiver acknowledges quickly and ignores duplicates by remembering the delivery id.

``` { .python title="webhook_receiver.py" }
from flask import Flask, request, jsonify

app = Flask(__name__)
processed = set()          # remember delivery ids we have already handled

@app.post("/webhooks/payments")
def payment_webhook():
    event = request.get_json()
    delivery_id = request.headers.get("X-Delivery-Id")

    if delivery_id in processed:                 # providers retry, so expect duplicates
        return jsonify(status="duplicate ignored"), 200
    processed.add(delivery_id)

    if event["type"] == "payment.succeeded":
        print(f"Mark order {event['order_id']} as paid")
    return jsonify(status="ok"), 200             # reply fast; do slow work in Celery

# --- simulate the provider calling us twice with the same delivery ---
client = app.test_client()
body = {"type": "payment.succeeded", "order_id": 42}
for attempt in (1, 2):
    r = client.post("/webhooks/payments", json=body, headers={"X-Delivery-Id": "evt_001"})
    print(f"attempt {attempt}:", r.status_code, r.get_json())
```

The last lines use Flask's **test client** to call the route without starting a server, so you can save the file and run `python webhook_receiver.py` to see the same output.

**Output:**

```text
Mark order 42 as paid
attempt 1: 200 {'status': 'ok'}
attempt 2: 200 {'status': 'duplicate ignored'}
```

!!! tip "What to notice"
    - Both attempts get **200**, so the provider stops retrying, but the order is marked paid only once. This is called being **idempotent**.
    - In production, store processed ids in the database (a unique column), not in a Python set that is lost on restart.
    - Reply within a few seconds; hand slow work (emails, PDFs) to Celery.
    - Real providers also sign each request: verify the HMAC signature first ([Webhook security](05_webhook_implementation_debugging_security.md)).

## Summary

!!! takeaways "Remember"
    - Webhook = you register a URL, and the provider POSTs an event to it when something happens.
    - **Respond first, process later**: return `200` within a few seconds, and hand the slow work to a Celery task.
    - Non-2xx responses or timeouts usually trigger **retries**, so handle duplicate events idempotently, for example by event id.
    - It's just an HTTP endpoint on your existing Flask app.

??? abstract "Recap card"
    | | |
    |---|---|
    | What | An HTTP callback: a service POSTs to your URL when an event happens |
    | Also called | Web callback, HTTP push API, reverse API |
    | Transport | Ordinary HTTPS, usually `POST` |
    | Payload | A small JSON or form-encoded event in the body |
    | Your reply | A 2xx status, fast; the body is ignored |
    | Golden rule | Reply immediately; do slow work in a background task |
    | Infrastructure | None new: a route in your existing app |

Next: how webhooks compare with polling, WebSockets and pub/sub, in [Webhooks and alternative architectures](04_webhooks_vs_alternative_architectures.md).

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Your webhook handler takes 40 s to process a GitHub push, and GitHub keeps re-sending the event. Why, and how do you fix it?

    ??? success "Show answer"
        GitHub times out after about 10 s and treats the delivery as failed, so it retries. Enqueue the work (`process_push.delay(payload)`) and return `200` immediately.

!!! quiz "Question 2"
    Webhooks may arrive twice or out of order. What should your handler do?

    ??? success "Show answer"
        Store each event's unique id and skip ids already processed. Don't assume ordering: check timestamps or the current state before applying a change.
