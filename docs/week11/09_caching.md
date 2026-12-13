# Caching

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain caching and its trade-off between speed and freshness.
    - Identify the cache layers from browser to database.
    - Use `Cache-Control` directives and ETags.
    - Explain why caching distorts server-side analytics.

!!! prereq "Before you start"
    [Server architecture](07_server_architecture.md).

!!! question "Start with a problem"
    Your course catalogue changes once a day, yet every visit runs the same three database queries and rebuilds the same JSON. At 9 a.m., when 2,000 students open the app, the database becomes the bottleneck.

    Caching means doing that work once and reusing the result, as long as it is still fresh enough.

---

## What is Caching?

**Caching** is the process of **storing the result of an expensive operation so that future requests for the same result can be served faster** — by skipping the expensive work entirely.

### The Core Idea

```mermaid
sequenceDiagram
    participant U as Users
    participant A as Flask
    participant C as Cache
    participant D as Database
    U->>A: request 1
    A->>C: get "courses"
    C-->>A: miss
    A->>D: query (100 ms)
    D-->>A: rows
    A->>C: store "courses"
    A-->>U: response
    U->>A: requests 2, 3, 4…
    A->>C: get "courses"
    C-->>A: hit (about 1 ms)
    A-->>U: response, without touching the database
```

### Why Cache?

| Problem | Cache Solution |
|---|---|
| Database query is slow | Cache the query result — skip the DB |
| Template rendering is CPU-intensive | Cache the rendered HTML — skip rendering |
| External API call is slow/rate-limited | Cache the API response — skip the call |
| Same data served to thousands of users | Cache once, serve many |
| Server cannot handle peak load | Cache reduces origin load dramatically |

### The Cache Trade-off

Caching introduces **staleness** — the cached copy may be out of date if the underlying data changes.

```
Freshness vs Consistency:
  ← More fresh                    More efficient →
  No cache ─────────────────────────────── Always cached
  Always stale        Sometimes stale    Always fresh

The developer's job: choose the right TTL (Time To Live) for each cache entry
based on how often data changes and how much staleness is acceptable.
```

---

## Where to Cache

Caching can happen at multiple layers of the request-response pipeline. Each layer has different trade-offs.

### The Cache Hierarchy

```mermaid
flowchart TD
    A["Browser<br/><small>client cache · fastest, one user</small>"] --> B["CDN edge / ISP proxy<br/><small>shared cache · many users</small>"]
    B --> C["Load balancer / reverse proxy<br/><small>Nginx, Varnish</small>"]
    C --> D["Application server<br/><small>Redis or in-memory cache</small>"]
    D --> E["Database query cache"]
    E --> F[("Database on disk<br/><small>slowest · source of truth</small>")]
```

*Each layer down is slower but closer to the source of truth. A hit at any layer skips everything below it.*

The **higher** the cache in the hierarchy, the faster the response and the lower the cost — but also the less control the developer has over it.

---

### Client-Side Cache (Browser)

- Controlled via **HTTP response headers** (`Cache-Control`, `ETag`, `Expires`).
- Stored in the user's browser — local disk/memory.
- **Private** — only that user's browser can use it.
- Best for: static assets (CSS, JS, images), user-specific pages.

```
Browser cache hit:
  User requests /static/app.js
  Browser checks cache: found, not expired
  Returns from local disk — NO network request at all (0ms!)
```

### CDN / ISP / Shared Proxy Cache

- A cache shared by many users in the same geographic area.
- Controlled by `Cache-Control: public` headers.
- **Public** — any user hitting the same CDN node benefits.
- Best for: static assets, public API responses, HTML for non-personalised pages.

```
CDN cache hit:
  1,000 users all request /api/products
  CDN serves all from cache after first request
  Origin server receives just 1 request
```

### Reverse Proxy Cache (Server-Side)

- Nginx, Varnish, or similar — runs on the server infrastructure.
- The proxy sits between the internet and the app server.
- Caches entire HTTP responses.
- Best for: API responses, rendered HTML pages that don't change per-user.

### Application Cache (Redis / In-Memory)

- Code running inside the application explicitly stores and retrieves data.
- Most flexible — developer has full control over what is cached, for how long, and invalidation.
- Backed by Redis, Memcached, or in-process memory.
- Best for: database query results, computed values, session data, API responses from external services.

### Database Cache

- The database engine itself caches frequently accessed data (query results, buffer pool).
- Developer has limited control — it's automatic.
- PostgreSQL's shared_buffers, MySQL's InnoDB buffer pool.

### Where to Cache — Summary

| Layer | Location | Scope | Speed | Control |
|---|---|---|---|---|
| Browser | Client disk/memory | Private (1 user) | Fastest (0ms) | Via HTTP headers |
| CDN / Proxy | Edge node | Public (all users) | Very fast (5–20ms) | Via HTTP headers |
| Reverse Proxy | Server (Nginx) | Public / per-route | Fast (1–5ms) | Server config |
| App Cache (Redis) | Server memory | Custom | Fast (1–2ms) | Full code control |
| DB Cache | DB engine | Automatic | Moderate | Limited |
| DB Disk | Hard drive | — | Slow (50–200ms) | Source of truth |

---

## Server Support for Caching

The **HTTP protocol** has built-in support for caching through response and request headers. The server controls caching behaviour by setting these headers.

### HTTP `Cache-Control` Header

The most important caching header. Sent in the **HTTP response** from the server.

**Syntax:**
```http
Cache-Control: directive1, directive2, ...
```

**Key Directives:**

| Directive | Meaning | Use Case |
|---|---|---|
| `max-age=N` | Cache this response for N seconds | `max-age=3600` → cache 1 hour |
| `s-maxage=N` | Shared cache (CDN/proxy) TTL, overrides `max-age` for shared caches | CDN keeps longer than browser |
| `public` | Can be cached by any cache (browser + CDN + proxy) | Static assets, public API data |
| `private` | Only browser cache; NOT shared caches | User-specific data |
| `no-cache` | Cache the response BUT must revalidate before serving it | Data that changes frequently but ETag can still save bandwidth |
| `no-store` | Never cache this response anywhere | Sensitive data (payment, auth tokens) |
| `must-revalidate` | Once expired, must revalidate before serving stale | Strict freshness requirement |
| `stale-while-revalidate=N` | Serve stale while refreshing in background for N seconds | Great UX — no wait while updating |
| `immutable` | Response will never change; don't revalidate even if expired | Hashed static assets |

**Common Patterns:**

```http
# Long-lived static asset (1 year, immutable — file has hash in name)
Cache-Control: public, max-age=31536000, immutable
# e.g., app.a3f9b2c1.js — will never change; if content changes, filename changes

# API response — cached publicly for 60s, then revalidate
Cache-Control: public, max-age=60, stale-while-revalidate=30

# User's profile page — only browser cache, 5 minutes
Cache-Control: private, max-age=300

# Payment page — never cache
Cache-Control: no-store

# HTML page that changes often — must revalidate (ETag used for efficiency)
Cache-Control: no-cache
```

**Setting Cache-Control in Flask:**
```python
from flask import make_response

@app.route('/api/products')
def get_products():
    products = fetch_products()
    response = make_response(jsonify(products))
    response.headers['Cache-Control'] = 'public, max-age=60'
    return response

@app.route('/static/app.<hash>.js')
def static_js(hash):
    content = read_js_file(hash)
    response = make_response(content)
    response.headers['Cache-Control'] = 'public, max-age=31536000, immutable'
    response.headers['Content-Type'] = 'application/javascript'
    return response
```

!!! mistake "Common mistake: thinking `no-cache` means don't cache"
    `Cache-Control: no-cache` *does* allow storing the response; it only requires checking with the server before each reuse. To keep a response out of every cache, such as a page with account or payment details, use `no-store`. For per-user data that may be cached only in that user's browser, use `private`.

---

### ETag (Entity Tag)

An **ETag** is a unique identifier (a hash or version number) representing the current version of a resource. It enables **conditional requests** — the browser can ask "has this changed?" without downloading it again if it hasn't.

**How ETag Works:**

```
Step 1: First Request
  Client: GET /api/products HTTP/1.1

  Server: HTTP/1.1 200 OK
          ETag: "abc123def456"         ← hash of the response content
          Cache-Control: no-cache
          Content: [products JSON]
  
  Browser stores: ETag value + response content

Step 2: Subsequent Request (after cache expires or with no-cache)
  Client: GET /api/products HTTP/1.1
          If-None-Match: "abc123def456"  ← sends back the stored ETag

  Server (data NOT changed):
          HTTP/1.1 304 Not Modified      ← no body — saves bandwidth!
          ETag: "abc123def456"
  
  Server (data HAS changed):
          HTTP/1.1 200 OK
          ETag: "xyz789new456"           ← new ETag
          Content: [updated products JSON]
```

**Benefits:**
- **Bandwidth savings**: 304 response has no body — just headers.
- **Accuracy**: Unlike `max-age`, ETag works even when you can't predict how often data changes.
- **Works with `no-cache`**: Browser always revalidates, but avoids re-downloading unchanged content.

**Generating ETags in Flask:**
```python
import hashlib
import json
from flask import request, make_response, jsonify

@app.route('/api/products')
def get_products():
    products = fetch_products()
    data = json.dumps(products, sort_keys=True)
    
    # Generate ETag from content hash
    etag = hashlib.md5(data.encode()).hexdigest()
    
    # Check if client sent a matching ETag
    if request.headers.get('If-None-Match') == etag:
        return '', 304  # Not Modified — no body needed
    
    response = make_response(jsonify(products))
    response.headers['ETag'] = etag
    response.headers['Cache-Control'] = 'no-cache'  # Must revalidate, but ETag saves bandwidth
    return response
```

**Weak vs Strong ETags:**
```http
ETag: "abc123"     ← Strong: byte-for-byte identical
ETag: W/"abc123"   ← Weak: semantically equivalent (content may differ slightly, e.g., whitespace)
```

---

### Freshness Checking

**Freshness** is the determination of whether a cached response is still valid (fresh) or needs to be re-fetched from the server (stale).

**The Freshness Calculation:**
```
response_is_fresh = (current_time < date_of_response + max_age)

Example:
  Response received at:  10:00:00
  max-age:               3600 seconds (1 hour)
  Expires at:            11:00:00
  
  Current time 10:30:00  → FRESH (serve from cache)
  Current time 11:15:00  → STALE (must revalidate or re-fetch)
```

**The Full Freshness Decision Tree:**
```mermaid
flowchart TD
    A([Browser needs a resource]) --> B{Cached copy?}
    B -- no --> N([Fetch from the server])
    B -- yes --> C{"Cache-Control:<br/>no-store?"}
    C -- yes --> N
    C -- no --> D{"Cache-Control:<br/>no-cache?"}
    D -- yes --> V
    D -- no --> E{"Still fresh?<br/><small>within max-age</small>"}
    E -- yes --> H(["Use the cache<br/><small>no network request</small>"])
    E -- stale --> F{"Has an ETag or<br/>Last-Modified?"}
    F -- no --> N
    F -- yes --> V["Conditional request<br/><small>If-None-Match / If-Modified-Since</small>"]
    V -- "304 Not Modified" --> H2(["Use the cache<br/><small>no body downloaded</small>"])
    V -- "200 OK" --> U(["Use and store the new response"])
```

**`Last-Modified` header (alternative to ETag):**
```http
HTTP/1.1 200 OK
Last-Modified: Wed, 03 Sep 2026 10:00:00 GMT

# Client revalidates with:
GET /api/products HTTP/1.1
If-Modified-Since: Wed, 03 Sep 2026 10:00:00 GMT

# If unchanged:
HTTP/1.1 304 Not Modified
```

**ETag vs Last-Modified:**

| | ETag | Last-Modified |
|---|---|---|
| **Based on** | Content hash / version | Timestamp |
| **Granularity** | Exact content match | 1-second resolution |
| **Server cost** | Must compute hash | Just check mtime |
| **Reliability** | High — detects any change | Lower — same-second changes missed |
| **Preferred** | Yes (more accurate) | As a fallback |

---

## Impact on Website Popularity / Analytics

Caching has a **significant but often overlooked side effect**: it distorts analytics and popularity metrics.

### The Problem

When a CDN or browser cache serves a request, **the origin server never sees that request**. Therefore:
- Web server access logs are incomplete — they only show cache misses.
- Analytics tools that rely on server logs (AWStats, GoAccess) undercount actual traffic.
- Page view counts, visitor counts, and popular content rankings are skewed.

For example, if 10,000 people viewed `/api/products` today but 9,200 of those views were answered by the CDN or the browser's cache, your server's access log shows only 800 requests.

### The Solutions

**Client-side analytics (JavaScript-based):**
- Tools like Google Analytics, Plausible, Mixpanel inject a JavaScript snippet that fires in the user's browser.
- Runs **after** the cache has served the page — counts every real user, regardless of caching.
- It counts every real view, cached or not, but ad blockers and privacy settings block many of these scripts.

```html
<!-- Fires in the browser on every page view, even if page came from cache -->
<script async src="https://www.googletagmanager.com/gtag/js?id=GA_TRACKING_ID"></script>
```

**Cache-Control for analytics endpoints:**
- The analytics beacon itself (`/analytics`, `/track`) should **never be cached**:
```http
Cache-Control: no-store
```

**CDN real-user metrics:**
- Most CDNs (Cloudflare, Fastly) provide their own analytics that count all edge requests — including cached ones.
- These count every request the CDN answered, cached or not.

**`Vary` header considerations:**
- The `Vary` header tells shared caches that responses vary based on certain request headers.
```http
Vary: Accept-Encoding   ← Cache separate copies for gzip vs non-gzip clients
Vary: Accept-Language   ← Cache separate copies per language
Vary: Cookie            ← Different response per cookie value (DANGEROUS — explodes cache size)
```
- Using `Vary: Cookie` or `Vary: Authorization` on high-traffic endpoints can effectively **bypass CDN caching** (every unique cookie = separate cache entry).

### Cache Impact on A/B Testing

- If a page is cached, all users get the same cached variant — the A/B test is broken.
- Solution: Run A/B logic at the edge (CDN edge worker) or ensure A/B pages are not cached / use `Vary: Cookie` carefully.

---

## Worked example: ETags and 304 responses in Flask

With `Cache-Control: no-cache` the browser keeps a copy but asks before using it. If the data hasn't changed, the server answers **304 Not Modified** with an empty body.

``` { .python title="etag.py" }
from flask import Flask, jsonify, request

app = Flask(__name__)
COURSES = [{"id": 1, "name": "MAD2"}]

@app.get("/api/courses")
def courses():
    resp = jsonify(COURSES)
    resp.headers["Cache-Control"] = "no-cache"   # may store, but must revalidate
    resp.add_etag()                              # hash of the body
    return resp.make_conditional(request)        # 304 if the browser's copy matches

client = app.test_client()
first = client.get("/api/courses")
print("1st:", first.status_code, "ETag:", first.headers["ETag"], "bytes:", len(first.data))
second = client.get("/api/courses", headers={"If-None-Match": first.headers["ETag"]})
print("2nd:", second.status_code, "bytes:", len(second.data))
COURSES.append({"id": 2, "name": "MAD1"})        # data changes...
third = client.get("/api/courses", headers={"If-None-Match": first.headers["ETag"]})
print("3rd:", third.status_code, "bytes:", len(third.data))
```

The last lines use Flask's **test client** to call the route without starting a server, so you can save the file and run `python etag.py` to see the same output.

**Output:**

```text
1st: 200 ETag: "1fb5787bf750b63fdad9776921e7bab7f937ae7a" bytes: 25
2nd: 304 bytes: 0
3rd: 200 bytes: 48
```

!!! tip "What to notice"
    - The 2nd request sends `If-None-Match` with the saved ETag and gets **304 with 0 bytes**: the browser reuses its copy.
    - After the data changes, the ETag no longer matches, so the 3rd request gets a fresh **200** with the new list. No stale data, but far less transfer when nothing changed.
    - The server still runs the query to compute the ETag; to skip that work too, combine this with server-side caching ([Caching in Flask](10_flask_caching.md)).

## Summary

!!! takeaways "Remember"
    - **Caching = store expensive results, skip the work next time.** The core trade-off is freshness vs performance.
    - Cache exists at **every layer**: browser, CDN, proxy, app, DB — each with different scope and control.
    - **`Cache-Control` headers** tell every cache layer what to do: `max-age`, `public`/`private`, `no-store`, `no-cache`, `immutable`.
    - **ETag** enables conditional requests: the browser asks "has this changed?" and gets a cheap 304 if it hasn't.
    - **Caching distorts analytics**: requests served by browser or CDN caches never reach your server.

**Next:** [Caching in Flask](10_flask_caching.md) applies this inside your app with Flask-Caching and Redis.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    What is the difference between `Cache-Control: no-cache` and `no-store`?

    ??? success "Show answer"
        `no-store`: never keep a copy (for sensitive data). `no-cache`: you may keep a copy, but must check with the server (for example with the ETag) before every use.

!!! quiz "Question 2"
    A student profile JSON is sent with `Cache-Control: public, max-age=3600`. What could go wrong?

    ??? success "Show answer"
        `public` lets shared caches (a CDN or a college proxy) store it, so one student's profile could be served to another. Personal data needs `private` (or `no-store`), and an hour may also be too stale.
