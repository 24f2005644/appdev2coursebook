# Vue and Flask integration

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Choose between embedding Vue in Jinja2 pages and a separate Vue frontend for a Flask API.
    - Solve the `{{ }}` delimiter clash between Vue and Jinja2.
    - Build a Flask JSON API and call it from Vue (dev proxy, CORS).
    - Load data in the lifecycle and cancel requests on teardown.

!!! prereq "Before you start"
    [Fetch API and Axios](../week5/04_fetch_api_and_axios.md), [Vue Router](../week7/03_vue_router.md) and [Web API design with REST](01_web_api_design_rest.md).

!!! question "Start with a problem"
    Your Vue page lives inside a Jinja2 template. Where `{{ student.name }}` should be, the page shows nothing at all, and there is no error in the console.

    Jinja2 rendered it on the server first. This page covers that clash and the other ways to connect Vue to Flask.

---

## Architectural Integration Patterns

There are two fundamentally different ways to use Vue with a Flask backend. Choosing the right pattern depends on the complexity of your project, your team's skill set, and how much interactivity you need.

---

### Pattern A: Embedded / Monolithic Approach

In this pattern, Flask remains the primary server — it renders **Jinja2 HTML templates** that also include Vue.js loaded via a **CDN `<script>` tag**. Vue is used to progressively enhance specific parts of the page without replacing the server-rendering model.

**Architecture:**

```mermaid
flowchart TD
    B["Browser"] -->|"HTTP request"| F["Flask"]
    F -->|"renders a Jinja2 template<br>(HTML + the Vue script from a CDN)"| H["The browser receives full HTML"]
    H --> V["Vue starts in the browser and enhances parts of the page"]
```

**Minimal Example:**

=== "Flask: app.py"

    ```python
    # app.py
    from flask import Flask, render_template, jsonify

    app = Flask(__name__)

    @app.route('/')
    def index():
        # Flask renders the initial page
        return render_template('index.html')

    @app.route('/api/students')
    def get_students():
        students = [
            {"id": 1, "name": "Jane Doe", "gpa": 3.8},
            {"id": 2, "name": "John Smith", "gpa": 3.5},
        ]
        return jsonify(students)
    ```

=== "Vue in the template: templates/index.html"

    ```html
    <!-- templates/index.html — Jinja2 template with Vue embedded -->
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>Student Portal</title>
    </head>
    <body>

      <!-- The element Vue will control -->
      <div id="app">
        <h1>Students</h1>
        <ul>
          <!-- Vue template syntax — note: conflicts with Jinja2! (see below) -->
          <li v-for="student in students" :key="student.id">
            ${ student.name } — GPA: ${ student.gpa }
          </li>
        </ul>
      </div>

      <!-- Vue 2 loaded from CDN — no build step needed -->
      <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
      <script>
        new Vue({
          el: '#app',
          // Change Vue's delimiters so they don't collide with Jinja2's
          delimiters: ['${', '}'],
          data: {
            students: []
          },
          async mounted() {
            const response = await fetch('/api/students');
            this.students = await response.json();
          }
        });
      </script>

    </body>
    </html>
    ```


??? vue3 "Vue 3 equivalent"
    In Vue 3 the delimiters move under `compilerOptions`. The Composition API (`setup`, `ref`, `onMounted`) is common in Vue 3, but the Options API above still works.

    ```html
    <script src="https://unpkg.com/vue@3/dist/vue.global.js"></script>
    <script>
      const { createApp, ref, onMounted } = Vue;

      createApp({
        compilerOptions: { delimiters: ['${', '}'] },   // was: delimiters: [...]
        setup() {
          const students = ref([]);                     // was: data: { students: [] }
          onMounted(async () => {                       // was: mounted()
            const response = await fetch('/api/students');
            students.value = await response.json();     // .value instead of this.
          });
          return { students };
        }
      }).mount('#app');
    </script>
    ```

**Try it without Flask** — the page below uses the same `${ }` delimiters and fetches JSON from a public test API in place of `/api/students`:

``` { .html .runnable title="flask-style-vue.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <style>body { font-family: sans-serif; padding: 1rem; } .error { color: #c62828; }</style>
</head>
<body>
  <div id="app">
    <h1>Students</h1>
    <p v-if="loading">Loading...</p>
    <p v-else-if="error" class="error">${ error }</p>
    <ul v-else>
      <li v-for="student in students" :key="student.id">${ student.name } — ${ student.email }</li>
    </ul>
  </div>
  <script>
    new Vue({
      el: '#app',
      delimiters: ['${', '}'],        // Jinja2 keeps the double braces; Vue uses ${ }
      data: { students: [], loading: true, error: null },
      async mounted() {
        try {
          // In your Flask app this would be: fetch('/api/students')
          const res = await fetch('https://jsonplaceholder.typicode.com/users');
          if (!res.ok) throw new Error('HTTP ' + res.status);
          this.students = await res.json();
        } catch (e) {
          this.error = 'Failed to load students: ' + e.message;
        } finally {
          this.loading = false;
        }
      }
    });
  </script>
</body>
</html>
```

> **The Delimiter Collision Problem**: Both Jinja2 and Vue use `{{ }}` as their template syntax. When Flask renders the Jinja2 template, it processes `{{ }}` first — Vue never sees its own template syntax.
>
> **Fix 1 — Change Vue's delimiters** (shown above): `delimiters: ['${', '}']` (Vue 3: `compilerOptions: { delimiters: [...] }`)
>
> **Fix 2 — Jinja2 raw blocks**: Wrap Vue markup in `{% raw %}...{% endraw %}` so Jinja2 ignores it:
> ```html
> {% raw %}
>   <li v-for="s in students">{{ s.name }}</li>
> {% endraw %}
> ```

**When to use the Embedded Approach:**

| Situation | Reason |
|---|---|
| Existing Flask app you want to add interactivity to | Minimal refactoring — just add Vue to specific pages |
| Simple forms with real-time validation | Vue on one element, Flask handles everything else |
| Server-side rendering is important (SEO, auth) | Flask still controls page rendering and routing |
| Small team / rapid prototyping | No build toolchain to configure |
| Admin dashboards with complex widgets | Mix Flask page structure with Vue-powered data tables, charts |

**Limitations:**
- No hot-module replacement — must refresh the page to see changes
- No access to Vue's component ecosystem (Single File Components)
- No TypeScript support without significant tooling setup
- Jinja2 delimiter collisions require workarounds

---

### Pattern B: Decoupled SPA (Single Page Application) Approach

In this pattern, Vue is a **completely independent project** — built with **Vue CLI** (Vue 2, used in this course) or **Vite** (Vue 3). Flask becomes a **pure JSON REST API backend**. The two projects are entirely separate codebases that communicate only via HTTP requests.

**Architecture:**

```mermaid
flowchart LR
    subgraph dev["Development"]
        B1([Browser]) --> V["Vue dev server<br/>localhost:8080"]
        V -- "proxies /api/*" --> F1["Flask API<br/>localhost:5000"]
    end
    subgraph prod["Production"]
        B2([Browser]) -- "HTML, JS, CSS" --> S["Flask static files or a CDN<br/><small>the built dist/ folder</small>"]
        B2 -- "/api/students" --> F2[Flask API]
    end
```

**Setting up the Vue project (Vue CLI):**

```bash
# Create a new Vue 2 project with Vue CLI
npm install -g @vue/cli
vue create student-frontend      # pick "Default ([Vue 2] babel, eslint)"
cd student-frontend
npm run serve                    # Starts dev server on localhost:8080
```

**Configuring the dev server to proxy API requests to Flask:**

```javascript
// vue.config.js
module.exports = {
  devServer: {
    proxy: {
      // Any request to /api/* during development gets forwarded to Flask
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  }
}
```

??? vue3 "Vue 3 equivalent: Vite"
    ```bash
    npm create vue@latest student-frontend
    cd student-frontend && npm install
    npm run dev          # localhost:5173
    ```

    ```javascript
    // vite.config.js
    import { defineConfig } from 'vite'
    import vue from '@vitejs/plugin-vue'

    export default defineConfig({
      plugins: [vue()],
      server: {
        proxy: { '/api': { target: 'http://localhost:5000', changeOrigin: true } }
      }
    })
    ```

This means during development:
- `fetch('/api/students')` in Vue → the dev server intercepts → forwards to `http://localhost:5000/api/students`
- No CORS issues during development (proxy handles it)
- Vue components can use clean `/api/...` paths without hardcoding `localhost:5000`

**A complete Vue component fetching from Flask:**

```vue
<!-- src/components/StudentList.vue -->
<template>
  <div class="student-list">
    <h1>Students</h1>

    <div v-if="loading" class="spinner">Loading...</div>
    <div v-else-if="error" class="error">{{ error }}</div>

    <ul v-else>
      <li v-for="student in students" :key="student.id" class="student-card">
        <strong>{{ student.name }}</strong>
        <span class="gpa">GPA: {{ student.gpa.toFixed(2) }}</span>
      </li>
    </ul>
  </div>
</template>

<script>
export default {
  name: 'StudentList',
  data() {
    return {
      students: [],
      loading: true,
      error: null
    }
  },
  async mounted() {
    try {
      const response = await fetch('/api/students')
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      this.students = await response.json()
    } catch (e) {
      this.error = `Failed to load students: ${e.message}`
    } finally {
      this.loading = false
    }
  }
}
</script>
```

??? vue3 "Vue 3 equivalent: `<script setup>`"
    ```vue
    <script setup>
    import { ref, onMounted } from 'vue'

    const students = ref([])        // data() properties become refs
    const loading = ref(true)
    const error = ref(null)

    onMounted(async () => {          // mounted() becomes onMounted()
      try {
        const response = await fetch('/api/students')
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        students.value = await response.json()   // .value instead of this.
      } catch (e) {
        error.value = `Failed to load students: ${e.message}`
      } finally {
        loading.value = false
      }
    })
    </script>
    ```

    The `<template>` stays the same: refs are unwrapped automatically there.

**When to use the Decoupled SPA Approach:**

| Situation | Reason |
|---|---|
| Building a rich, highly interactive app | Full access to Vue's component ecosystem |
| Multiple frontends (web + mobile) consuming the same API | Flask API is completely reusable |
| Large team with frontend/backend specialists | Teams work independently, merge via API contract |
| TypeScript + modern tooling required | Full Webpack (Vue CLI) / Vite ecosystem available |
| Complex client-side routing (Vue Router) | SPA routing with dynamic pages |

---

### Pattern A vs. Pattern B: Quick Comparison

| Feature | Embedded (CDN) | Decoupled SPA (Vue CLI / Vite) |
|---|---|---|
| **Setup complexity** | Low (just add `<script>` tag) | Medium (separate project, build tooling) |
| **Vue SFCs (`.vue` files)** | No | Yes |
| **TypeScript** | Limited | Full support |
| **Hot Module Replacement** | No | Yes (instant updates in dev) |
| **Build optimization** | No | Yes (tree shaking, code splitting) |
| **Jinja2 template collision** | Yes (needs workaround) | No (Vue is completely separate) |
| **SEO** | Good (Flask renders HTML) | Needs SSR or prerendering |
| **CORS** | Not needed (same origin) | Needed in production |
| **Best for** | Enhancing existing Flask pages | Greenfield app with rich UI |

---

## Client-Server API Communication

### Flask as a Pure JSON API Backend

In the decoupled pattern, Flask's only job is to receive requests, run logic, and return JSON. It never generates HTML.

**Core Flask patterns for a JSON API:**

```python
from flask import Flask, jsonify, request, abort
from functools import wraps

app = Flask(__name__)

# ─── GET: Return a collection ──────────────────────────────────────────────
@app.route('/api/students', methods=['GET'])
def get_students():
    students = Student.query.all()
    return jsonify([s.to_dict() for s in students])   # 200 OK by default

# ─── GET: Return a single resource ─────────────────────────────────────────
@app.route('/api/students/<int:id>', methods=['GET'])
def get_student(id):
    student = Student.query.get(id)
    if student is None:
        abort(404)                     # Flask sends {"error": "Not Found"} with 404
    return jsonify(student.to_dict())

# ─── POST: Create a resource ───────────────────────────────────────────────
@app.route('/api/students', methods=['POST'])
def create_student():
    data = request.get_json()          # Parse JSON body
    if not data or 'name' not in data:
        abort(400, description="'name' is required")

    student = Student(name=data['name'], email=data.get('email'))
    db.session.add(student)
    db.session.commit()
    return jsonify(student.to_dict()), 201   # 201 Created

# ─── PATCH: Partial update ─────────────────────────────────────────────────
@app.route('/api/students/<int:id>', methods=['PATCH'])
def update_student(id):
    student = Student.query.get_or_404(id)
    data = request.get_json()
    if 'email' in data:
        student.email = data['email']
    if 'gpa' in data:
        student.gpa = data['gpa']
    db.session.commit()
    return jsonify(student.to_dict())

# ─── DELETE: Remove a resource ─────────────────────────────────────────────
@app.route('/api/students/<int:id>', methods=['DELETE'])
def delete_student(id):
    student = Student.query.get_or_404(id)
    db.session.delete(student)
    db.session.commit()
    return jsonify({"success": True, "deleted_id": id})

# ─── Consistent error responses ────────────────────────────────────────────
@app.errorhandler(404)
def not_found(e):
    return jsonify({"error": "Not Found", "message": str(e)}), 404

@app.errorhandler(400)
def bad_request(e):
    return jsonify({"error": "Bad Request", "message": str(e)}), 400
```

**Standard HTTP Status Codes to use:**

| Code | Meaning | When to Use |
|---|---|---|
| `200 OK` | Success | GET, PATCH, DELETE responses |
| `201 Created` | Resource created | POST responses on success |
| `400 Bad Request` | Invalid input | Missing fields, wrong data types |
| `401 Unauthorized` | Not authenticated | No token / expired token |
| `403 Forbidden` | Authenticated but not allowed | Correct token, wrong permissions |
| `404 Not Found` | Resource doesn't exist | `GET /students/999` when 999 doesn't exist |
| `422 Unprocessable Entity` | Validation failed | Correct format but invalid values |
| `500 Internal Server Error` | Server bug | Unhandled exception |

---

### Data Fetching in Vue: `fetch()` vs `axios`

#### Native `fetch()` API

Built into every modern browser — no installation needed.

```javascript
// Basic GET
const response = await fetch('/api/students')
const students = await response.json()

// POST with JSON body
const response = await fetch('/api/students', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Jane Doe', email: 'jane@uni.edu' })
})
const newStudent = await response.json()

// IMPORTANT: fetch() does NOT throw on HTTP error status codes!
// You must check response.ok manually:
if (!response.ok) {
  const err = await response.json()
  throw new Error(err.message || `HTTP ${response.status}`)
}
```

> **`fetch()` gotcha**: Unlike `axios`, native `fetch()` only throws on **network errors** (no internet, server unreachable). A `404` or `500` response is considered "successful" by `fetch()` — you must check `response.ok` yourself.

#### Axios

A third-party HTTP client library with a cleaner, more consistent API.

```bash
npm install axios
```

```javascript
import axios from 'axios'

// GET — auto-parses JSON, throws on error status codes
const { data: students } = await axios.get('/api/students')

// POST
const { data: newStudent } = await axios.post('/api/students', {
  name: 'Jane Doe',
  email: 'jane@uni.edu'
})

// PATCH
const { data: updated } = await axios.patch(`/api/students/${id}`, {
  email: 'new@uni.edu'
})

// DELETE
await axios.delete(`/api/students/${id}`)
```

**Key Axios advantages over `fetch()`:**

| Feature | `fetch()` | `axios` |
|---|---|---|
| Auto JSON parsing | (need `.json()`) | (automatic) |
| Throws on error status | (must check `response.ok`) | (auto throws on 4xx/5xx) |
| Request interceptors | No | (add auth headers globally) |
| Response interceptors | No | (handle errors globally) |
| Request cancellation | (AbortController) | (CancelToken / AbortController) |
| Upload progress | No | Yes |
| Bundle size | 0 KB (native) | ~14 KB gzipped |

**Creating a reusable Axios instance with base URL:**

```javascript
// src/api/client.js
import axios from 'axios'

const apiClient = axios.create({
  baseURL: '/api',                          // All requests prepend /api
  timeout: 10000,                           // 10 second timeout
  headers: { 'Content-Type': 'application/json' }
})

export default apiClient

// Usage in a component:
import apiClient from '@/api/client'
const { data } = await apiClient.get('/students')     // → GET /api/students
const { data } = await apiClient.get('/students/42')  // → GET /api/students/42
```

---

### Lifecycle Hooks for Data Loading

Data is typically fetched in `created()` or `mounted()`, and fetched again with a `watch` when the input changes.

```vue
<script>
import apiClient from '@/api/client'

export default {
  props: ['studentId'],

  data() {
    return { student: null, loading: false, error: null }
  },

  // Fetch on first load
  created() {
    this.loadStudent(this.studentId)
  },

  // Re-fetch if the studentId prop changes (e.g., navigating between students)
  watch: {
    studentId(newId) {
      this.loadStudent(newId)
    }
  },

  methods: {
    async loadStudent(id) {
      this.loading = true
      this.error = null
      try {
        const { data } = await apiClient.get(`/students/${id}`)
        this.student = data
      } catch (e) {
        this.error = (e.response && e.response.data && e.response.data.message) || 'Failed to load student'
      } finally {
        this.loading = false
      }
    }
  }
}
</script>
```

??? vue3 "Vue 3 equivalent: Composition API"
    ```vue
    <script setup>
    import { ref, onMounted, watch } from 'vue'
    import apiClient from '@/api/client'

    const props = defineProps(['studentId'])      // was: props: ['studentId']
    const student = ref(null)
    const loading = ref(false)
    const error = ref(null)

    async function loadStudent(id) {
      loading.value = true
      error.value = null
      try {
        const { data } = await apiClient.get(`/students/${id}`)
        student.value = data
      } catch (e) {
        error.value = e.response?.data?.message || 'Failed to load student'
      } finally {
        loading.value = false
      }
    }

    onMounted(() => loadStudent(props.studentId))                // was: created()
    watch(() => props.studentId, (newId) => loadStudent(newId))  // was: watch: { studentId }
    </script>
    ```

**Lifecycle hook timing:**

| Hook | When it runs | Use it to |
|---|---|---|
| `created()` | Data is reactive; no DOM yet | Start fetching data |
| `beforeMount()` | Just before the DOM is created | Rarely needed; don't touch the DOM |
| `mounted()` | The DOM is ready | Fetch here if you also need the DOM |
| `updated()` | After a re-render caused by changed data or props | Read the new DOM |
| `beforeDestroy()` | Just before the component is removed | Cancel requests, remove listeners |

In Vue 3's Composition API these become `onMounted`, `onUpdated` and `onBeforeUnmount`.

**Cancelling in-flight requests on unmount (best practice):**

```vue
<script>
export default {
  data() {
    return { students: [] }
  },

  async created() {
    this.abortController = new AbortController()   // not in data(): it needn't be reactive
    try {
      const response = await fetch('/api/students', {
        signal: this.abortController.signal   // Attach cancellation signal
      })
      this.students = await response.json()
    } catch (e) {
      if (e.name !== 'AbortError') console.error(e)  // Ignore cancellation errors
    }
  },

  beforeDestroy() {
    // Cancel the request if the component is removed before it completes
    if (this.abortController) this.abortController.abort()
  }
}
</script>
```

??? vue3 "Vue 3 equivalent"
    ```vue
    <script setup>
    import { ref, onMounted, onUnmounted } from 'vue'

    const students = ref([])
    let abortController = null

    onMounted(async () => {
      abortController = new AbortController()
      try {
        const response = await fetch('/api/students', { signal: abortController.signal })
        students.value = await response.json()
      } catch (e) {
        if (e.name !== 'AbortError') console.error(e)
      }
    })

    onUnmounted(() => abortController?.abort())   // was: beforeDestroy()
    </script>
    ```

!!! mistake "Common mistake: hard-coding the API's address"
    `axios.get("http://localhost:5000/api/students")` works on your laptop and breaks everywhere else. Use relative paths such as `/api/students` with the dev-server proxy shown above, or put the base URL in one configured Axios instance (`axios.create({ baseURL: process.env.VUE_APP_API_URL })`), so only one line changes between development and production.

---

## One feature, both sides: adding a student

Most project features are a Flask route and a Vue method that calls it. Here is a complete pair: Flask validates the input and answers **422** with field errors or **201** with the new record; Vue shows whichever came back. Switch between the tabs to see each side.

=== "Flask: app.py"

    ```python
    from flask import Flask, jsonify, request

    app = Flask(__name__)
    students = [{"id": 1, "name": "Asha", "email": "asha@example.com"}]

    @app.post("/api/students")
    def add_student():
        data = request.get_json(silent=True) or {}
        errors = {}
        if not data.get("name", "").strip():
            errors["name"] = "Name is required."
        if "@" not in data.get("email", ""):
            errors["email"] = "Enter a valid email."
        if errors:
            return jsonify(errors=errors), 422          # validation failed

        student = {"id": len(students) + 1, "name": data["name"].strip(), "email": data["email"]}
        students.append(student)
        return jsonify(student), 201                     # created
    ```

=== "Vue: templates/students.html"

    ```html
    <div id="app">
      <form @submit.prevent="save">
        <input v-model="form.name" placeholder="Name">
        <small v-if="errors.name">${ errors.name }</small>

        <input v-model="form.email" placeholder="Email">
        <small v-if="errors.email">${ errors.email }</small>

        <button :disabled="saving">${ saving ? 'Saving…' : 'Add student' }</button>
        <p v-if="errors.form">${ errors.form }</p>
      </form>

      <ul>
        <li v-for="s in students" :key="s.id">${ s.name } — ${ s.email }</li>
      </ul>
    </div>

    <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
    <script>
      new Vue({
        el: '#app',
        delimiters: ['${', '}'],        // Jinja2 already uses double curly braces
        data: {
          form: { name: '', email: '' },
          errors: {},
          saving: false,
          students: []
        },
        methods: {
          async save() {
            this.saving = true;
            this.errors = {};
            try {
              const res = await fetch('/api/students', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(this.form)
              });
              const data = await res.json();
              if (res.status === 422) {          // Flask rejected the input
                this.errors = data.errors;
                return;
              }
              if (!res.ok) throw new Error('Server error ' + res.status);
              this.students.push(data);          // 201: show the new student
              this.form = { name: '', email: '' };
            } catch (e) {
              this.errors = { form: e.message }; // network or server failure
            } finally {
              this.saving = false;
            }
          }
        }
      });
    </script>
    ```

    Flask serves this page with `render_template('students.html')`. The Vue delimiters are changed to `${ }` so Jinja2 leaves them alone, and the comments avoid double braces, which Jinja2 would try to render.

=== "On the wire"

    ```text
    POST /api/students  {"name": "", "email": "ravi"}
    ← 422 {"errors": {"email": "Enter a valid email.", "name": "Name is required."}}

    POST /api/students  {"name": "Ravi", "email": "ravi@example.com"}
    ← 201 {"email": "ravi@example.com", "id": 2, "name": "Ravi"}
    ```

    These are real responses from the Flask code in the first tab.

!!! tip "What to notice"
    - **Status codes carry meaning.** Vue checks `res.status === 422` for validation errors and `res.ok` for success, instead of guessing from the body.
    - **Validate on both sides.** Add simple checks in Vue for instant feedback, but Flask's checks are the ones that protect your data.
    - **Always reset `saving` in `finally`**, or a network error leaves the button disabled forever.

## Summary

!!! takeaways "Remember"
    - **Embedded** (Vue CDN inside Jinja2): simple, same origin, no build. **Decoupled** (Vue CLI app + Flask API): SFCs and routing, but needs CORS and two servers.
    - Fix the clash with `delimiters: ['${', '}']` in Vue 2, or wrap Vue markup in `{% raw %}` in Jinja2.
    - In development, proxy `/api` to Flask (`vue.config.js` → `devServer.proxy`) to avoid CORS problems.
    - Fetch in `created()`, show a loading state, and abort pending requests in `beforeDestroy()`.

**Next:** [Authentication for Vue and Flask](06_authentication.md) adds login and protected routes.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Your Vue (CDN) page inside a Jinja2 template shows nothing where `{{ student.name }}` should be. What happened?

    ??? success "Show answer"
        Jinja2 rendered `{{ student.name }}` on the server first. `student` isn't defined in Flask's context, so it became an empty string before Vue ever saw it. Use `delimiters: ['${', '}']` in Vue, or `{% raw %}...{% endraw %}`.

!!! quiz "Question 2"
    Your Vue dev server (`localhost:8080`) calls `http://localhost:5000/api/students` and the browser reports a CORS error. Give two fixes.

    ??? success "Show answer"
        (1) Call the relative path `/api/students` and proxy it to Flask in `vue.config.js`. (2) Enable CORS on Flask for that origin, for example with `flask-cors`: `CORS(app, origins=['http://localhost:8080'])`.
