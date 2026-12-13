# Week 7: Vue Application Architecture

This week develops larger Vue applications using shared state, client-side routing, single-page application architecture, and CLI-based component development.

!!! info "Why this week matters"
    This week turns a page with some Vue on it into a proper single-page application, with shared state (Vuex), multiple views (Vue Router) and a real project structure.

- **Builds on:** [Week 6: Storage, Forms, Components, and Testing](../week6/index.md)
- **Leads to:** [Week 8: Web APIs and Application Integration](../week8/index.md)

## How the topics fit together

```mermaid
flowchart LR
    A0[Why shared state: Flux, one-way flow] --> A[Vuex: state, getters, mutations, actions]
    A --> D["Vue CLI project: main.js, App.vue, router/, store/"]
    B[Routing with Vue Router] --> D
    C[SPA and PWA architecture] --> D
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [State management](01_state_management.md) | ~16 min |
| 2 | [Vuex: state, getters, mutations and actions](02_vuex.md) | ~18 min |
| 3 | [Vue Router](03_vue_router.md) | ~23 min |
| 4 | [Single-page application architecture](04_spa_modern_web_architecture.md) | ~21 min |
| 5 | [Vue CLI and Single File Components](05_vue_cli_single_file_components.md) | ~26 min |

**Total: about 104 minutes** of core reading, plus time to try the examples.


## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. State management

- **UI = f(state)**: the screen is a function of the data, so manage the data and the UI follows.
- Passing props down many levels and events up many levels ("prop drilling") becomes unmanageable as apps grow.
- Flux puts shared state in **one store** that changes only through named, one-way steps: view → action → state → view.
- Shared application state (user, cart) goes in the store. UI state used by one component (an open dropdown) stays local.

### 2. Vuex: state, getters, mutations and actions

- **State**: the data. **Getters**: computed values from it. **Mutations**: the *only* way to change state, and synchronous. **Actions**: async work that then `commit`s a mutation.
- Components `dispatch` actions or `commit` mutations, and read through `mapState`/`mapGetters`.
- Every change goes through a named mutation, so Vue DevTools can show a timeline of changes.
- Vue 3 projects use **Pinia** instead: no mutations, and actions change state directly.

### 3. Vue Router

- `<router-link to="/x">` navigates without a reload. `<router-view>` is where the matched component appears.
- `this.$route` = the current location (params, query). `this.$router` = the navigation methods (`push`, `back`).
- Hash mode (`/#/user/42`) works on any static host. History mode (`/user/42`) needs the server to return `index.html` for unknown paths.
- Reusing a component for `/user/1` → `/user/2` does **not** recreate it. `watch` `$route` to reload data.
- Navigation guards (`beforeEach`) improve the user experience. Real access control belongs on the server.

### 4. Single-page application architecture

- SPA: load once, then fetch JSON and swap views. It feels like an app, but the first load is heavier.
- With SPAs the server usually becomes a **thin JSON API**.
- SPA challenges: SEO (content rendered by JavaScript), the back button and deep links (solved by the router), and page-view analytics.
- PWA = SPA + manifest + service worker + HTTPS → installable, works offline, can receive push messages.
- Web Workers run CPU-heavy JavaScript in a background thread so the UI stays smooth.

### 5. Vue CLI and Single File Components

- CDN setup: great for learning and small widgets. Vue CLI: modules, SFCs, hot reload, optimised builds.
- `main.js` creates the root instance: `new Vue({ router, store, render: h => h(App) }).$mount('#app')`.
- `App.vue` is the shell (navbar + `<router-view>`). `views/` = pages, `components/` = reusable parts.
- `component: () => import('./views/About.vue')` splits a route into its own chunk that loads on demand.
- Prefer **local** registration (`components: { X }`). Use global only for true base components.
