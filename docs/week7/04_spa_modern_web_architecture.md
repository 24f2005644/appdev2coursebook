# Single-page application architecture

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Contrast the experience of multi-page apps (MPAs) and single-page apps (SPAs).
    - Describe how SPAs evolved (plugins → Ajax → streaming).
    - Compare thin and thick server architectures.
    - List SPA trade-offs (SEO, history, analytics) and what PWAs and Web Workers add.

!!! question "Start with a problem"
    In a multi-page app, every click reloads the whole page: the header flickers, the scroll position resets, and anything the user had typed is lost.

    Single-page apps avoid that, but bring their own trade-offs (SEO, history, first load) that this page covers.

---

## Multi-page and single-page apps

In a traditional **multi-page app (MPA)**, such as a Flask app with Jinja2 templates, every link or form submission fetches a whole new HTML page:

```mermaid
flowchart LR
    C([User clicks a link]) --> R[Browser requests a new page] --> S[Server queries the database<br/>and builds the full HTML]
    S --> D[Browser throws away the current page] --> N[Browser draws the new page]
```

That brings the problems from the opening: a blank flash between pages, the same header, menu and scripts processed again on every click, and anything on the page that wasn't saved (scroll position, an open panel, a half-typed form) lost.

A **single-page app (SPA)** loads once. After that, JavaScript handles navigation itself, fetching only the data it needs:

```mermaid
flowchart TD
    subgraph first["Initial load, once"]
        A[Browser downloads the app shell:<br/>index.html + bundled JS/CSS] --> B[Vue boots, mounts #app,<br/>Vue Router starts]
    end
    subgraph every["Every later click, e.g. 'Profile'"]
        C[Vue Router intercepts the click:<br/>no request for a new HTML page] --> D["Router swaps the component<br/>in &lt;router-view&gt;"]
        D --> E[fetch / Axios loads only the JSON needed]
        E --> F[Vue updates only the changed DOM nodes]
    end
    B --> C
```

Gmail, Google Maps, social media feeds and design tools such as Figma all work this way: you move around without the page reloading, and things like a playing video or an open chat keep going.

---

## How we got here

**Hiding and showing sections (early 2000s).** The first "no reload" sites put every page in one HTML file and toggled which section was visible. The whole site downloaded up front, including pages nobody visited, so it only worked for tiny sites.

**Browser plugins (2000s).** Rich interactive apps ran inside plugins: Java applets, Adobe Flash and Microsoft Silverlight. They were powerful, but had frequent security holes, drained batteries and didn't run on phones. Apple never allowed Flash on the iPhone, and Adobe ended Flash in 2020.

**Ajax (from 2004–05).** The real breakthrough, popularised by Gmail and Google Maps: JavaScript asks the server for **data** in the background, without loading a new page, and updates just the part of the page that changed. It was originally done with `XMLHttpRequest` and XML; today it's `fetch` or Axios with JSON:

```javascript
fetch('/api/user/1')
  .then(res => res.json())
  .then(user => { document.getElementById('name').textContent = user.name; });
```

**Real-time connections.** For chat, live scores or collaborative editing, the server needs to send data as soon as it changes. Polling, long polling, **WebSockets** (two-way) and **server-sent events** (server to browser only) are covered in [Week 10](../week10/06_client_side_updates_and_push_to_client.md).

---

## What happens to the server

When the browser does the rendering, the server's job changes. There are three common shapes:

| | **Thin server** | **Thick server with sessions** | **Thick server, no sessions** |
|---|---|---|---|
| What the server sends | JSON only, through a REST or GraphQL API | Ready-made fragments of HTML that the page swaps in | Results of business logic, as JSON |
| Where user state lives | In the browser, plus a token | In a session on the server (memory or Redis) | Sent with every request, usually in a signed token (JWT) |
| Examples | A Vue SPA with a Flask API: your project | HTMX, Hotwire/Turbo (Rails) | APIs that read the user and permissions from a JWT on every request |
| Scaling | Easy: any server can answer any request | Harder: sessions must be shared between servers | Easy |
| Drawbacks | Large first download; harder for search engines | Server and page are closely tied | Bigger requests; a token can't easily be cancelled before it expires |

The thin server is the usual partner for a Vue SPA. The same API can then also serve a mobile app or other services.

---

## Storing data in the browser

| | `localStorage` | `sessionStorage` | `IndexedDB` |
|---|---|---|---|
| Size | About 5–10 MB | About 5–10 MB | Hundreds of MB or more |
| Lasts | Until cleared | Until the tab is closed | Until cleared |
| Shared between | All tabs on the same site | Only that tab | All tabs on the same site |
| How you use it | Simple, synchronous key–value strings | Same as `localStorage` | An asynchronous database of objects, with indexes |
| Good for | Theme, language, small settings | A draft that shouldn't outlive the tab | Offline data, large caches |

```javascript
localStorage.setItem('theme', 'dark');
localStorage.getItem('theme');               // 'dark'
sessionStorage.setItem('draft', 'Hello…');
```

[Persistent storage](../week6/01_persistent_storage.md) covers these in detail. Remember that anything in them can be read by any script on the page, so an XSS bug exposes it ([Frontend security](../week12/02_frontend_security.md)).

---

## The trade-offs of an SPA

### Search engines

A crawler that doesn't run JavaScript sees only the empty shell of an SPA:

```html
<div id="app"></div>
```

Google's crawler does run JavaScript, but later and less reliably than it reads HTML, and many other crawlers and link previews (WhatsApp, Slack) don't at all. Fixes:

| Approach | How it works | Trade-off |
|---|---|---|
| **Server-side rendering** | The server runs your Vue components for each request and sends real HTML (Nuxt) | A Node.js server to run and more load on it |
| **Static generation** | All pages are built as HTML at deploy time (`nuxt generate`) | Only for pages that are the same for everyone |
| **Pre-rendering** | A headless browser visits each route at build time and saves the HTML | Only practical for a fixed, small set of routes |

For a logged-in dashboard, none of this matters: search engines can't see it anyway. It matters for public pages such as a course catalogue. [JAMstack architecture](../week8/04_jamstack_architecture.md) goes further.

### The back button and shared links

Users expect the back button, bookmarks and shared links to work. Vue Router handles this by changing the URL without reloading:

- **Hash mode** (`/#/courses/5`): everything after `#` stays in the browser, so it always works, but the URLs look odd.
- **History mode** (`/courses/5`): clean URLs using the browser's History API. But if someone opens `/courses/5` directly, the request reaches the **server**, which must answer with `index.html` so Vue Router can show the right page. Otherwise the user gets a 404.

!!! mistake "Common mistake: 404 on refresh in history mode"
    Your Vue app works until you press refresh on `/courses/5`. Add a catch-all route on the server that returns `index.html` for any path that isn't an API route or a static file.

### Analytics

Analytics tools count a page view when a page loads, and an SPA only loads once. Current Google Analytics (GA4) can count route changes automatically through its "enhanced measurement" setting; otherwise send a page view from the router yourself:

```javascript
router.afterEach((to) => {
  window.gtag('event', 'page_view', { page_path: to.fullPath, page_title: document.title });
});
```

---

## A complete Vue SPA

```mermaid
flowchart TD
    subgraph Client ["Browser"]
        VueRouter["Vue Router<br/>(which view)"]
        Vuex["Vuex store<br/>(shared state)"]
        VueComponents["Vue components<br/>(the UI)"]
        VueRouter <-->|"route changes"| VueComponents
        VueComponents <-->|"read state, dispatch actions"| Vuex
    end
    subgraph Server ["Backend"]
        API["Flask REST API<br/>(validation, auth, database)"]
    end
    Vuex -->|"Axios / fetch"| API
    API -->|"JSON"| Vuex
```

| Part | Does |
|---|---|
| **Vue components** | Draw the UI from the current state |
| **Vue Router** | Maps URLs to views and keeps the back button working |
| **Vuex** | Holds state shared between components; actions call the API |
| **Axios or `fetch`** | Send HTTP requests, with the login token |
| **Flask API** | Validates, checks permissions, reads and writes the database |

---

## Progressive web apps

A **progressive web app (PWA)** is a web app that can be **installed** like a native app and keeps working **offline**. SPA and PWA are separate ideas: an SPA is about how pages are rendered, a PWA about these app-like abilities. Many Vue apps are both, but a multi-page site can be a PWA too.

A PWA needs:

1. **HTTPS** (or `localhost` while developing).
2. A **web app manifest**, a `manifest.json` linked from the page, describing the app's name, icons and how it opens.
3. A **service worker**, which provides the offline support.

```json
{
  "name": "MAD2 Course Portal",
  "short_name": "MAD2",
  "start_url": "/",
  "display": "standalone",
  "theme_color": "#4DBA87",
  "icons": [
    { "src": "/icons/192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

`"display": "standalone"` opens the installed app in its own window, without the browser's address bar.

### Service workers

A **service worker** is a script that the browser runs in the background, separately from your page. It sits between your app and the network, so it can decide how each request is answered:

```mermaid
flowchart LR
    P["Vue app"] <--> SW["Service worker"]
    SW <--> C[("Cache")]
    SW <-->|"when needed"| N["Network / API"]
```

- **Offline:** on the first visit it saves the app's files in a cache; later it serves them from the cache, even without a connection.
- **Background sync:** a form submitted offline can be stored and sent when the connection returns.
- **Push notifications:** it can receive messages from the server even when no tab is open (see [Push notifications](../week10/09_push_notifications_and_modern_push_protocols.md)).
- **Updates:** when you deploy a new version, it downloads the new files in the background and uses them from the next visit.

```javascript
// main.js
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/service-worker.js');
}
```

Vue CLI's PWA plugin (`vue add pwa`) generates the manifest and a service worker for you.

??? info "Deep dive: WebAssembly"
    **WebAssembly** (Wasm) is a compact binary format that browsers run at close to native speed. Code written in C, C++, Rust or Go can be compiled to it and called from JavaScript. It's used for heavy work in the browser: image and video editing, games and physics, CAD tools, and running Python in the browser (Pyodide). draw.io (diagrams.net) is an example of a demanding app that runs entirely in the browser, works offline and can be installed.

---

## Web Workers: keeping the page responsive

JavaScript on a page runs on a single **main thread**, which also handles clicks, typing and drawing. While a long calculation runs there, the page freezes:

```javascript
function fib(n) { return n <= 1 ? n : fib(n - 1) + fib(n - 2); }
fib(45);    // the tab is frozen for several seconds
```

A **Web Worker** runs a script on a separate background thread. The page and the worker can't share variables; they send each other messages:

```mermaid
flowchart LR
    UI["Page (main thread)<br/>Vue components"] -->|"postMessage({ n: 45 })"| W["Worker thread<br/>the heavy calculation"]
    W -->|"postMessage({ result })"| UI
```

=== "Page: app.js"

    ```javascript
    const worker = new Worker('/workers/fib-worker.js');
    worker.postMessage({ n: 45 });
    worker.onmessage = (event) => {
      console.log(event.data.result);    // the UI stayed responsive meanwhile
    };
    ```

=== "Worker: fib-worker.js"

    ```javascript
    self.onmessage = (event) => {
      const result = fib(event.data.n);
      self.postMessage({ result });
    };

    function fib(n) { return n <= 1 ? n : fib(n - 1) + fib(n - 2); }
    ```

Use workers for parsing large files, compression, encryption, or any calculation long enough to make the page stutter. A worker **can't touch the page**: no `document`, no `window`, no Vue components. It only sends back data, and the page updates itself.

---

## Web apps and native apps

| | **Native apps** (Swift, Kotlin, Flutter) | **Web apps** |
|---|---|---|
| Reaching users | Separate apps per platform; through app stores, with review | One codebase for every device; just a URL |
| Updates | Users must install them | Everyone gets the new version on their next visit |
| Device features | Everything: camera, Bluetooth, NFC, background tasks, widgets | Many, and growing |
| Speed | The fastest | Fast, and close to native for heavy work with WebAssembly |
| Can be found through | App stores | Search engines and shared links |

The gap keeps narrowing. Browsers now offer service workers for offline use and push notifications, WebAssembly for speed, WebGPU for graphics, and APIs for Bluetooth, USB and local files (some only in Chromium-based browsers).

---

## Summary

!!! takeaways "Remember"
    - SPA: load once, then fetch JSON and swap views. It feels like an app, but the first load is heavier.
    - With SPAs the server usually becomes a **thin JSON API**.
    - SPA challenges: SEO (content rendered by JavaScript), the back button and deep links (solved by the router), and page-view analytics.
    - PWA = SPA + manifest + service worker + HTTPS → installable, works offline, can receive push messages.
    - Web Workers run CPU-heavy JavaScript in a background thread so the UI stays smooth.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Name the three things a web app needs to be a PWA.

    ??? success "Show answer"
        Served over **HTTPS**, a **web app manifest** (`manifest.json`), and a registered **service worker** (for offline caching and push).

!!! quiz "Question 2"
    Why can an SPA be bad for SEO, and what's one fix?

    ??? success "Show answer"
        A crawler may see only an empty `<div id="app">` until the JavaScript runs. Fixes: server-side rendering (Nuxt) or prerendering pages to static HTML.

!!! quiz "Question 3"
    An SPA must parse a 50 MB CSV in the browser without freezing. What would you use?

    ??? success "Show answer"
        A **Web Worker**. It parses in a background thread and sends results back with `postMessage`.

!!! quiz "Question 4"
    Your Vue app uses Vue Router's history mode. Clicking to `/courses/5` works, but refreshing that page gives "404 Not Found". Why?

    ??? success "Show answer"
        On refresh the browser asks the **server** for `/courses/5`, and the server has no such file or route. Configure the server to return `index.html` for unknown non-API paths, so Vue Router can show the page.
