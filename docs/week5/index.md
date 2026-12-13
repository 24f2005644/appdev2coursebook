# Week 5: Using APIs

This week connects frontend and backend responsibilities through APIs, then builds toward asynchronous data fetching and Vue lifecycle integration.

!!! info "Why this week matters"
    Real apps load data from servers. This week connects your Vue components to APIs and teaches the lifecycle hooks that decide *when* to fetch and *when* to clean up.

- **Builds on:** [Week 4: Vue.js Fundamentals](../week4/index.md)
- **Leads to:** [Week 6: Storage, Forms, Components, and Testing](../week6/index.md)

## How the topics fit together

```mermaid
flowchart TD
    A[Frontend/backend separation, SSR vs CSR] --> B[Async model: stack, Web APIs, queue, event loop]
    B --> C[Callbacks → promises → async/await]
    C --> D[fetch and Axios]
    D --> E[Vue lifecycle: created / mounted / beforeDestroy]
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [Architecture and separation of concerns](01_architecture_separation_of_concerns.md) | ~9 min |
| 2 | [Asynchronous JavaScript fundamentals](02_asynchronous_javascript_fundamentals.md) | ~8 min |
| 3 | [Callbacks, events, and promises](03_async_patterns_callbacks_events_promises.md) | ~18 min |
| 4 | [Fetch API and Axios](04_fetch_api_and_axios.md) | ~17 min |
| 5 | [Vue lifecycle and asynchronous integration](05_vue_lifecycle_async_integration.md) | ~22 min |

**Total: about 74 minutes** of core reading, plus time to try the examples.


## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. Architecture and separation of concerns

- Backend = data and rules, exposed through an API. Frontend = presentation. They meet only at the API contract.
- A UI-agnostic backend returns JSON, not HTML, so web, mobile and other services can all use it.
- **SSR**: the server sends finished HTML. Fast first paint and good for SEO, but every interaction is a round trip.
- **CSR**: the server sends JavaScript, and the browser fetches JSON and renders. Rich interaction, but a slower first load and harder SEO.
- MAD1 was mostly SSR (Jinja2). MAD2 moves toward CSR (Vue + a Flask API).

### 2. Asynchronous JavaScript fundamentals

- Network speed, the server and the user are outside your control, so you can't block while waiting for them.
- Web APIs (timers, `fetch`, DOM events) run outside the JavaScript thread and queue a callback when done.
- The event loop moves a queued callback onto the stack **only when the stack is empty**.
- **Concurrency** = juggling many tasks over time (JavaScript does this). **Parallelism** = running at the same instant on several cores (Web Workers, or several servers).

### 3. Callbacks, events, and promises

- Callbacks work, but nesting them (the "pyramid of doom") makes error handling and ordering hard.
- A promise settles once (fulfilled or rejected) and its callbacks always run asynchronously.
- `.then` returns a new promise, which is what makes flat chains possible. Return values inside `.then` to pass them along.
- Independent requests: `await Promise.all([a(), b()])` runs them in parallel. Sequential `await`s are slower.
- `Promise.all` fails fast on the first rejection. `allSettled` waits for everything and reports each result.

### 4. Fetch API and Axios

- `fetch` resolves even on 404 and 500. Check `response.ok` and throw yourself.
- With `fetch` you `JSON.stringify` the body and set `Content-Type` yourself. Axios does both for you.
- Axios interceptors are the clean place to attach an `Authorization` token to every request.
- Every data-loading component needs three states: `isLoading`, `error`, and the data itself.

### 5. Vue lifecycle and asynchronous integration

- Order: `beforeCreate` → `created` → `beforeMount` → `mounted` → (`beforeUpdate` → `updated`)* → `beforeDestroy` → `destroyed`.
- `created`: data is ready, no DOM, so start API calls here. `mounted`: the DOM exists, so use it for `$refs`, charts and maps.
- Anything you start yourself (setInterval, `window.addEventListener`, fetch) you must stop yourself in `beforeDestroy`.
- Don't change data in `updated`: it triggers another update, possibly forever.
- Vue 3 renames `beforeDestroy`/`destroyed` to `beforeUnmount`/`unmounted`.
