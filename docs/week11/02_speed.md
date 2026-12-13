# Speed

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain why speed matters, and perceived vs actual speed.
    - Analyse how latency, request count and response size affect load time.
    - Explain how HTTP/2 and compression help.

This page is about one user: how quickly does *one* person get a usable page? Serving many people at once is [Scaling](05_scaling.md).

!!! question "Start with a problem"
    Your server answers each request in 20 ms, yet on a phone the page takes 6 seconds to appear. It makes 87 requests and downloads 4 MB.

    Speed is about the whole journey from click to page, not just your server code.

---

## Why speed matters

Slow pages lose people. Users leave before a slow page finishes loading, a slow site feels low-quality even when the product is good, and Google uses page-experience measurements, the [Core Web Vitals](04_tools_and_measurement.md), as one of its search ranking signals. Large shops have repeatedly measured that small delays reduce sales.

### What counts as fast

How people perceive waiting is well studied:

| Delay | How it feels |
|---|---|
| Under 0.1 s | Instant |
| 0.1 to 1 s | Noticeable, but the user stays focused |
| 1 to 10 s | Attention drifts; show progress |
| Over 10 s | Many people give up |

### Perceived and actual speed

**Actual** speed is what you measure in milliseconds; **perceived** speed is how fast the page feels. You can improve the second without changing the first:

- **Skeleton screens:** show the page's layout in grey blocks at once, and fill it in as data arrives.
- **Optimistic updates:** show the result of a click (a ticked checkbox, a sent message) before the server confirms it, and undo it if the server refuses.
- **Show what's visible first:** load the content at the top of the page first and the rest later.
- **Show partial results:** render each section when its data arrives instead of waiting for everything.

---

## Where the time goes

Loading a page is a chain of steps, and your server code is only one of them:

```mermaid
flowchart TD
    A([User clicks a link]) --> B["1 · DNS lookup"]
    B --> C["2 · TCP handshake"]
    C --> D["3 · TLS handshake (HTTPS)"]
    D --> E["4 · HTTP request sent"]
    E --> F["5 · Server processes the request"]
    F --> G["6 · Response sent back"]
    G --> H["7 · Browser parses the HTML"]
    H --> I["8 · CSS, JS, fonts and images fetched"]
    I --> J([9 · Page rendered and interactive])
    classDef net fill:#e3f2fd,stroke:#1e88e5,color:#000
    classDef http fill:#fff3e0,stroke:#fb8c00,color:#000
    classDef app fill:#e8f5e9,stroke:#43a047,color:#000
    class B,C,D net
    class E,G,I http
    class F app
```

*Blue steps depend on the **network**, orange on **HTTP version, number of requests, size and compression**, green on **your server code**.*

The rest of this page looks at each factor in turn.

---

## The network

Two numbers describe a connection:

- **Latency** (round-trip time, RTT) is how long a message takes to reach the server and come back. It depends mostly on distance and the number of network hops: India to a server in the US is roughly 200 ms; to a nearby server, 10 to 20 ms.
- **Bandwidth** is how much data per second the connection can carry.

They're independent: satellite internet can have plenty of bandwidth and terrible latency. For web pages, made of many smallish files, **latency usually matters more**, because every new connection and every request costs at least one round trip.

| Connection | Bandwidth | Latency |
|---|---|---|
| Fibre broadband | 100 to 1,000 Mbit/s | 5 to 20 ms |
| 4G | 10 to 50 Mbit/s | 30 to 70 ms |
| 5G | 100+ Mbit/s | 10 to 30 ms |
| Weak or congested mobile | 1 to 5 Mbit/s | 100 to 500 ms |
| Geostationary satellite | 25 to 100 Mbit/s | about 600 ms |

You can't change the user's network, but you can:

- **Move content closer** with a [CDN](07_server_architecture.md#cdns), which serves files from a location near each user.
- **Use fewer domains.** Each new domain costs a DNS lookup and a new connection.
- **Reuse connections**: keep-alive is on by default in HTTP/1.1 and later; make sure nothing turns it off.
- **Connect early** to other sites you'll need: `<link rel="preconnect" href="https://fonts.googleapis.com">`.

---

## The number of requests

Every file the page needs is a request, and each request costs at least a round trip, plus a DNS lookup and TCP and TLS handshakes if it's to a new server. A simple page:

```text
index.html
├── style.css
├── app.js
├── vendor.js
├── logo.png
├── hero.jpg
├── font.woff2
├── analytics.js      (another company's server)
└── /api/user         (an API call)
```

That's 9 requests; real pages often make 100 or more. Ways to need fewer:

| Technique | How it helps |
|---|---|
| **Bundling** | The build tool (Vue CLI's webpack, Vite) combines many JS and CSS files into a few |
| **Lazy loading** | Off-screen images and rarely used components load only when needed |
| **SVG sprites or icon fonts** | One file for all icons instead of one per icon |
| **Inlining critical CSS** | The CSS for the top of the page goes straight into the HTML |
| **Fewer third-party scripts** | Each one is a new server, often with its own further requests |
| **HTTP/2** | Makes many requests much cheaper (see below), though not free |

---

## The size of each response

Bigger files take longer to arrive, especially on slow mobile connections.

- **JavaScript** is usually the costliest: it has to be downloaded and then parsed and run. **Minify** it (the build does this), let the build **tree-shake** away unused code, and **code-split** so each page loads only what it needs. In Vue Router, a lazy route `component: () => import('./views/Reports.vue')` puts that page in its own file. Load scripts with `defer` so they don't block the HTML.
- **CSS:** minify it, and remove unused rules (for example, with PurgeCSS) if you use a large framework such as Bootstrap.
- **Images** are often most of a page's bytes:
    - Use **WebP** or **AVIF**, which are much smaller than JPEG and PNG for the same quality; SVG for icons and logos; video instead of large GIFs.
    - Don't send a 4000-pixel photo to show it 400 pixels wide. `srcset` lets the browser pick a suitable size:

        ```html
        <img src="hero-800.jpg"
             srcset="hero-400.jpg 400w, hero-800.jpg 800w, hero-1600.jpg 1600w"
             sizes="(max-width: 600px) 400px, 800px"
             alt="Students in the library">
        ```

    - Add `loading="lazy"` to images further down the page.
- **Fonts:** load only the weights and characters you use, and set `font-display: swap` so text shows in a fallback font while the web font loads.

---

## HTTP/1.1, HTTP/2 and HTTP/3

**HTTP/1.1** sends one request at a time on each connection: the next request waits for the previous response. Browsers open about **6 connections per domain** to work around this, so a page with 60 files fetches them in about 10 rounds. Headers, including cookies, are repeated in full with every request.

**HTTP/2** sends all requests at once over **one connection**, interleaved, so responses arrive as soon as each is ready (**multiplexing**). It also compresses headers (HPACK) and lets the browser say which files matter most. HTTP/2 also had a "server push" feature, but browsers have dropped it.

=== "HTTP/1.1"

    ```mermaid
    sequenceDiagram
        participant B as Browser
        participant S as Server
        B->>S: GET style.css
        S-->>B: style.css
        B->>S: GET app.js
        S-->>B: app.js
        B->>S: GET logo.png
        S-->>B: logo.png
        Note over B,S: one at a time per connection (about 6 connections in parallel)
    ```

=== "HTTP/2"

    ```mermaid
    sequenceDiagram
        participant B as Browser
        participant S as Server
        B->>S: GET style.css
        B->>S: GET app.js
        B->>S: GET logo.png
        S-->>B: logo.png
        S-->>B: style.css
        S-->>B: app.js
        Note over B,S: all at once on one connection
    ```

**HTTP/3** runs over **QUIC**, built on UDP instead of TCP. With TCP, one lost packet holds up everything behind it on the connection, even other files; QUIC keeps the files independent. It also sets up connections with fewer round trips and copes better with phones switching networks.

| | HTTP/1.1 | HTTP/2 | HTTP/3 |
|---|---|---|---|
| Runs over | TCP | TCP | QUIC (UDP) |
| Requests per connection at once | One | Many | Many |
| Header compression | No | HPACK | QPACK |
| One lost packet delays | That connection | Everything on the connection | Only its own file |
| New connection setup | TCP + TLS round trips | TCP + TLS round trips | Fewer round trips |

In practice: most hosting, CDNs and reverse proxies such as Nginx support HTTP/2, and many support HTTP/3, so **turn them on**. You can see which version each request used in DevTools → Network, in the Protocol column (right-click the column headers to show it). Old HTTP/1.1 tricks such as spreading files across several domains ("sharding") make HTTP/2 slower.

---

## Compression

Text compresses very well. The browser says which formats it understands, and the server compresses the response accordingly:

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    B->>S: GET /js/app.js (Accept-Encoding: gzip, br, zstd)
    S-->>B: 200, Content-Encoding: br, 23 KB (120 KB uncompressed)
    Note over B: decompresses it before use
```

| Format | Compression | Support |
|---|---|---|
| **gzip** | Good; text typically shrinks by about two-thirds | Everywhere |
| **Brotli** (`br`) | Usually noticeably smaller than gzip | All modern browsers; most CDNs |
| **Zstandard** (`zstd`) | Similar to Brotli, faster to compress | Newer; Chrome and Firefox |

Compress **text**: HTML, CSS, JavaScript, JSON, SVG. Don't bother compressing JPEG, PNG, WebP, video or ZIP files: they're already compressed, so it costs CPU and saves nothing.

In Flask, the Flask-Compress extension compresses responses for you:

```python
from flask_compress import Compress

Compress(app)
```

In production, it's more common to let Nginx or the CDN do it:

```nginx
gzip on;
gzip_types text/css application/javascript application/json image/svg+xml;
```

---

## Back to the 6-second page

Rough numbers for the opening problem, on a 4G phone with about 10 Mbit/s and 100 ms of latency:

| Cost | Estimate |
|---|---|
| DNS, TCP and TLS to the first server | 3 round trips, about 0.3 s |
| 87 requests over HTTP/1.1, 6 at a time | about 15 rounds × 0.1 s = 1.5 s, plus handshakes to other servers |
| 4 MB of data at 10 Mbit/s | 32 Mbit ÷ 10 Mbit/s ≈ 3.2 s |
| Parsing and running the JavaScript on a phone | often 1 s or more |

That's about 6 seconds, and the 20 ms of server time hardly appears. The fixes follow directly: turn on HTTP/2 and remove unnecessary requests; shrink the 4 MB with modern image formats, `srcset`, lazy loading, code-splitting and compression; and add a skeleton screen so something appears at once. Then measure again with [Lighthouse and DevTools](04_tools_and_measurement.md).

!!! mistake "Common mistake: optimising the server first"
    When a page is slow, it's tempting to tune database queries. Check the DevTools **Network** tab first: if the server's own response takes 20 ms and the page takes 6 seconds, the time is in the network, the number of requests and the bytes, and that's where to work.

## Summary

!!! takeaways "Remember"
    - **Speed is a single-user concern** — how fast does one request-response cycle feel?
    - The **100ms rule**: responses under 100ms feel instant; over 1s, users feel the wait.
    - **Perceived performance** can be improved independently of actual performance using skeleton screens and optimistic UI.
    - The **5 main contributing factors** are: Network, Number of Requests, Size of Response, HTTP version, and Compression.
    - **HTTP/2 multiplexing** is the single biggest protocol-level improvement — enable it on your server.
    - **Compression (Brotli preferred)** can cut text asset sizes by 60–75% for free.
    - **Images** are often the largest contributors to page weight — use modern formats (WebP/AVIF), resize correctly, and lazy-load.
    - Always **measure with Lighthouse and DevTools Network tab** before and after optimization.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A page makes 60 requests over HTTP/1.1 to one host with 100 ms latency. Why is it slow even on fast broadband?

    ??? success "Show answer"
        Browsers open only about 6 connections per host on HTTP/1.1, so the requests queue in roughly 10 waves, each costing at least one round trip (about 1 s or more). HTTP/2 multiplexing, or fewer requests, fixes this.

!!! quiz "Question 2"
    Name two ways to make a slow Vue page *feel* faster without changing server speed.

    ??? success "Show answer"
        Show a skeleton or placeholder right away, render cached data first and refresh it in the background, update optimistically on clicks, or lazy-load content below the fold.

!!! quiz "Question 3"
    You enable Brotli on your server, but the page's 3 MB of photos is still 3 MB. Why, and what would shrink it?

    ??? success "Show answer"
        JPEG and PNG files are already compressed, so Brotli can't make them smaller; compression only helps text such as HTML, CSS, JavaScript and JSON. To shrink images, convert them to WebP or AVIF, resize them to the size they're shown at (with `srcset`), and lazy-load the ones further down.
