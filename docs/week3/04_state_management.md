# State management

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain what *stateless* HTTP means and why HTTP was designed that way.
    - Compare client-maintained state (cookies, tokens, localStorage, URL) with server-maintained state (sessions).
    - Describe the hybrid approach most modern apps use.

!!! question "Start with a problem"
    HTTP forgets everything between requests, yet shopping sites keep you logged in and remember your cart for days.

    This page shows where state can be stored, on the client and on the server, and what each choice costs.

---

## HTTP is stateless

Every HTTP request stands alone. The server handles `GET /dashboard`, replies, and forgets; when `GET /cart` arrives a second later, nothing in HTTP itself tells the server it's the same person.

```mermaid
sequenceDiagram
    participant C as Browser
    participant S as Server
    C->>S: GET /dashboard
    Note over S: who is this?
    S-->>C: response
    C->>S: GET /cart
    Note over S: who is this? (no memory of the last request)
    S-->>C: response
```

This was a deliberate design choice:

- **Scaling:** any server in a group can answer any request; no user is tied to "their" server.
- **Simplicity:** servers keep no per-client memory.
- **Reliability:** a failed request can simply be retried.

But users expect to stay logged in, keep their cart and have their preferences remembered. Every one of those needs state carried from one request to the next.

## Ways to carry state

| Mechanism | How it works | Sent to the server automatically? | Typical use |
|---|---|---|---|
| **Cookie** | A small value the browser stores per site | Yes, with every request to that site | A session ID or a signed session |
| **Token (JWT)** | A signed string the client keeps | No, the client adds it to an `Authorization` header | API authentication (Week 8) |
| **Server session** | Data stored on the server, found by an ID kept in a cookie | The ID is, via the cookie | Classic logins, carts |
| **`localStorage`** | Key-value storage in the browser | No | Preferences, drafts (Week 6) |
| **URL** | State in the path or query string: `?page=3&sort=price` | Yes, as part of the request | Filters, pages, anything worth bookmarking |

These are the tools. The bigger question is the strategy: who owns the state, the client or the server?

## Two strategies

=== "Client-maintained"

    ```mermaid
    flowchart LR
        C["Client holds:<br/>cart, preferences,<br/>UI state, session"] -- "Give me product 42" --> S[("Server<br/>DB / API")]
        S -- data --> C
        C -- "Give me the user profile" --> S
    ```

    The browser holds the session's state and decides what to fetch and when. The server is an API that answers questions about data but doesn't run the user's journey. This is how a single-page app works: a Vue app with Vuex, talking to a Flask REST API.

=== "Server-maintained"

    ```mermaid
    sequenceDiagram
        participant C as Client (a thin view)
        participant S as Server (holds session, cart, flow)
        C->>S: "The user clicked Add"
        Note over S: decides what's allowed and what comes next
        S-->>C: "Here's the new page"
        Note over C: just renders what it receives
    ```

    The server holds the session, decides what's allowed next, and sends back the next page. The browser just displays it. This is how a classic multi-page app works, such as your MAD1 Flask + Jinja2 project, and how banks enforce each step of a transaction.

| | Client-maintained | Server-maintained |
|---|---|---|
| **State lives in** | Browser memory, `localStorage`, a token | The server's session store and database |
| **Who controls the flow** | The client | The server |
| **Speed** | Fast: many changes need no round trip | Slower: every action is a request |
| **Trust** | The user can edit anything the client holds | The server's copy is authoritative |
| **Offline** | Possible | No |
| **Complexity** | Heavier frontend, thin backend | Simple frontend, heavier backend |
| **Server load** | Lower: the server just answers data requests | Higher: the server keeps state for every active user |

### A Flask session in practice

Flask's built-in `session` keeps a dictionary per user across requests:

```python
from flask import Flask, session, jsonify

app = Flask(__name__)
app.secret_key = "dev-only-change-me"     # load from an environment variable in real apps

@app.post("/api/cart/<int:product_id>")
def add_to_cart(product_id):
    cart = session.get("cart", [])
    cart.append(product_id)
    session["cart"] = cart                # Flask sends an updated cookie
    return jsonify(cart=cart)
```

Two requests from the same browser return `[42]`, then `[42, 7]`.

!!! mistake "Common mistake: thinking Flask's `session` is stored on the server"
    By default, Flask puts the whole session *in the cookie*, signed with `secret_key`. The user can read it (it's only base64-encoded) but can't change it without breaking the signature. So it's client-maintained state: never put secrets in it, and keep it small, since cookies are limited to about 4 KB. For true server-side sessions, use the Flask-Session extension with Redis or a database.

## What real apps do: a hybrid

Most apps mix the two. The server stays the authority for anything that matters (payments, permissions, stock levels), while the client holds a copy for speed (the cart display, UI state, cached lists).

This answers the opening problem. The shopping site keeps a login cookie or token in your browser, which carries your identity across requests. Your cart is stored against your account in the database, so it outlasts the browser tab. The page itself keeps a local copy so that clicks feel instant.

```mermaid
sequenceDiagram
    participant U as User
    participant C as Vue app
    participant S as Flask API
    U->>C: clicks "Add to cart"
    C->>C: shows the item in the cart at once (optimistic update)
    C->>S: POST /api/cart/42
    alt accepted
        S-->>C: 200 and the updated cart
        C->>C: replaces its copy with the server's
    else out of stock
        S-->>C: 409 Conflict
        C->>C: removes the item and shows a message
    end
```

## Summary

!!! takeaways "Remember"
    - Each HTTP request is independent, and the server remembers nothing between requests by itself.
    - Statelessness makes servers simple and easy to scale: any server can answer any request.
    - Client-held state (JWT, URL parameters) scales well but can be tampered with unless it is signed. Server sessions are easy to revoke but must be stored and shared between servers.
    - Typical setup: the server keeps the truth in a database, the client keeps a token and some cached data.

??? abstract "Recap card"
    | Idea | Key point |
    |---|---|
    | **Stateless HTTP** | Requests are independent; continuity must be added |
    | **Carriers** | Cookies, tokens, server sessions, `localStorage`, the URL |
    | **Client-maintained** | Fast and interactive; the user can edit it |
    | **Server-maintained** | Authoritative; every action costs a round trip |
    | **Hybrid** | Server for truth, client for speed, with optimistic updates reconciled against the server |
    | **Flask `session`** | A signed cookie by default; use Flask-Session for server-side storage |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Your Flask app runs on 3 servers behind a load balancer and stores sessions in each server's memory. What bug will users see?

    ??? success "Show answer"
        Users are randomly "logged out" when the load balancer sends a request to a server that doesn't hold their session. Fix it by storing sessions in a shared store (Redis or the database) or by using signed tokens.

!!! quiz "Question 2"
    Give one advantage of keeping state in the URL (for example `?page=3&sort=price`).

    ??? success "Show answer"
        It survives a refresh and can be bookmarked and shared, and the server stays stateless.

!!! quiz "Question 3"
    A developer stores `session["is_admin"] = True` after login and also `session["discount"] = 50` from a form field. Which of these is unsafe, and why?

    ??? success "Show answer"
        The discount. Both values sit in the signed cookie, so the user can't edit either one directly. But the discount came from a form the user filled in, so the user chose it. Calculate discounts on the server from trusted data, and keep the session for identity and other values the server itself decided.
