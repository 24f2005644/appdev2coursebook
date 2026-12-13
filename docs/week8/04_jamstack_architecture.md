# JAMstack architecture

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Define JAMstack (JavaScript, APIs, Markup) and how it differs from server-rendered sites.
    - Explain pre-rendering, CDN delivery and API-driven dynamic features.
    - Compare static, server-rendered and hybrid rendering, and the frameworks for each (Nuxt, Next.js).

!!! prereq "Before you start"
    [SPA architecture](../week7/04_spa_modern_web_architecture.md).

!!! question "Start with a problem"
    A course catalogue that changes once a week is rebuilt by Flask from the database on every single request, and it goes down on results day.

    JAMstack builds pages ahead of time and serves them as static files, using APIs only for what is truly dynamic.

---

## What JAMstack means

**JAMstack** is an approach to building websites, named around 2015 by Mathias Biilmann of Netlify. The letters stand for:

| Letter | Stands for | Its job |
|---|---|---|
| **J** | JavaScript | Makes the page interactive in the browser |
| **A** | APIs | Do everything that needs a server: reading and writing data, payments, login |
| **M** | Markup | HTML pages built **in advance**, when the site is deployed, and served as plain files |

The core idea: build pages once, ahead of time, serve them from a CDN, and call APIs only for the parts that really change.

### Compared with a traditional server-rendered site

In a traditional site (a Flask app with Jinja2 templates, PHP, Django), the server builds each page when it is requested:

```mermaid
flowchart TD
    A([Browser request]) --> B["Web server<br/><small>Apache / Nginx</small>"]
    B --> C["Application server<br/><small>PHP / Python / Ruby: builds HTML on every request</small>"]
    C --> D[(Database)]
    D --> C
    C --> E([HTML response, built per request])
```

Every page view costs a trip to the application server and the database. That is slow when they are busy, and if either is down, the whole site is down.

In a JAMstack site, the work moves to **build time**:

```mermaid
flowchart LR
    subgraph build ["At deploy time (once)"]
        S[Content and templates] --> G[Site generator] --> F[HTML, CSS and JS files]
    end
    F --> CDN[(CDN)]
    subgraph visit ["When someone visits"]
        U([Browser]) -->|page| CDN
        U -->|only dynamic data| API[API] --> DB[(Database)]
    end
```

Pages arrive from the nearest CDN location in milliseconds, with no code running. JavaScript then calls APIs only for what is personal or changing: the logged-in student's enrolments, search, a payment.

**This course book is a JAMstack site.** The pages are Markdown files; MkDocs turns them into HTML when the site is built; GitHub Pages serves the files. The search box runs in your browser, from an index built at the same time.

### Splitting the pieces apart

A traditional site keeps content, business logic and HTML generation in one application. JAMstack separates them, so each can be scaled, secured and replaced on its own:

- **Content** lives in Markdown files or a "headless" CMS (below).
- **Logic** lives behind APIs: your Flask API, or small serverless functions.
- **Presentation** is built by a site generator and served from a CDN.

Data still lives in a database; the difference is that the browser only ever reaches it **through an API**, never directly.

---

## Where the logic runs

| Where | Examples | Trade-offs |
|---|---|---|
| **Your own API server** | Flask, Node.js | Full control and access to databases and secrets; you run and scale the server |
| **Serverless functions** | AWS Lambda, Netlify Functions, Vercel Functions | No server to manage, scale automatically, pay per call; the first call after a quiet spell can be slow (a **cold start**) |
| **Edge functions** | Cloudflare Workers | Run at CDN locations near the user; limited computing time and libraries |
| **The browser** | Your Vue code | Free and instant, but never trust it with secrets or rules that must be enforced |

A **serverless function** is a single API endpoint you deploy on its own; the platform runs it only when it's called:

```javascript
// netlify/functions/get-student.js
exports.handler = async (event) => {
  const { id } = event.queryStringParameters;
  const student = await db.students.findById(id);
  return { statusCode: 200, body: JSON.stringify(student) };
};
```

!!! mistake "Common mistake: putting secret keys in the frontend build"
    Environment variables such as `VUE_APP_CMS_TOKEN` are copied into the JavaScript bundle at build time, and anyone can read them in DevTools. Only public values (a public API URL, a read-only public key) belong there. Calls that need a secret key must go through a backend or a serverless function that keeps the key on the server.

---

## Headless content management

A traditional CMS such as WordPress or Drupal stores content, provides the editor that authors use, **and** generates the HTML pages from its themes. The content can only be shown through that CMS's own themes, every page view runs PHP and queries the database, and its popularity (WordPress runs over 40% of websites) makes it a constant target for attackers.

A **headless CMS** keeps the content storage and the editor, but drops the HTML generation. It sends content as JSON through an API, and any frontend can use it: a Vue site, a mobile app, a screen in a lobby.

```mermaid
flowchart LR
    E([Content editors]) --> CMS["Headless CMS<br/><small>editor, media, storage</small>"]
    CMS -->|JSON over REST or GraphQL| W[Vue / Nuxt website]
    CMS --> M[Mobile app]
    CMS --> O[Other screens]
```

Examples include Contentful and Sanity (hosted services), and Strapi and Directus (which you host yourself). WordPress itself can run headless through its built-in REST API (`/wp-json/wp/v2/posts`): editors keep the WordPress admin they know, while developers build the frontend in anything. The cost is losing WordPress themes, and more setup, for example to preview unpublished posts.

---

## Static site generators

A **static site generator (SSG)** takes content (Markdown files, or data from a CMS or API) and templates, combines them when you build the site, and outputs a folder of plain HTML, CSS and JavaScript files. Any web server or CDN can serve that folder.

```mermaid
flowchart LR
    C[Markdown, CMS or API data] --> B[Site generator build]
    T[Templates or components] --> B
    B --> D["/dist or /site folder"] --> CDN[(CDN)]
```

There are two families:

| | **Framework-based** | **Template-based** |
|---|---|---|
| Examples | **Nuxt** (Vue), **Next.js** (React), Astro | **Hugo** (Go), **Jekyll** (Ruby), **MkDocs** (Python) |
| Pages written as | Vue or React components | Markdown with simple templates |
| Interactivity | Rich: pages become full Vue or React apps in the browser | Little: mostly static pages |
| Can also render | On the server per request, or a mix | Only at build time |
| Good for | Web apps, shops, sites with logged-in areas | Documentation, blogs, course books |

### A Vue example: Nuxt

**Nuxt** is the Vue framework for building sites this way. A page component fetches its data with `asyncData`, which runs on the server or at build time, before the page is turned into HTML:

```javascript
// Nuxt 2 (Vue 2) — pages/students/_id.vue   (the _ prefix marks a dynamic segment)
export default {
  async asyncData({ params, $axios }) {
    // Runs on the server before the page renders; the result is merged into data()
    const student = await $axios.$get(`/api/students/${params.id}`);
    return { student };
  }
};
```

Running `nuxt generate` builds an HTML file for every page; `nuxt start` instead renders pages on a server when they are requested.

??? vue3 "Vue 3 equivalent: Nuxt 3"
    ```vue
    <!-- pages/students/[id].vue   (square brackets mark a dynamic segment) -->
    <script setup>
    const route = useRoute()
    const { data: student } = await useFetch(`/api/students/${route.params.id}`)
    </script>
    ```

??? info "Deep dive: rendering modes in Next.js, and Jekyll on GitHub Pages"
    **Next.js**, the React equivalent of Nuxt, lets each page choose how it is rendered:

    | Mode | When the HTML is made |
    |---|---|
    | Static generation (SSG) | Once, at build time |
    | Server-side rendering (SSR) | On every request |
    | Incremental static regeneration (ISR) | At build time, then rebuilt in the background every N seconds or when content changes |
    | Client-side rendering (CSR) | In the browser, after the page loads |

    **Jekyll** is built into GitHub Pages: push Markdown files with a few lines of settings at the top, and GitHub builds the HTML. Its templates use the Liquid language, for example `{{ page.title }}`. **Hugo**, written in Go, is known for building thousands of pages in seconds.

---

## Why pre-built pages are fast

**No work per request.** A traditional page goes through the server, the application code and the database before any HTML is sent; each step adds time and can fail. A pre-built page is a file copied from the nearest CDN location.

**Close to the user.** The CDN keeps copies in cities around the world, so a student in Mumbai is served from Mumbai, not from a server in Virginia. [Server architecture](../week11/07_server_architecture.md#cdns) covers CDNs in more detail.

**Optimised once, at build time.** The build can spend time on work that would be too slow per request: splitting JavaScript into per-page files, removing unused code, compressing images, and adding content hashes to file names (`style.a3f8b1.css`) so the CDN can cache them for a year.

**Content arrives in the first response.** Compare when the user first sees content:

| A Vue SPA (client-side rendering) | A pre-built page |
|---|---|
| 1. The HTML arrives, but it's nearly empty: `<div id="app"></div>` | 1. The HTML arrives with all the content in it |
| 2. The browser downloads the JavaScript bundle | 2. The browser shows the content straight away |
| 3. Vue runs and builds the page | 3. The JavaScript downloads in the background |
| 4. Now the user sees content | 4. Vue takes over the page (hydration, below) |

So **First Contentful Paint** (from [Tools and measurement](../week11/04_tools_and_measurement.md)) is much earlier, and search engines see the full content without running JavaScript.

---

## Hydration

A pre-built page can be **seen** immediately, but its buttons don't work until JavaScript has loaded. **Hydration** is the step where the framework loads in the browser, matches its components to the HTML already on the page, and attaches the event handlers and reactive data, making the page interactive.

```mermaid
sequenceDiagram
    participant B as Browser
    participant C as CDN
    B->>C: GET /courses/mad2
    C-->>B: full HTML
    Note over B: content visible, buttons not yet working
    B->>C: GET app.js
    C-->>B: JavaScript bundle
    Note over B: Vue hydrates: handlers attached, page interactive
    B->>B: user clicks Enrol, fetch('/api/enrol')
```

For example, this button is in the pre-built HTML, so it appears at once, but clicking it does nothing until Vue has hydrated the page:

```javascript
// Vue 2 component
export default {
  props: ['courseId'],
  data: () => ({ enrolled: false, loading: false }),
  methods: {
    async enrol() {
      this.loading = true;
      await fetch('/api/enrol', { method: 'POST', body: JSON.stringify({ courseId: this.courseId }) });
      this.enrolled = true;
      this.loading = false;
    }
  },
  template: `<button @click="enrol" :disabled="loading">
               {{ enrolled ? 'Enrolled!' : loading ? 'Enrolling…' : 'Enrol now' }}
             </button>`
};
```

The gap between "visible" and "interactive" is the cost of hydration. It can also mean doing the work twice: the page was rendered once to make the HTML, and the framework processes the same components again in the browser.

| | Pre-built + hydration | SPA (client-side rendering) | Server-rendered per request |
|---|---|---|---|
| Content appears | Fast | Slow | Medium |
| Becomes interactive | Medium | Slow | Medium |
| Search engines see content | Yes | Not reliably | Yes |
| Server work per visit | None | None | High |

??? info "Deep dive: hydrating less"
    Newer approaches reduce the JavaScript sent to the browser:

    - **Islands architecture** (Astro): the page is static HTML, and only the interactive parts (a search box, a carousel) are hydrated, each separately.
    - **Lazy hydration:** components are hydrated only when they scroll into view or the user interacts with them.
    - **Server components** (React Server Components in Next.js): some components are rendered only on the server and send no JavaScript at all.

---

## Where JAMstack fits, and where it doesn't

It works best for content that changes much less often than it is read: documentation, blogs, marketing pages, course catalogues, product listings. The strengths:

- **Security:** no application server or database answers page requests, so there is much less to attack. The APIs still need securing.
- **Scaling and cost:** CDNs are built for huge traffic, and serving files is cheap. A results-day spike hits the CDN, not your server.
- **Simple deployment:** push to Git, the site rebuilds and deploys; rolling back means redeploying the previous build.

The limits:

- **Rebuilding takes time.** Every content change needs a build, and a site with hundreds of thousands of pages can take a long time to build. Incremental regeneration, which rebuilds only the pages that changed, is the usual fix.
- **Real-time data doesn't fit pre-built pages.** Chat, live scores, collaborative editing and live dashboards need data pushed as it changes. A JAMstack site can still use a static shell, with WebSockets or [server-sent events](../week10/08_server_sent_events_sse.md) for the live parts, or a hosted service such as Firebase or Supabase.
- **Serverless cold starts.** The first call to a function after a quiet period can take a second or more while the platform starts it.

| Kind of site | Good fit? |
|---|---|
| Course book, documentation, blog, landing pages | Yes |
| Product catalogue | Yes, with incremental regeneration for stock and prices |
| Shopping cart and checkout | Partly: a static frontend calling a cart and payment API |
| Dashboard with live data | Partly: a static shell plus a live connection for the data |
| Real-time collaboration, like Google Docs | No: it needs servers holding live connections |

The same API-first design also helps with new kinds of screen: if all your data is behind a clean API, a voice assistant, a smart TV app or a mobile app can use it as easily as your website.

---

## Summary

!!! takeaways "Remember"
    - Pre-build HTML at deploy time and serve it from a CDN: fast, cheap and secure, with no server to attack.
    - Dynamic parts (search, comments, payments) come from APIs called by JavaScript.
    - Rebuilding is the cost: content changes need a new build (or incremental regeneration).
    - This course book is itself a JAMstack site: Markdown → MkDocs → static HTML on GitHub Pages.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A news site publishes every few minutes, and a docs site changes weekly. Which is the better fit for a fully static JAMstack build?

    ??? success "Show answer"
        The **docs site**. The news site would need constant rebuilds, so server rendering or incremental regeneration suits it better.

!!! quiz "Question 2"
    Why is a JAMstack site often considered more secure than a traditional server-rendered app?

    ??? success "Show answer"
        No application server or database answers page requests, only static files on a CDN, so there's much less to attack. The dynamic APIs still need to be secured.

!!! quiz "Question 3"
    A pre-built course page shows instantly, but clicking "Enrol" does nothing for the first two seconds on a slow phone. Why?

    ??? success "Show answer"
        The HTML arrived first, but the JavaScript hadn't finished downloading and hydrating the page, so no click handler was attached yet. Sending less JavaScript (code splitting, hydrating only interactive parts) shortens that gap.
