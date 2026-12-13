# Frontend security

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Identify frontend risks: third-party scripts, malicious extensions, client-side tampering.
    - Set secure cookie flags: `Secure`, `HttpOnly`, `SameSite`.
    - Explain and prevent XSS and CSRF.
    - Explain the same-origin policy, CORS and Content Security Policy.

!!! prereq "Before you start"
    [Privacy versus security](01_fundamentals_privacy_vs_security.md) and [Persistent storage](../week6/01_persistent_storage.md).

!!! question "Start with a problem"
    A course forum displays comments with `v-html` so students can use bold text. One student posts a comment containing a `<script>` tag that sends `document.cookie` to their own server. Every student who opens the page runs it.

    Frontend security is about what attackers can do through the browser, and the defences the browser gives you.

---

## What can go wrong in the browser

The more a page does, the more can go wrong. A static page with no forms has little to attack. A login form accepts input that can be tampered with. A single-page app like your Vue project is the riskiest: it runs a lot of JavaScript, keeps session state in the browser and often loads third-party scripts.

Three sources of risk to keep in mind:

- **Code you include from elsewhere.** Every `<script src="https://...">` runs with the same power as your own code. A compromised analytics or chat script can read the page and everything typed into it. CDNs and font services can also see which of your pages each user visits.
- **The user's own browser.** Extensions can read every page and form a user visits, and some are malicious. You can't control them, which is one more reason never to trust data from the client.
- **Other sites.** Pages on other origins can try to run your site inside a hidden frame (clickjacking), or make the user's browser send requests to your site (CSRF, below).

!!! tip "Two quick defences"
    - Load third-party scripts with a [Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity) hash, so the browser refuses a file that has been changed: `<script src="..." integrity="sha384-..." crossorigin="anonymous">`. Or host the file yourself.
    - Stop other sites framing your pages with the header `Content-Security-Policy: frame-ancestors 'none'`.

---

## Cookies

A cookie is a small value the browser stores and sends back to the same site with every request. That is how a session survives across stateless HTTP requests.

- A **session cookie** has no expiry and is deleted when the browser closes.
- A **persistent cookie** lives until its `Expires` or `Max-Age`. "Remember me" logins use one, often for 30 days or more, which makes it a valuable thing to steal.

### The three flags every login cookie needs

| Flag | Effect | Protects against |
|---|---|---|
| `HttpOnly` | JavaScript can't read the cookie (`document.cookie` won't show it) | XSS stealing the session |
| `Secure` | Sent only over HTTPS | Someone on the same Wi-Fi reading it |
| `SameSite=Lax` or `Strict` | Not sent on requests started by other sites (`Lax` still allows normal links to your site) | CSRF |

`SameSite=None` sends the cookie on cross-site requests too. It must be combined with `Secure` and is only for real cross-site uses, such as an embedded widget.

### First-party and third-party cookies

A **first-party** cookie is set by the site you are on, for logins and preferences. A **third-party** cookie is set by another domain whose script or image is embedded in the page, usually an ad or analytics network, so it can follow you from site to site.

This is why cookie banners exist: GDPR requires consent for non-essential cookies such as tracking and analytics, but not for cookies strictly needed to run the site, such as the login session.

??? info "Deep dive: the end of third-party cookies, and tracking without them"
    Safari has blocked third-party cookies by default since 2017 (Intelligent Tracking Prevention), and Firefox since 2019. Google announced that Chrome would phase them out, delayed it several times, and in 2025 dropped the plan, so Chrome still allows them by default.

    Trackers also work without cookies: **device fingerprinting** combines the browser, OS, screen size, fonts and timezone into a near-unique ID, and **tracking pixels** (invisible 1×1 images) report when a page or email is opened.

---

## XSS: running the attacker's script in your page

**Cross-site scripting (XSS)** happens when attacker-supplied text ends up in your page as code. The script then runs as if it were yours: it can read the page, capture keystrokes, read any token in `localStorage`, call your API as the user, or redirect them to a fake login page.

| Type | Where the script comes from | Who is affected |
|---|---|---|
| **Stored** | Saved in your database, for example in a comment, bio or course name | Everyone who views it. The worst kind: the 2005 "Samy" worm spread through MySpace profiles to over a million users in about a day |
| **Reflected** | A crafted link, such as `/search?q=<script>...</script>`, echoed back by the server | Whoever clicks the link |
| **DOM-based** | Your own JavaScript copies something like `location.hash` into `innerHTML` | Whoever opens the crafted URL; the server never sees the payload |

### In a Vue app

Vue protects you by default: `{{ comment.body }}` and `v-bind` **escape** HTML, so `<script>` is shown as text. The danger is anywhere you opt out:

```html
<!-- Safe: shown as text -->
<p>{{ comment.body }}</p>

<!-- Dangerous: runs any HTML or script in comment.body -->
<p v-html="comment.body"></p>
```

!!! mistake "Common mistake: `v-html` on user content"
    Use `v-html` only for HTML you wrote or have sanitised. If users must be able to format text, sanitise it with a library such as [DOMPurify](https://github.com/cure53/DOMPurify) first, or accept Markdown and render it safely.

### Defences, in order of importance

1. **Escape output.** Let Vue (or Jinja2, which also escapes by default) insert text. Prefer `textContent` to `innerHTML` in plain JavaScript, and never `eval()` user input.
2. **Validate input on the server**, and reject what doesn't fit (a roll number shouldn't contain `<`).
3. **Add a Content Security Policy** (below), so even an injected script can't load code or send data elsewhere.
4. **Use `HttpOnly` cookies**, so a script that does run can't read the session.

---

## CSRF: making the user's browser act for the attacker

**Cross-site request forgery (CSRF)** works because the browser attaches your site's cookies to every request to your site, whoever started it.

```mermaid
sequenceDiagram
    actor U as Logged-in user
    participant E as evil.example
    participant B as mybank.example
    U->>E: opens a link to the attacker's page
    E-->>U: page with a hidden, auto-submitting form
    U->>B: POST /transfer (to=attacker, amount=10000)<br/>+ the user's session cookie, sent automatically
    B-->>U: valid session, so the transfer runs
```

The hidden form on the attacker's page is just:

```html
<form action="https://mybank.example/transfer" method="POST">
  <input type="hidden" name="to" value="attacker">
  <input type="hidden" name="amount" value="10000">
</form>
<script>document.forms[0].submit();</script>
```

The attacker never sees the response; the damage is that the request ran at all. (XSS abuses the browser's trust in your site's scripts; CSRF abuses your server's trust in the browser's cookies.)

### Defences

- **`SameSite=Lax` or `Strict` on the session cookie.** The cookie isn't sent with the forged POST, so the request arrives logged out. Modern browsers treat cookies without a `SameSite` attribute as `Lax`, but set it explicitly.
- **A CSRF token** for every state-changing form: a random value the server puts in the page and checks on submit. The attacker's page can't read it, so it can't include it. In Flask, Flask-WTF's `CSRFProtect` does this for you.
- **Never change data on GET.** A GET link or `<img src>` should never transfer money or delete anything.

If your Vue app sends a **JWT in the `Authorization` header** instead of using a cookie, CSRF doesn't apply: the browser never adds that header by itself. You trade that for a different risk: a token in `localStorage` can be read by XSS.

??? info "Deep dive: other CSRF defences"
    - **Double-submit cookie:** the same random value is sent as a cookie and as a form field or header, and the server checks they match. Another site can't read the cookie to copy it.
    - **Custom request header** (such as `X-Requested-With`): a cross-site page can't add one without a CORS preflight, which your server will refuse. Works for `fetch`/Axios calls, not plain form posts.
    - **Checking `Origin` or `Referer`:** useful as an extra check, but some proxies strip these headers.

---

## The browser's own protections

### Same-origin policy

An **origin** is protocol + host + port. `https://example.com` and `https://example.com/page` share an origin; `http://example.com`, `https://api.example.com` and `https://example.com:8080` are all different origins.

The browser stops a script on one origin from **reading** pages, cookies or responses from another. It does not stop requests being **sent**, which is why CSRF is possible.

### CORS

Sometimes you want another origin to read your responses: during development your Vue app on `localhost:8080` calls Flask on `localhost:5000`. **CORS** lets your server tell the browser which origins may read its responses:

```text
Access-Control-Allow-Origin: http://localhost:8080
Access-Control-Allow-Credentials: true
```

For requests such as a JSON `POST` or one with an `Authorization` header, the browser first sends an `OPTIONS` "preflight" request to ask permission, and only sends the real request if the answer allows it.

!!! mistake "Common mistake: thinking CORS protects your API"
    CORS only *relaxes* the same-origin policy, and only browsers obey it; curl and Postman ignore it. Allow only your own frontend's origin, and never reflect back whatever `Origin` the request sent. With Flask-CORS: `CORS(app, origins=["https://app.example.com"])`.

### Content Security Policy

A **CSP** is a response header listing where the page may load scripts, styles, images and connections from. It is the strongest browser defence against XSS: even if an attacker injects a `<script>`, the browser refuses to run it if it breaks the policy.

```text
Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; connect-src 'self'; frame-ancestors 'none'
```

This says: load everything from our own origin by default, scripts only from us and jsDelivr, API calls only to us, and no site may frame this page.

Start with `Content-Security-Policy-Report-Only`, which reports violations without blocking anything, then switch to enforcing it once nothing legitimate breaks.

??? info "Deep dive: CSP directives and source values"
    | Directive | Controls |
    |---|---|
    | `default-src` | Fallback for any type not listed |
    | `script-src`, `style-src`, `img-src`, `font-src` | Where each type of file may load from |
    | `connect-src` | Where `fetch`, XHR and WebSockets may connect |
    | `frame-src` | What this page may embed |
    | `frame-ancestors` | Who may embed this page (replaces `X-Frame-Options`) |
    | `form-action` | Where forms may submit |

    | Source value | Meaning |
    |---|---|
    | `'self'` | Same origin |
    | `'none'` | Nothing |
    | `https://cdn.example.com` | That host |
    | `'nonce-r4nd0m'` | Inline scripts carrying `nonce="r4nd0m"`, a new random value on every response |
    | `'sha256-...'` | One inline script, identified by its hash |
    | `'unsafe-inline'`, `'unsafe-eval'` | Allow inline scripts or `eval()`. These undo much of CSP's protection; avoid them |

    The Vue 2 *full* build from a CDN compiles templates in the browser with `new Function`, which needs `'unsafe-eval'`. A Vue CLI build compiles templates ahead of time and doesn't.

### HTTPS and secure contexts

Browsers only allow powerful features (service workers, push notifications, geolocation, camera and microphone, the Web Crypto API) on pages served over HTTPS or from `localhost`. Without HTTPS, anyone on the network path can read and change your pages. Every production site needs HTTPS; services like Let's Encrypt make it free.

??? info "Deep dive: browser sandboxing"
    Browsers run each site's pages in a separate, low-privilege **renderer process** that can't touch your files, open raw network connections or run programs. A bug in the page's JavaScript is contained there.

    The sandbox isn't perfect. Browser bugs occasionally allow a "sandbox escape", and the 2018 **Spectre** CPU flaw let JavaScript read memory it shouldn't. Browsers responded with lower-precision timers and the `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers, which a page must send before it can use features such as `SharedArrayBuffer`.

---

## Worked example: a session cookie with safe flags

Most cookie protections are a single argument to `set_cookie`. Here is what Flask sends to the browser.

``` { .python title="cookies.py" }
from flask import Flask, make_response

app = Flask(__name__)

@app.post("/login")
def login():
    resp = make_response({"ok": True})
    resp.set_cookie(
        "session_id", "abc123",
        httponly=True,      # JavaScript cannot read it -> XSS can't steal it
        secure=True,        # only sent over HTTPS
        samesite="Lax",     # not sent on cross-site POSTs -> blocks most CSRF
        max_age=3600,
    )
    return resp

print(app.test_client().post("/login").headers["Set-Cookie"])
```

The last lines use Flask's **test client** to call the route without starting a server, so you can save the file and run `python cookies.py` to see the same output.

**Output:**

```text
session_id=abc123; Expires=Sun, 13 Dec 2026 11:15:08 GMT; Max-Age=3600; Secure; HttpOnly; Path=/; SameSite=Lax
```

!!! tip "What to notice"
    - `HttpOnly`: page JavaScript cannot read the cookie, so an XSS bug can't simply copy it.
    - `Secure`: the cookie is never sent over plain HTTP.
    - `SameSite=Lax`: the browser doesn't attach it to cross-site POST requests, which blocks most CSRF.
    - The `Expires` date in your output will differ; it is one hour after you run it.

## Summary

!!! takeaways "Remember"
    - Never trust the client: anything in the browser can be read or changed.
    - **XSS**: attacker script runs in your page. Vue's `{{ }}` escapes HTML, so avoid `v-html` on user content, and add a CSP.
    - **CSRF**: another site makes the victim's browser send a request with their cookies. Defend with `SameSite` cookies and CSRF tokens. Bearer tokens in headers aren't sent automatically, so they aren't affected.
    - Cookies: `HttpOnly` (JavaScript can't read it), `Secure` (HTTPS only), `SameSite=Lax/Strict`.
    - CORS *relaxes* the same-origin policy for chosen origins. It's not a protection for your API.

### Checklist for your project

- [ ] Session cookies are `HttpOnly`, `Secure` and `SameSite=Lax` (or you use a bearer token in a header).
- [ ] No `v-html` on anything a user typed, unless sanitised.
- [ ] Forms that change data are protected against CSRF, and no GET request changes data.
- [ ] Flask-CORS allows only your frontend's origin.
- [ ] Third-party scripts are few, and pinned with SRI or self-hosted.
- [ ] Production runs on HTTPS.
- [ ] Every check in the Vue app is repeated on the server.

No single defence is enough. Layer them, so that when one fails another still holds.

**Next:** [Backend security](03_backend_security.md).

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A Vue page renders comments with `<div v-html="comment.body"></div>`. What's the risk and the fix?

    ??? success "Show answer"
        Stored XSS: a comment containing `<img src=x onerror=...>` runs script for every viewer, and can steal tokens from `localStorage`. Use `{{ comment.body }}`, or sanitise the HTML with a library such as DOMPurify if you must allow formatting.

!!! quiz "Question 2"
    Your Flask API authenticates using a session cookie. What extra protection is needed for state-changing requests?

    ??? success "Show answer"
        CSRF protection: `SameSite=Lax` (or `Strict`) on the cookie, plus a CSRF token checked on POST, PUT and DELETE, for example with Flask-WTF's CSRFProtect.

!!! quiz "Question 3"
    Does `CORS(app)` with `origins='*'` make your API more or less secure?

    ??? success "Show answer"
        Less restrictive. It lets any website's JavaScript read your API's responses. CORS loosens the browser's same-origin policy, so list only your frontend's origins.
