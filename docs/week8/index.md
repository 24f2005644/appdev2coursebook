# Week 8: Web APIs and Application Integration

This week reviews web application architecture and compares API styles and data representations before integrating Vue and Flask.

!!! info "Why this week matters"
    This is where frontend meets backend: how to design the API your Vue app calls, the alternatives to REST, and the full Vue + Flask integration with authentication.

- **Builds on:** [Week 7: Vue Application Architecture](../week7/index.md)
- **Leads to:** [Week 9: Asynchronous Tasks](../week9/index.md)

## How the topics fit together

```mermaid
flowchart TD
    A[REST API design] --> B[REST's limits and GraphQL]
    A --> E[Vue + Flask integration]
    E --> F[JWT authentication]
    C[Markup and text formats] --> D[JAMstack]
    D --> E
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [Web API design with REST](01_web_api_design_rest.md) | ~18 min |
| 2 | [Problems with REST and GraphQL](02_rest_problems_graphql.md) | ~19 min |
| 3 | [Markup and text representations](03_markup_text_representations.md) | ~19 min |
| 4 | [JAMstack architecture](04_jamstack_architecture.md) | ~23 min |
| 5 | [Vue and Flask integration](05_vue_flask_integration.md) | ~23 min |
| 6 | [Authentication for Vue and Flask](06_authentication.md) | ~10 min |

**Total: about 112 minutes** of core reading, plus time to try the examples.


## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. Web API design with REST

- Nouns in URLs, verbs in methods: `GET /courses/5`, not `/getCourse?id=5`.
- Paths identify a resource (`/courses/5/students`). Query strings filter, sort or page (`?level=beginner&page=2`).
- `GET` reads (safe). `POST` creates. `PUT` replaces. `PATCH` updates part. `DELETE` removes. `GET`, `PUT` and `DELETE` are idempotent.
- Status codes matter: 200 OK, 201 Created, 204 No Content, 400 Bad Request, 401 Unauthenticated, 403 Forbidden, 404 Not Found, 409 Conflict, 500 Server Error.
- Use standard auth (tokens/JWT, OAuth2) instead of inventing your own.

### 2. Problems with REST and GraphQL

- **Over-fetching**: getting fields you don't need. **Under-fetching**: needing several requests to build one screen.
- GraphQL: the client asks for exactly the shape it needs through one endpoint (`POST /graphql`).
- The schema is strongly typed, so bad queries are rejected before they run.
- Reads are `query`, writes are `mutation`. The API grows by adding fields, so versions are rarely needed.
- Costs: resolvers can trigger N+1 database queries (fix with batching/DataLoader), and HTTP caching is harder because everything is a POST to one URL.

### 3. Markup and text representations

- HTML is for *displaying* documents. JSON and XML are for *exchanging data*.
- Markdown: readable as plain text, compiles to HTML. It's what this course book is written in, built with MkDocs.
- Plain text works well with Git diffs, search and long-term storage, but layout control is limited.
- Vue templates also mix code and markup, in the same spirit as literate programming and doc generators.

### 4. JAMstack architecture

- Pre-build HTML at deploy time and serve it from a CDN: fast, cheap and secure, with no server to attack.
- Dynamic parts (search, comments, payments) come from APIs called by JavaScript.
- Rebuilding is the cost: content changes need a new build (or incremental regeneration).
- This course book is itself a JAMstack site: Markdown → MkDocs → static HTML on GitHub Pages.

### 5. Vue and Flask integration

- **Embedded** (Vue CDN inside Jinja2): simple, same origin, no build. **Decoupled** (Vue CLI app + Flask API): SFCs and routing, but needs CORS and two servers.
- Fix the clash with `delimiters: ['${', '}']` in Vue 2, or wrap Vue markup in `{% raw %}` in Jinja2.
- In development, proxy `/api` to Flask (`vue.config.js` → `devServer.proxy`) to avoid CORS problems.
- Fetch in `created()`, show a loading state, and abort pending requests in `beforeDestroy()`.

### 6. Authentication for Vue and Flask

- Login flow: POST credentials → Flask returns a JWT → Vue stores it → an Axios interceptor sends `Authorization: Bearer ...`.
- Route guards hide pages. Only `@jwt_required()` and role checks on Flask actually protect data.
- A token in `localStorage` survives reloads but is readable by any script on the page, so XSS protection matters.
