# Glossary

Short definitions of the terms used across the course, in plain words. Each term links to the page that explains it in depth. Use your browser's find (++ctrl+f++) or the site search to jump to a term.

## JavaScript and the browser

Callback
:   A function passed to another function, to be called later, for example when a timer ends or data arrives. See [Callbacks, events, and promises](../week5/03_async_patterns_callbacks_events_promises.md).

Closure
:   A function that remembers the variables from the place where it was created, even after that outer function has returned. See [Functions and execution patterns](../week1/12_functions_execution_patterns.md).

DOM (Document Object Model)
:   The browser's tree of objects that represents the HTML page. JavaScript changes the page by changing the DOM. See [The DOM and interactivity](../week1/13_dom_and_interactivity.md).

Event loop
:   The mechanism that lets single-threaded JavaScript handle asynchronous work. It runs queued callbacks only after the current code has finished. See [Asynchrony and the JavaScript runtime](../week2/03_asynchrony_and_runtime.md).

Hoisting
:   JavaScript moves declarations to the top of their scope before running code. `var` is hoisted as `undefined`. `let`/`const` are hoisted but can't be used before their line (the "temporal dead zone"). See [Variables, declarations, and scoping](../week1/10_variables_declarations_scoping.md).

JSON
:   JavaScript Object Notation, a text format for data. It's what Flask APIs send and Vue apps receive. See [JSON](../week2/04_json.md).

Promise
:   An object that stands for a value that will arrive later. It is *pending*, then either *fulfilled* or *rejected*. `async`/`await` is a nicer syntax for working with promises. See [Asynchronous JavaScript fundamentals](../week5/02_asynchronous_javascript_fundamentals.md).

Type coercion
:   JavaScript automatically converting a value to another type, for example `'5' * 2 === 10`. This is why `===` is preferred over `==`. See [Operators, comparisons, and coercion](../week1/09_operators_comparisons_coercion.md).

## Frontend and Vue

Component
:   A reusable, self-contained piece of UI with its own template, data and behaviour, for example `<course-card>`. See [Vue components](../week4/03_vue_components.md).

Computed property
:   A value derived from other data, which Vue caches until one of its inputs changes. Use it instead of putting logic in the template. See [The ViewModel pattern and Vue](../week4/02_viewmodel_and_vue.md).

Declarative rendering
:   You describe *what* the UI should look like for the current state, and Vue works out *how* to update the DOM. The opposite is imperative code like `document.getElementById(...).innerText = ...`. See [Declarative rendering](../week4/01_declarative_rendering.md).

Directive
:   A special `v-` attribute in a Vue template, such as `v-if`, `v-for`, `v-model`, `v-bind` (`:`) or `v-on` (`@`). See [Declarative rendering](../week4/01_declarative_rendering.md).

Emit (`$emit`)
:   How a child component sends an event *up* to its parent. Data goes down through props, and events go up through emit. See [Vue components](../week4/03_vue_components.md).

Lifecycle hook
:   A function Vue calls at a set moment in a component's life: `created`, `mounted`, `updated`, `beforeDestroy`, `destroyed`. See [Vue lifecycle](../week5/05_vue_lifecycle_async_integration.md).

MVVM (Model–View–ViewModel)
:   A pattern where a ViewModel holds UI state and keeps the View in sync automatically. In Vue, the component's `data`/`computed` is the ViewModel. See [The ViewModel pattern and Vue](../week4/02_viewmodel_and_vue.md).

Prop
:   A value a parent passes *down* into a child component. The child must treat it as read-only. See [Vue components](../week4/03_vue_components.md).

Reactivity
:   Vue automatically re-rendering the parts of the page that depend on a piece of data when that data changes. See [Reactivity under the hood](../week4/05_reactivity_under_the_hood.md).

SFC (Single File Component)
:   A `.vue` file holding a component's `<template>`, `<script>` and `<style>` together. It needs a build tool such as Vue CLI. See [Single File Components](../week6/03_sfc_components.md).

Slot
:   A placeholder inside a component that the parent fills with its own content. See [Vue components](../week4/04_templates_render_functions_and_slots.md#component-slots).

SPA (Single-Page Application)
:   An app that loads one HTML page and then swaps views with JavaScript, without full page reloads. See [Single-page application architecture](../week7/04_spa_modern_web_architecture.md).

State
:   All the data that describes what your app looks like right now: who is logged in, what is in the cart, which tab is open. See [Understanding state](../week3/03_understanding_state.md).

Virtual DOM
:   A lightweight JavaScript copy of the DOM. Vue compares the old and new copies and updates only what changed in the real DOM. See [Declarative rendering](../week4/01_declarative_rendering.md).

Vue Router
:   Vue's official library for mapping URLs to components in an SPA. The course uses Vue Router 3. See [Vue Router](../week7/03_vue_router.md).

Vuex
:   Vue 2's official store for state shared by many components. It has **state**, **getters**, **mutations** (synchronous changes) and **actions** (async work that commits mutations). See [Vuex](../week7/02_vuex.md).

## APIs and backends

CORS (Cross-Origin Resource Sharing)
:   Browser rules that block a page from reading responses from another origin unless that server allows it with headers. This matters when Vue (`localhost:8080`) calls Flask (`localhost:5000`). See [Vue and Flask integration](../week8/05_vue_flask_integration.md).

GraphQL
:   An API style where the client sends a query naming exactly the fields it wants, through a single endpoint. See [Problems with REST and GraphQL](../week8/02_rest_problems_graphql.md).

Idempotent
:   An operation that has the same effect whether you do it once or many times. `GET`, `PUT` and `DELETE` should be idempotent, while `POST` is not. See [Web API design with REST](../week8/01_web_api_design_rest.md).

JAMstack
:   JavaScript + APIs + Markup: prebuilt static pages served from a CDN, with dynamic parts loaded through APIs. See [JAMstack architecture](../week8/04_jamstack_architecture.md).

JWT (JSON Web Token)
:   A signed token the server gives after login. The client sends it in the `Authorization: Bearer ...` header with each request. See [Vue and Flask integration](../week8/06_authentication.md#authentication-session-handling).

REST
:   An API style built around resources (URLs) and HTTP methods (`GET`, `POST`, `PUT`, `DELETE`), with each request carrying everything needed (stateless). See [Web API design with REST](../week8/01_web_api_design_rest.md).

## Asynchronous tasks and messaging

Broker
:   The middleman that holds messages or tasks until a worker takes them, for example Redis or RabbitMQ. See [Distributed messaging](../week9/03_distributed_messaging.md).

Celery
:   A Python library for running tasks in the background (emails, reports, scheduled jobs) outside the request–response cycle. See [Celery](../week9/05_celery.md).

Celery Beat
:   Celery's scheduler, which puts tasks on the queue at fixed times (like cron). See [Celery](../week9/05_celery.md).

Long polling
:   The client makes a request and the server holds it open until there is new data, then the client immediately asks again. See [Polling and long polling](../week10/07_client_update_strategies_polling_and_long_polling.md).

Message queue
:   A buffer where producers put messages and consumers take them later, so the two don't need to run at the same time. See [Inter-service messaging](../week10/01_inter_service_messaging_and_message_queues_recap.md).

Polling
:   The client repeatedly asks the server "anything new?" at a fixed interval. See [Polling and long polling](../week10/07_client_update_strategies_polling_and_long_polling.md).

SSE (Server-Sent Events)
:   A one-way stream from server to browser over plain HTTP, using the browser's `EventSource`. See [Server-Sent Events](../week10/08_server_sent_events_sse.md).

Webhook
:   An HTTP callback: when something happens, one server sends a `POST` to a URL you registered. Think of it as "don't call us, we'll call you". See [Webhooks](../week10/03_webhooks_deep_dive.md).

WebSocket
:   A persistent, two-way connection between browser and server, used for chat, games and live dashboards. See [Server-Sent Events](../week10/08_server_sent_events_sse.md).

Worker
:   A separate process that takes tasks from the queue and runs them. See [Task queue mechanics](../week9/04_task_queue_mechanics.md).

WSGI / ASGI
:   Interfaces between Python web apps and web servers. WSGI (Flask, Gunicorn) is synchronous, while ASGI supports async and WebSockets. See [Web servers and concurrency](../week9/01_web_servers_concurrency.md).

## Performance and scaling

Cache
:   A fast store of previously computed results, so they don't have to be computed again. The hard part is **invalidation**: knowing when a cached value is stale. See [Caching](../week11/09_caching.md) and [Caching in Flask](../week11/10_flask_caching.md).

CDN (Content Delivery Network)
:   Servers around the world that keep copies of your static files close to users. See [Scaling](../week11/05_scaling.md).

Horizontal vs vertical scaling
:   *Horizontal*: add more machines. *Vertical*: make one machine bigger. See [Scaling](../week11/05_scaling.md).

Latency vs throughput
:   *Latency*: how long one request takes. *Throughput*: how many requests are handled per second. See [Performance fundamentals](../week11/01_performance.md).

Load balancer
:   Spreads incoming requests across several servers. See [Server architecture](../week11/07_server_architecture.md).

Reverse proxy
:   A server (such as Nginx) that sits in front of your app servers and handles caching, SSL and routing. See [Components of an application](../week11/06_components_of_an_app.md).

TTL (Time To Live)
:   How long a cached value is kept before it expires. See [Caching](../week11/09_caching.md) and [Caching in Flask](../week11/10_flask_caching.md).

## Security and privacy

CSRF (Cross-Site Request Forgery)
:   Tricking a logged-in user's browser into sending an unwanted request to your site. Defended with CSRF tokens and `SameSite` cookies. See [Frontend security](../week12/02_frontend_security.md).

Hashing (passwords)
:   A one-way transformation used to store passwords. Use slow, salted algorithms such as bcrypt, never plain text. See [Backend security](../week12/03_backend_security.md).

SQL injection
:   Getting user input executed as part of a database query. Prevented with parameterised queries or an ORM. See [Backend security](../week12/03_backend_security.md).

XSS (Cross-Site Scripting)
:   Injecting script into a page that other users view. Vue's `{{ }}` escapes HTML by default, while `v-html` does not. See [Frontend security](../week12/02_frontend_security.md).
