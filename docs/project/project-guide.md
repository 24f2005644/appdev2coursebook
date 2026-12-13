# Project guide: Flask + Vue 2

A practical companion for building a MAD2-style app: a Flask API backend, a Vue 2 frontend, background jobs and caching. It covers structure, patterns and common pitfalls. It does **not** solve any particular term's project statement.

!!! warning "Academic integrity"
    Use this page to understand *how* the pieces fit together. Your project must be your own work and follow the rules in your course's project document: allowed libraries, whether Vue must come from a CDN, the viva, and so on. If this page and the official instructions disagree, **follow the official instructions**.

!!! objectives "What this page helps you do"
    - Pick a folder layout that keeps backend and frontend apart.
    - Wire login, roles, background jobs and caching without the usual bugs.
    - Prepare for the questions examiners commonly ask about design decisions.

## A typical architecture

```mermaid
flowchart TD
    B[Browser<br/>Vue 2 + Vue Router + Vuex] -- "JSON over HTTP<br/>Authorization: Bearer token" --> F[Flask API]
    F --> DB[(SQLite)]
    F -- "cache get/set" --> R[(Redis)]
    F -- ".delay()" --> R
    R -- tasks --> W[Celery worker]
    BT[Celery Beat<br/>scheduled jobs] --> R
    W --> DB
    W -- "email / chat webhook" --> M[Mail server or webhook]
```

## Folder layout

=== "Vue from a CDN (no build step)"

    ```text
    project/
    ├── backend/
    │   ├── app.py              ← create_app(), registers blueprints
    │   ├── config.py           ← settings read from environment variables
    │   ├── models.py           ← SQLAlchemy models
    │   ├── api/                ← blueprints: auth.py, users.py, items.py ...
    │   ├── tasks.py            ← Celery tasks (jobs, exports, reminders)
    │   └── requirements.txt
    ├── frontend/
    │   ├── index.html          ← loads vue@2, vue-router@3, vuex@3 from CDN
    │   ├── app.js              ← new Vue({ router, store })
    │   ├── router.js
    │   ├── store.js
    │   └── components/         ← one .js file per component (export default {...})
    └── README.md               ← how to run: redis, worker, beat, flask
    ```

    Load components as ES modules (`<script type="module" src="app.js">`) so each component lives in its own file without a bundler.

=== "Vue CLI (build step)"

    ```text
    project/
    ├── backend/                ← same as the CDN layout
    └── frontend/               ← created with `vue create frontend`
        ├── public/index.html
        ├── src/
        │   ├── main.js
        │   ├── App.vue
        │   ├── router/index.js
        │   ├── store/index.js
        │   ├── api/client.js   ← axios instance + token interceptor
        │   ├── views/          ← one per route
        │   └── components/
        └── vue.config.js       ← devServer.proxy → Flask
    ```

## Build it in this order

Each step works on its own before you start the next, so you always have a running app.

- [ ] **Models first.** Draw the ER diagram, write `models.py`, and seed a few rows.
- [ ] **Auth API.** Register and login return a token. Add a decorator that checks roles. Test it with Postman or curl before writing any Vue.
- [ ] **CRUD APIs.** One blueprint per resource, with correct status codes (201, 400, 401, 403, 404).
- [ ] **Vue shell.** Router with login, dashboard and a 404 route, plus a store holding `user` and `token`.
- [ ] **Screens.** One view per role, built from small components. Use the loading, error and data states everywhere.
- [ ] **Background jobs.** Celery + Redis: an on-demand export (task id + polling) and a scheduled reminder (Beat).
- [ ] **Caching.** Cache the busiest read endpoint, and invalidate it on writes.
- [ ] **Polish.** Validation messages, empty states, confirmation before deleting, a README with run steps.

## Patterns that avoid the classic bugs

??? example "Read secrets from the environment"
    ```python
    # config.py
    import os

    class Config:
        SECRET_KEY = os.environ["SECRET_KEY"]
        JWT_SECRET_KEY = os.environ["JWT_SECRET_KEY"]
        SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL", "sqlite:///app.db")
    ```
    Keep a `.env.example` with placeholder values in Git, and add the real `.env` to `.gitignore`.

??? example "Check roles on the server with a decorator"
    ```python
    from functools import wraps
    from flask import jsonify
    from flask_jwt_extended import verify_jwt_in_request, get_jwt

    def role_required(role):
        def wrapper(fn):
            @wraps(fn)
            def inner(*args, **kwargs):
                verify_jwt_in_request()
                if get_jwt().get("role") != role:
                    return jsonify(error="Forbidden"), 403
                return fn(*args, **kwargs)
            return inner
        return wrapper

    @bp.delete("/api/items/<int:item_id>")
    @role_required("admin")
    def delete_item(item_id): ...
    ```
    Put the role into the token with `create_access_token(identity=str(user.id), additional_claims={"role": user.role})`.

??? example "Send the token on every request (Vue)"
    ```javascript
    // api.js: a tiny fetch wrapper used by every component and store action
    export async function api(path, options = {}) {
      const token = localStorage.getItem('token');
      const res = await fetch('/api' + path, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: 'Bearer ' + token } : {}),
          ...(options.headers || {})
        }
      });
      if (res.status === 401) {                // token expired or missing
        localStorage.removeItem('token');
        window.location.hash = '#/login';
      }
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
      return res.status === 204 ? null : res.json();
    }
    ```

??? example "Redirect by role after login (Vue Router 3 guard)"
    ```javascript
    router.beforeEach((to, from, next) => {
      const user = store.state.user;           // set after login
      if (to.meta.requiresAuth && !user) return next({ path: '/login', query: { redirect: to.fullPath } });
      if (to.meta.role && user && user.role !== to.meta.role) return next('/');
      next();
    });
    ```
    This only controls what the user *sees*. Every API route must still check the token and role itself.

## Common mistakes

!!! mistake "Mistakes that cost marks"
    - **Only checking roles in Vue.** Anyone can call the API directly. Enforce roles in Flask.
    - **Committing secrets or `node_modules/`.** Use environment variables and a `.gitignore`.
    - **Doing slow work inside a request.** Exports and emails belong in Celery tasks.
    - **Caching without invalidation.** Users see stale data after an update.
    - **Mixing Vue versions.** `vue@3` with `vue-router@3` (or `vue@2` with Router 4) breaks. See the [cheat sheet](../reference/vue2-vs-vue3.md).
    - **Jinja2 eating `{{ }}`.** If Flask renders your HTML, change Vue's delimiters or serve the frontend as static files.
    - **No README.** The examiner must be able to start Redis, the worker, Beat and Flask from your instructions.

## Questions examiners often ask

Practise answering these about **your own** project in 2–3 sentences each.

??? quiz "Why did you split the app into a Flask API and a Vue frontend instead of Jinja2 pages?"
    Talk about separation of concerns, a reusable JSON API, a richer client-side experience, and the trade-offs: CORS or delimiters, and SEO. See [Week 5](../week5/01_architecture_separation_of_concerns.md).

??? quiz "Where is the logged-in user's state stored, and what happens on page refresh?"
    In Vuex (memory) plus the token in `localStorage`. On refresh, the store is rebuilt from the token, for example by calling `/api/me`. Mention the XSS risk of `localStorage` and how you reduced it. See [Week 6](../week6/01_persistent_storage.md) and [Week 12](../week12/02_frontend_security.md).

??? quiz "Walk me through what happens when the user clicks 'Export CSV'."
    Vue POSTs → Flask calls `.delay()` and returns a task id (202) → the Celery worker builds the file → Vue polls the status endpoint → shows a download link. Explain why you didn't do it inside the request. See [Week 9](../week9/02_async_task_architecture.md).

??? quiz "Which endpoint did you cache, why that one, and how do you avoid stale data?"
    Name a read-heavy endpoint, its TTL, and where you call `delete_memoized` or `cache.delete`. See [Caching in Flask](../week11/10_flask_caching.md).

??? quiz "How are passwords stored? What stops a non-admin from calling an admin API?"
    Hashed with Werkzeug or bcrypt, never in plain text. A role check in a server-side decorator, not only a route guard. See [Week 12](../week12/03_backend_security.md).

??? quiz "Show me a component that receives props and emits an event."
    Know where your props and events are and why you chose them. See [Week 4](../week4/03_vue_components.md).

!!! takeaways "Before you submit"
    - The app starts from a clean clone by following only your README.
    - Every API route validates input and checks the user's role.
    - No secrets in Git, no `node_modules/`, no debug mode in the final run.
    - You can explain every file you wrote.
