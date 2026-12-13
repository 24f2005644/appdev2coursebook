# Lightweight API calls and messaging patterns

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Describe a lightweight messaging API call (a small HTTP POST that notifies another system).
    - Explain why notifications are better than polling between organisations.
    - Identify the parts of such a call: URL, method, headers, payload, response.

!!! prereq "Before you start"
    [Inter-service messaging recap](01_inter_service_messaging_and_message_queues_recap.md).

!!! question "Start with a problem"
    Your app must send an SMS when a deadline is near, and find out whether it was delivered. You don't run a phone network.

    You call another company's API, and it calls yours back when something happens.

---

## Messaging between companies

A message queue such as RabbitMQ or Redis works well **inside** your own system, where every service can reach the same broker. It doesn't help when the other side is a different company:

- GitHub should tell you when someone pushes a commit.
- An SMS provider such as Twilio should tell you when a message is delivered.
- A payment provider such as Stripe should tell you when a payment succeeds.

There's no shared broker here; the only thing both sides have is the public internet and **HTTP**. So one side exposes a small HTTP endpoint, and the other side calls it when something happens. That call is a **lightweight API call**.

## Pull versus push

Normally your app **pulls** data: it sends a request and gets data back. A messaging call turns this round: the other service **pushes** a notification to you, and you only reply "got it".

```mermaid
sequenceDiagram
    participant A as Your app
    participant B as Other service
    Note over A,B: Pull: you ask for data
    A->>B: GET /users/123
    B-->>A: 200 {"id": 123, "name": "…"}
    Note over A,B: Push: they tell you something happened
    B->>A: POST /your-endpoint {"event": "…"}
    A-->>B: 200 OK
```

Such a call is:

- **A `POST`**, because it delivers data and makes the receiver do something. `GET` should never change anything, and it may be cached or retried freely.
- **Small**: just enough to say what happened and to which object, such as an ID and a status. If the receiver needs more, it can call the sender's normal API.
- **Answered quickly** with a `2xx` status. Anything else tells the sender to try again later.
- **Machine to machine**: no person clicks anything.

## Why not just poll?

Suppose you start an SMS campaign of 50,000 messages and want to know when it finishes. You could **poll**, asking every 5 seconds:

```mermaid
sequenceDiagram
    participant App as Your app
    participant T as SMS provider
    App->>T: POST /campaigns (start)
    loop every 5 seconds
        App->>T: GET /campaigns/abc123
        T-->>App: {"status": "in_progress"}
    end
    App->>T: GET /campaigns/abc123
    T-->>App: {"status": "completed"}
```

Most of those requests get "nothing new", which wastes your quota and the provider's servers, and you still find out up to 5 seconds late. Multiply that by thousands of customers and the provider has a real load problem.

Instead, you give the provider a **callback URL** when you start, and it calls you once when the work is done:

```mermaid
sequenceDiagram
    participant App as Your app
    participant T as SMS provider
    App->>T: POST /campaigns {…, "statusCallback": "https://myapp.com/sms-status"}
    Note right of T: sends 50,000 messages
    T->>App: POST /sms-status {"campaign": "abc123", "status": "completed"}
    App-->>T: 204 No Content
```

One request, sent the moment it's needed. The key detail is that **you register your own URL** with the other service. That's the idea behind webhooks, covered on the [next page](03_webhooks_deep_dive.md).

## Worked example: SMS delivery updates in Flask

Back to the opening problem. When your app sends a reminder SMS through Twilio, it passes a `StatusCallback` URL. As the message moves from `queued` to `sent` to `delivered` (or `failed`), Twilio sends a form-encoded `POST` to that URL. The receiver in Flask:

```python
from flask import Flask, request

app = Flask(__name__)
deliveries = {}          # message id -> latest status (use your database)

@app.post("/twilio/sms-status")
def sms_status():
    message_id = request.form["MessageSid"]
    status = request.form["MessageStatus"]   # queued, sent, delivered, failed…
    deliveries[message_id] = status
    return "", 204                           # acknowledge quickly

if __name__ == "__main__":
    client = app.test_client()
    for status in ["sent", "delivered"]:
        r = client.post("/twilio/sms-status",
                        data={"MessageSid": "SM123", "MessageStatus": status})
        print(r.status_code, deliveries)
```

```text
204 {'SM123': 'sent'}
204 {'SM123': 'delivered'}
```

!!! tip "What to notice"
    - The handler only records the status and returns. Slow work, such as emailing the student that the reminder failed, belongs in a background task ([Celery](../week9/05_celery.md)).
    - Anyone on the internet can call this URL. Real receivers check a **signature** to prove the call came from Twilio. See [webhook security](05_webhook_implementation_debugging_security.md).
    - Twilio can't reach `localhost`. During development, use a tunnel such as ngrok to give your laptop a public URL.

## What the request looks like

```http
POST /webhooks/github HTTP/1.1
Host: myapp.com
Content-Type: application/json
X-GitHub-Event: push
X-Hub-Signature-256: sha256=5d61605c3feea9799210ddcb71307d4b…

{
  "ref": "refs/heads/main",
  "pusher": { "name": "vinay" },
  "commits": [ … ]
}
```

| Part | What it carries |
|---|---|
| URL | A public HTTPS endpoint on the receiver, registered with the sender |
| Method | `POST` |
| Headers | The content type, often the event type, and a signature for security |
| Body | The event, as JSON or form data |
| Response | `200` or `204` means "received". Errors or timeouts make the sender retry |

Another common case: a GitHub repository can be set to `POST` to a chat app's **incoming webhook** URL on every push, so the team sees "3 new commits on main" in their chat room without anyone writing a server.

## Compared with a message queue

| | Lightweight API call (webhook) | Message queue |
|---|---|---|
| Infrastructure | Plain HTTP; nothing shared | A broker both sides can reach (RabbitMQ, Redis, Kafka) |
| Who can use it | Anyone who can send or receive HTTP | Services inside one organisation |
| Delivery | The sender retries on failure, so you may get the **same event twice** | The broker stores messages until they're processed |
| Order | Not guaranteed | Can be kept in order |
| Payload | Small events | Can be larger |
| Best for | Notifications between companies | Work inside your own system |

!!! mistake "Common mistake: assuming each event arrives once"
    Because senders retry when they don't get a quick `2xx`, the same event can arrive twice. Make the handler safe to repeat: store the event ID and skip ones you've already processed. Here, setting the status again is harmless, which is why the example needs no extra check.

## Summary

!!! takeaways "Remember"
    - Notify with a small `POST` carrying an event payload. The receiver replies quickly with 2xx.
    - `POST`, because the call delivers data and triggers an action, which `GET` must not do.
    - Polling another company's API every few seconds wastes resources on both sides and still adds delay.
    - This pattern is the basis of webhooks.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Why is `POST` used for event notifications instead of `GET`?

    ??? success "Show answer"
        `GET` should be safe (no side effects) and may be cached, prefetched or logged with its query string. A notification *delivers data* and triggers processing, which is `POST`'s job, with the data in the body.

!!! quiz "Question 2"
    Your app checks a payment provider every 10 s for 1,000 pending payments. What's wrong with this, and what's the alternative?

    ??? success "Show answer"
        That's 100 requests per second, mostly getting "no change". It wastes quota and still delays updates by up to 10 s. Register a webhook so the provider calls you once when each payment changes.

!!! quiz "Question 3"
    Your SMS status handler sends the student an email and then returns `204`. Sending email sometimes takes 20 seconds. What goes wrong?

    ??? success "Show answer"
        The provider gives up waiting (times out) and retries, so the handler runs again and the student may get duplicate emails. Record the status, return straight away, and send the email from a background task.
