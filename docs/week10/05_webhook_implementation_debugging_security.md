# Webhook implementation, debugging, and security

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Implement a Flask webhook receiver.
    - Debug webhooks with RequestBin, curl/Postman and ngrok.
    - Secure webhooks with shared secrets and HMAC signatures.

!!! prereq "Before you start"
    [Webhooks](03_webhooks_deep_dive.md) and [Flask API basics](../week8/05_vue_flask_integration.md).

!!! question "Start with a problem"
    Your webhook URL is public. Anyone who finds it can POST `payment.succeeded` for an order they never paid for.

    Verifying who sent a webhook (with a shared secret and an HMAC signature) is the fix. Debugging webhooks needs its own tools, too.

---

## Setting up a receiver

Receiving ("consuming") a webhook takes three steps.

**1. Add a route** to your Flask app. Many event types can arrive at the same URL, so read the event type (GitHub puts it in the `X-GitHub-Event` header) and branch on it:

```python
@app.post("/webhooks/github")
def github_webhook():
    event = request.headers.get("X-GitHub-Event", "")
    payload = request.get_json()

    if event == "push":
        handle_push.delay(payload)          # Celery task: slow work happens later
    elif event == "pull_request":
        handle_pull_request.delay(payload)
    elif event == "ping":
        pass                                # GitHub sends this when you first add the hook
    else:
        app.logger.info("Ignoring event %s", event)

    return "", 204                          # always acknowledge quickly
```

The endpoint must be reachable over **HTTPS**, reply with a `2xx` within the sender's time limit, and cope with the same event arriving twice.

**2. Register the URL with the provider.** Usually this is a settings page:

- **GitHub:** repository → Settings → Webhooks → Add webhook. Enter the payload URL, choose `application/json`, set a **secret**, and pick the events.
- **GitLab:** project → Settings → Webhooks. Enter the URL, a **secret token**, and tick the triggers, such as push events.

Some providers take the URL with each API call instead. With Twilio you pass it when sending a message:

```python
twilio_client.messages.create(
    to="+919876543210",
    from_=TWILIO_NUMBER,
    body="Your assignment is due tomorrow",
    status_callback="https://myapp.com/twilio/sms-status",
)
```

**3. Handle the events** and reply, as in the route above.

---

## Debugging

Webhooks are awkward to debug because **you don't send the request**: someone else's server does, whenever the event happens. Three tools help.

### See what the provider sends

Sites such as **Webhook.site** or **RequestBin** give you a temporary public URL and show every request that arrives there. Register that URL with the provider, trigger an event (push a commit), and you can read the exact headers and body before writing any code:

```http
POST /3f1c9a… HTTP/1.1
Content-Type: application/json
X-Gitlab-Event: Push Hook
X-Gitlab-Token: my_shared_secret_token

{"object_kind": "push", "ref": "refs/heads/main", "commits": [{"message": "Fix login bug"}]}
```

### Send it yourself

With a real payload in hand, replay it at your own server with **curl** or **Postman** whenever you like, instead of pushing commits to trigger it. This is also how you test bad input: a missing header, a wrong token, invalid JSON.

```bash
curl -X POST http://localhost:5000/webhooks/gitlab \
  -H "Content-Type: application/json" \
  -H "X-Gitlab-Event: Push Hook" \
  -H "X-Gitlab-Token: my_shared_secret_token" \
  -d '{"object_kind": "push", "ref": "refs/heads/main", "commits": []}'
```

### Let the provider reach your laptop

A provider on the internet can't reach `localhost:5000`. **ngrok** creates a tunnel: it gives you a public HTTPS address and forwards everything sent there to your machine.

```mermaid
flowchart LR
    GH["GitHub"] -->|"POST https://abc123.ngrok-free.app/webhooks/github"| NG["ngrok servers"]
    NG -->|"tunnel"| L["flask run on localhost:5000"]
```

```bash
ngrok config add-authtoken YOUR_AUTH_TOKEN   # once
flask run                                    # terminal 1: your app on port 5000
ngrok http 5000                              # terminal 2: prints the public URL
```

Register the `https://…ngrok-free.app` URL with the provider, and real events now reach your laptop, where you can use breakpoints and logs as usual. ngrok's inspector at `http://127.0.0.1:4040` lists every request and can **replay** one with a click. The free URL changes each time you restart ngrok, so update the provider's settings when it does.

---

## Securing webhooks

Your webhook URL is public, so anyone can send it a request. Without a check, an attacker can send fake events (a payment that never happened), resend old real ones, or flood the endpoint.

### Why not just allow the provider's IP addresses?

You could accept requests only from the provider's published IP ranges, but those ranges change, are often shared cloud addresses, and may be hidden behind proxies. Keeping the list right is a chore, and a stale list either blocks real events or lets others in. Use it, at most, as an extra layer.

### Option 1: a shared secret token

When you register the webhook you choose a long random secret, and the provider sends it back in a header with every request. GitLab uses `X-Gitlab-Token`:

```python
@app.post("/webhooks/gitlab")
def gitlab_webhook():
    token = request.headers.get("X-Gitlab-Token", "")
    if not hmac.compare_digest(token, GITLAB_SECRET):
        return "Unauthorized", 401
    ...
```

It's simple, but the secret itself travels with every request, so anyone who sees one request (in a log, through a misconfigured proxy) can forge others. Always use HTTPS.

### Option 2: an HMAC signature

The stronger approach: the provider uses the shared secret to compute a **signature** of the request body,

```text
signature = HMAC-SHA256(key = secret, message = raw request body)
```

and sends it in a header; GitHub uses `X-Hub-Signature-256: sha256=<hex>`. Your server computes the same thing with its copy of the secret and compares. The secret never travels, and changing even one byte of the body changes the signature, so a captured request can't be edited and resent as something else.

### Worked example: verifying GitHub's signature

``` { .python title="signed_webhook.py" }
import hashlib
import hmac
import os

from flask import Flask, request

app = Flask(__name__)
SECRET = os.environ.get("GITHUB_WEBHOOK_SECRET", "dev-secret").encode()

def signature_ok(raw_body, header):
    expected = "sha256=" + hmac.new(SECRET, raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header)

@app.post("/webhooks/github")
def github_webhook():
    if not signature_ok(request.get_data(), request.headers.get("X-Hub-Signature-256", "")):
        return "Invalid signature", 401
    event = request.headers.get("X-GitHub-Event")
    if event == "push":
        print("push to", request.get_json()["ref"])
    return "", 204

if __name__ == "__main__":
    client = app.test_client()
    body = b'{"ref": "refs/heads/main"}'
    good = "sha256=" + hmac.new(SECRET, body, hashlib.sha256).hexdigest()
    for label, sig in [("signed", good), ("forged", "sha256=" + "0" * 64)]:
        r = client.post("/webhooks/github", data=body,
                        content_type="application/json",
                        headers={"X-GitHub-Event": "push", "X-Hub-Signature-256": sig})
        print(label, "->", r.status_code)
```

```text
push to refs/heads/main
signed -> 204
forged -> 401
```

!!! tip "What to notice"
    - The secret comes from an **environment variable**, not the source code, so it never ends up in Git.
    - The signature is computed over `request.get_data()`, the **exact bytes received**. Check it before trusting anything in the body.
    - `hmac.compare_digest` takes the same time whether the first character or the last one differs, so an attacker can't guess the signature by timing your replies.

!!! mistake "Common mistake: signing re-serialised JSON"
    Computing the HMAC over `json.dumps(request.get_json())` fails even with the right secret, because re-serialising changes spacing and key order, and therefore the bytes. Always sign the raw body.

A signature proves who sent a request, but an attacker could still **resend** a genuine one later. Providers that include a timestamp in the signed data (Stripe and Slack do) let you reject requests older than a few minutes; and storing processed event IDs, as on the [Webhooks](03_webhooks_deep_dive.md) page, makes a resent event harmless.

| Method | Effort | Protection |
|---|---|---|
| No check | None | None: never do this |
| IP allow-list | Medium, ongoing | Fragile; an extra layer at most |
| Secret token in a header | Easy | Good over HTTPS, but the secret travels with each request |
| HMAC signature | A few lines | Best: the secret never travels and the body can't be altered |

## Summary

!!! takeaways "Remember"
    - Use **ngrok** to expose `localhost:5000` to the internet while developing.
    - Anyone can POST to your URL, so **verify the sender**.
    - HMAC: the provider signs the raw body with a shared secret. You recompute the signature and compare with `hmac.compare_digest`.
    - Verify against the **raw** request bytes, not re-serialised JSON, and reject old timestamps to stop replays.
    - IP allow-lists are fragile, because providers change IP ranges.

??? abstract "Recap card"
    | Stage | Checklist |
    |---|---|
    | Build | A `POST` route over HTTPS; reply `2xx` fast; slow work in Celery; ignore duplicate events |
    | Register | The URL and a secret in the provider's settings (or per API call, as with Twilio) |
    | Debug | Webhook.site to see payloads; curl or Postman to replay them; ngrok to reach localhost |
    | Secure | Verify the HMAC signature (or token) on every request; secret in an environment variable; reject stale timestamps |

Next: from server-to-server to server-to-browser, in [Client-side updates and push to client](06_client_side_updates_and_push_to_client.md).

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Why compare signatures with `hmac.compare_digest(a, b)` instead of `a == b`?

    ??? success "Show answer"
        `==` stops at the first differing character, so response timing leaks how much of the signature was right (a timing attack). `compare_digest` takes the same time whatever the input.

!!! quiz "Question 2"
    Your signature check fails although the secret is correct. You compute the HMAC over `json.dumps(request.json)`. What's wrong?

    ??? success "Show answer"
        Re-serialising changes the bytes (key order, spacing), so the HMAC differs. Compute it over `request.get_data()`, the exact raw body that was received.

!!! quiz "Question 3"
    How can a payment provider reach `localhost:5000` while you develop?

    ??? success "Show answer"
        It can't directly. Run `ngrok http 5000` and register the public HTTPS URL that ngrok gives you as the webhook endpoint.
