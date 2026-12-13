# Build along: one app, week by week

Concepts stick better when you see them in one growing app instead of separate snippets. This page builds a small **Library app** step by step, adding one week's ideas at each stage. Stages 1–5 run right here in the book. Stages 6–9 add the Flask backend.

!!! objectives "What you'll build"
    A library catalogue where users can browse books, mark favourites, open a book's own page, log in, export the catalogue in the background, and get fast cached responses. Every stage links back to the week that explains it.

!!! info "How to use this page"
    Read the week first, then come here and run that stage. Before opening the next stage, try changing something yourself. Each stage lists a small challenge.

```mermaid
flowchart TD
    subgraph Frontend["Frontend: runs in this book"]
        direction LR
        S1["1 · Vue basics<br/>(Week 4)"] --> S2["2 · Components<br/>(Week 4)"] --> S3["3 · Load from an API<br/>(Week 5)"] --> S4["4 · Storage + forms<br/>(Week 6)"] --> S5["5 · Vuex + Router<br/>(Week 7)"]
    end
    subgraph Backend["Backend: needs Flask + Redis"]
        direction LR
        S6["6 · Flask API + JWT<br/>(Week 8)"] --> S7["7 · Celery export<br/>(Week 9)"] --> S8["8 · Task status polling<br/>(Week 10)"] --> S9["9 · Caching<br/>(Week 11)"]
    end
    Frontend --> Backend
```

---

## Stage 1 — Vue basics (Week 4)

**Concepts:** `new Vue`, `data`, `computed`, `v-for` with `:key`, `v-model`, `v-if`, `@submit.prevent`. See [Declarative rendering](../week4/01_declarative_rendering.md) and [The ViewModel pattern](../week4/02_viewmodel_and_vue.md).

``` { .html .runnable title="library-stage1.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <style>body { font-family: sans-serif; padding: 1rem; } li { margin: .25rem 0; }</style>
</head>
<body>
  <div id="app">
    <h1>Library ({{ books.length }} books, {{ availableCount }} available)</h1>

    <input v-model="search" placeholder="Search title...">

    <ul>
      <li v-for="book in filteredBooks" :key="book.id">
        <strong>{{ book.title }}</strong> — {{ book.author }}
        <em v-if="!book.available">(checked out)</em>
      </li>
    </ul>
    <p v-if="filteredBooks.length === 0">No books match "{{ search }}".</p>

    <form @submit.prevent="addBook">
      <input v-model.trim="newTitle" placeholder="Title">
      <input v-model.trim="newAuthor" placeholder="Author">
      <button :disabled="!newTitle || !newAuthor">Add book</button>
    </form>
  </div>

  <script>
    new Vue({
      el: '#app',
      data: {
        search: '',
        newTitle: '',
        newAuthor: '',
        nextId: 4,
        books: [
          { id: 1, title: 'Clean Code', author: 'Robert C. Martin', available: true },
          { id: 2, title: 'Eloquent JavaScript', author: 'Marijn Haverbeke', available: false },
          { id: 3, title: 'Flask Web Development', author: 'Miguel Grinberg', available: true }
        ]
      },
      computed: {
        filteredBooks() {
          const q = this.search.toLowerCase();
          return this.books.filter(b => b.title.toLowerCase().includes(q));
        },
        availableCount() {
          return this.books.filter(b => b.available).length;
        }
      },
      methods: {
        addBook() {
          this.books.push({ id: this.nextId++, title: this.newTitle, author: this.newAuthor, available: true });
          this.newTitle = this.newAuthor = '';
        }
      }
    });
  </script>
</body>
</html>
```

!!! tip "Your turn"
    Add a checkbox "Show only available books" that filters the list. *Hint:* add a `data` property, bind it with `v-model`, and use it inside `filteredBooks`.

---

## Stage 2 — Components (Week 4)

**Concepts:** `Vue.component`, props down, `$emit` up, per-instance `data`. See [Vue components](../week4/03_vue_components.md).

The list item becomes a reusable `<book-card>`. The card doesn't change the book itself. It *asks* the parent to, by emitting an event.

``` { .html .runnable title="library-stage2.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <style>
    body { font-family: sans-serif; padding: 1rem; }
    .card { border: 1px solid #ccc; border-radius: 8px; padding: .5rem 1rem; margin: .5rem 0; }
    .out { opacity: .6; }
  </style>
</head>
<body>
  <div id="app">
    <h1>Library</h1>
    <book-card
      v-for="book in books" :key="book.id"
      :book="book"
      @toggle-available="toggle">
    </book-card>
  </div>

  <script>
    Vue.component('book-card', {
      props: { book: { type: Object, required: true } },
      data() { return { showDetails: false }; },     // private to each card
      template: `
        <div class="card" :class="{ out: !book.available }">
          <strong>{{ book.title }}</strong> — {{ book.author }}
          <button @click="showDetails = !showDetails">{{ showDetails ? 'Less' : 'More' }}</button>
          <button @click="$emit('toggle-available', book.id)">
            {{ book.available ? 'Check out' : 'Return' }}
          </button>
          <p v-if="showDetails">Book #{{ book.id }} · {{ book.available ? 'On the shelf' : 'Checked out' }}</p>
        </div>`
    });

    new Vue({
      el: '#app',
      data: {
        books: [
          { id: 1, title: 'Clean Code', author: 'Robert C. Martin', available: true },
          { id: 2, title: 'Eloquent JavaScript', author: 'Marijn Haverbeke', available: false },
          { id: 3, title: 'Flask Web Development', author: 'Miguel Grinberg', available: true }
        ]
      },
      methods: {
        toggle(id) {
          const book = this.books.find(b => b.id === id);
          book.available = !book.available;              // the parent owns the data
        }
      }
    });
  </script>
</body>
</html>
```

!!! tip "Your turn"
    Add a default slot to `book-card` so the parent can put extra content, such as a "⭐ Staff pick" badge, inside one particular card.

---

## Stage 3 — Load from an API (Week 5)

**Concepts:** `async`/`await`, the loading, error and data states, `created`. See [Fetch API and Axios](../week5/04_fetch_api_and_axios.md) and [Vue lifecycle](../week5/05_vue_lifecycle_async_integration.md).

The books now come from a server. So that this runs here without a backend, `api.getBooks()` *pretends* to be a network call. It waits 800 ms and fails 20% of the time, so you can see the error state. In Stage 6 you'll swap it for a real Flask endpoint.

``` { .html .runnable title="library-stage3.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <style>body { font-family: sans-serif; padding: 1rem; } .error { color: #c62828; }</style>
</head>
<body>
  <div id="app">
    <h1>Library</h1>
    <p v-if="isLoading">Loading books...</p>
    <p v-else-if="error" class="error">{{ error }} <button @click="load">Retry</button></p>
    <ul v-else>
      <li v-for="book in books" :key="book.id">{{ book.title }} — {{ book.author }}</li>
    </ul>
  </div>

  <script>
    // Fake API. Later this becomes: fetch('/api/books').then(r => r.json())
    const api = {
      getBooks() {
        return new Promise((resolve, reject) => setTimeout(() => {
          if (Math.random() < 0.2) return reject(new Error('Server error (simulated)'));
          resolve([
            { id: 1, title: 'Clean Code', author: 'Robert C. Martin' },
            { id: 2, title: 'Eloquent JavaScript', author: 'Marijn Haverbeke' },
            { id: 3, title: 'Flask Web Development', author: 'Miguel Grinberg' }
          ]);
        }, 800));
      }
    };

    new Vue({
      el: '#app',
      data: { books: [], isLoading: false, error: null },
      created() { this.load(); },                 // start fetching as early as possible
      methods: {
        async load() {
          this.isLoading = true;
          this.error = null;
          try {
            this.books = await api.getBooks();
          } catch (e) {
            this.error = 'Could not load books: ' + e.message;
          } finally {
            this.isLoading = false;
          }
        }
      }
    });
  </script>
</body>
</html>
```

!!! tip "Your turn"
    Show "Last updated: 10:42:05" under the list, and add a button that reloads the data.

---

## Stage 4 — Storage and form validation (Week 6)

**Concepts:** `localStorage` with a deep `watch`, validation in `computed`, `novalidate`. See [Persistent storage](../week6/01_persistent_storage.md) and [Form validation](../week6/02_form_validation.md).

Favourites now survive a reload, and the "add book" form validates its input. Use **Open in new tab** to see the favourites persist, because the inline preview blocks storage.

``` { .html .runnable title="library-stage4.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <style>body { font-family: sans-serif; padding: 1rem; } .error { color: #c62828; font-size: .85rem; }</style>
</head>
<body>
  <div id="app">
    <h1>Library ({{ favourites.length }} favourites)</h1>
    <ul>
      <li v-for="book in books" :key="book.id">
        <button @click="toggleFav(book.id)">{{ favourites.includes(book.id) ? '★' : '☆' }}</button>
        {{ book.title }} ({{ book.year }})
      </li>
    </ul>

    <h2>Add a book</h2>
    <form @submit.prevent="addBook" novalidate>
      <input v-model.trim="form.title" placeholder="Title">
      <div class="error" v-if="submitted && errors.title">{{ errors.title }}</div>
      <input v-model.number="form.year" placeholder="Year" type="number">
      <div class="error" v-if="submitted && errors.year">{{ errors.year }}</div>
      <button>Add</button>
    </form>
  </div>

  <script>
    function load(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
      catch (e) { return fallback; }                       // blocked or corrupted storage
    }

    new Vue({
      el: '#app',
      data: {
        books: [
          { id: 1, title: 'Clean Code', year: 2008 },
          { id: 2, title: 'Eloquent JavaScript', year: 2011 }
        ],
        favourites: load('favourites', []),
        form: { title: '', year: null },
        submitted: false
      },
      computed: {
        errors() {
          const e = {};
          if (this.form.title.length < 2) e.title = 'Title must be at least 2 characters.';
          const now = new Date().getFullYear();
          if (!Number.isInteger(this.form.year) || this.form.year < 1450 || this.form.year > now)
            e.year = 'Enter a year between 1450 and ' + now + '.';
          return e;
        }
      },
      watch: {
        favourites(v) {
          try { localStorage.setItem('favourites', JSON.stringify(v)); } catch (e) {}
        }
      },
      methods: {
        toggleFav(id) {
          const i = this.favourites.indexOf(id);
          if (i === -1) this.favourites.push(id); else this.favourites.splice(i, 1);
        },
        addBook() {
          this.submitted = true;
          if (Object.keys(this.errors).length) return;
          this.books.push({ id: Date.now(), ...this.form });
          this.form = { title: '', year: null };
          this.submitted = false;
        }
      }
    });
  </script>
</body>
</html>
```

!!! tip "Your turn"
    Why does `favourites` work with a plain `watch`, without `deep: true`? *Answer:* `push` and `splice` are array methods Vue 2 intercepts, and the watcher fires on those mutations. If `favourites` were an object of `{ id: true }`, you'd need `deep: true` and `this.$set`.

---

## Stage 5 — Vuex and Vue Router (Week 7)

**Concepts:** a Vuex store (state, getters, mutations, actions), routes with a `:id` parameter, `<router-link>`, `<router-view>`. See [Vuex](../week7/02_vuex.md) and [Vue Router](../week7/03_vue_router.md).

Now there are two views, the list and a book's own page, and both read from one shared store.

``` { .html .runnable title="library-stage5.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/vuex@3.6.2/dist/vuex.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/vue-router@3.6.5/dist/vue-router.js"></script>
  <style>body { font-family: sans-serif; padding: 1rem; } nav a { margin-right: 1rem; }</style>
</head>
<body>
  <div id="app">
    <nav>
      <router-link to="/">All books</router-link>
      <router-link to="/favourites">Favourites ({{ $store.getters.favouriteCount }})</router-link>
    </nav>
    <p v-if="$store.state.loading">Loading...</p>
    <router-view v-else></router-view>
  </div>

  <script>
    // ---------- Store: the single source of truth ----------
    const store = new Vuex.Store({
      state: { books: [], favourites: [], loading: false },
      getters: {
        bookById: state => id => state.books.find(b => b.id === id),
        favouriteBooks: state => state.books.filter(b => state.favourites.includes(b.id)),
        favouriteCount: state => state.favourites.length
      },
      mutations: {
        SET_BOOKS(state, books) { state.books = books; },
        SET_LOADING(state, v) { state.loading = v; },
        TOGGLE_FAV(state, id) {
          const i = state.favourites.indexOf(id);
          i === -1 ? state.favourites.push(id) : state.favourites.splice(i, 1);
        }
      },
      actions: {
        async loadBooks({ commit }) {
          commit('SET_LOADING', true);
          await new Promise(r => setTimeout(r, 500));   // pretend network call
          commit('SET_BOOKS', [
            { id: 1, title: 'Clean Code', author: 'Robert C. Martin', summary: 'Writing readable, maintainable code.' },
            { id: 2, title: 'Eloquent JavaScript', author: 'Marijn Haverbeke', summary: 'A modern introduction to JavaScript.' },
            { id: 3, title: 'Flask Web Development', author: 'Miguel Grinberg', summary: 'Building web apps with Flask.' }
          ]);
          commit('SET_LOADING', false);
        }
      }
    });

    // ---------- Views ----------
    const BookList = {
      props: ['onlyFavourites'],
      computed: {
        books() { return this.onlyFavourites ? this.$store.getters.favouriteBooks : this.$store.state.books; }
      },
      template: `
        <div>
          <h2>{{ onlyFavourites ? 'Favourites' : 'All books' }}</h2>
          <p v-if="!books.length">Nothing here yet.</p>
          <ul>
            <li v-for="b in books" :key="b.id">
              <router-link :to="'/book/' + b.id">{{ b.title }}</router-link>
              <button @click="$store.commit('TOGGLE_FAV', b.id)">
                {{ $store.state.favourites.includes(b.id) ? '★' : '☆' }}
              </button>
            </li>
          </ul>
        </div>`
    };

    const BookDetail = {
      computed: {
        book() { return this.$store.getters.bookById(Number(this.$route.params.id)); }
      },
      template: `
        <div v-if="book">
          <h2>{{ book.title }}</h2>
          <p><em>{{ book.author }}</em></p>
          <p>{{ book.summary }}</p>
          <button @click="$router.back()">← Back</button>
        </div>
        <p v-else>Book not found.</p>`
    };

    // ---------- Router ----------
    const router = new VueRouter({
      routes: [
        { path: '/', component: BookList },
        { path: '/favourites', component: BookList, props: { onlyFavourites: true } },
        { path: '/book/:id', component: BookDetail },
        { path: '*', redirect: '/' }
      ]
    });

    new Vue({
      el: '#app',
      store,
      router,
      created() { this.$store.dispatch('loadBooks'); }
    });
  </script>
</body>
</html>
```

!!! tip "Your turn"
    `BookDetail` uses a `computed` that reads `$route.params.id`, so moving from `/book/1` to `/book/2` updates automatically. What would break if it copied the book into `data()` in `created()` instead? (See the Vue Router page's self-check.)

---

## Stage 6 — A real Flask API with login (Week 8)

**Concepts:** a JSON REST API, JWT authentication, the CDN Vue page calling Flask from the same origin. See [Web API design](../week8/01_web_api_design_rest.md), [Vue and Flask integration](../week8/05_vue_flask_integration.md) and [Authentication](../week8/06_authentication.md).

```text
library/
├── app.py
├── templates/index.html      ← the Stage 5 page, with fetch() instead of fake data
└── requirements.txt          ← flask, flask-sqlalchemy, flask-jwt-extended
```

```python title="app.py"
import os
from flask import Flask, jsonify, request, render_template
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import (JWTManager, create_access_token,
                                jwt_required, get_jwt_identity)
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///library.db"
app.config["JWT_SECRET_KEY"] = os.environ["JWT_SECRET_KEY"]   # never hard-code secrets
db = SQLAlchemy(app)
jwt = JWTManager(app)


class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)


class Book(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    author = db.Column(db.String(120), nullable=False)

    def to_dict(self):
        return {"id": self.id, "title": self.title, "author": self.author}


@app.get("/")
def index():
    return render_template("index.html")          # serves the Vue (CDN) page


@app.post("/api/login")
def login():
    data = request.get_json() or {}
    user = User.query.filter_by(email=data.get("email")).first()
    if not user or not check_password_hash(user.password_hash, data.get("password", "")):
        return jsonify(error="Invalid email or password"), 401
    return jsonify(token=create_access_token(identity=str(user.id)))


@app.get("/api/books")
def list_books():
    return jsonify([b.to_dict() for b in Book.query.order_by(Book.title)])


@app.post("/api/books")
@jwt_required()                                     # only logged-in users may add
def add_book():
    data = request.get_json() or {}
    if not data.get("title") or not data.get("author"):
        return jsonify(error="title and author are required"), 400   # validate on the server too
    book = Book(title=data["title"], author=data["author"])
    db.session.add(book)
    db.session.commit()
    return jsonify(book.to_dict()), 201


if __name__ == "__main__":
    with app.app_context():
        db.create_all()
    app.run(debug=True)
```

In the Vue page, replace the fake `loadBooks` action and send the token:

```javascript
actions: {
  async loadBooks({ commit }) {
    commit('SET_LOADING', true);
    const res = await fetch('/api/books');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    commit('SET_BOOKS', await res.json());
    commit('SET_LOADING', false);
  },
  async login({ commit }, { email, password }) {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    if (!res.ok) throw new Error('Login failed');
    const { token } = await res.json();
    localStorage.setItem('token', token);
    commit('SET_TOKEN', token);
  },
  async addBook({ dispatch, state }, book) {
    const res = await fetch('/api/books', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + state.token },
      body: JSON.stringify(book)
    });
    if (!res.ok) throw new Error('Could not add book');
    dispatch('loadBooks');
  }
}
```

!!! mistake "Remember the delimiter clash"
    Because `index.html` is rendered by Jinja2, set `delimiters: ['${', '}']` on your root `new Vue({...})` or wrap the Vue markup in `{% raw %}...{% endraw %}`. Templates inside `template:` strings in your JavaScript are not affected.

---

## Stage 7 — Export the catalogue in the background (Week 9)

**Concepts:** Celery task, Redis broker, `.delay()`, task id. See [Celery](../week9/05_celery.md).

Generating a big CSV shouldn't block a request. The route queues the job and returns at once.

```python title="tasks.py"
import csv, os
from celery import Celery

celery = Celery("library",
                broker="redis://localhost:6379/0",
                backend="redis://localhost:6379/1")


@celery.task
def export_books_csv():
    from app import app, Book                  # import inside the task to avoid circular imports
    with app.app_context():                    # the worker needs Flask's app context for the DB
        os.makedirs("exports", exist_ok=True)
        path = f"exports/books-{export_books_csv.request.id}.csv"
        with open(path, "w", newline="") as f:
            writer = csv.writer(f)
            writer.writerow(["id", "title", "author"])
            for b in Book.query.all():
                writer.writerow([b.id, b.title, b.author])
        return path
```

```python title="app.py (additions)"
from tasks import export_books_csv, celery

@app.post("/api/exports")
@jwt_required()
def start_export():
    task = export_books_csv.delay()                       # returns immediately
    return jsonify(task_id=task.id), 202                  # 202 Accepted: work is queued


@app.get("/api/exports/<task_id>")
@jwt_required()
def export_status(task_id):
    result = celery.AsyncResult(task_id)
    return jsonify(state=result.state,                    # PENDING / STARTED / SUCCESS / FAILURE
                   file=result.result if result.successful() else None)


@app.get("/exports/<path:name>")
def download_export(name):
    # A plain <a href> can't send a Bearer token, so this route relies on the
    # hard-to-guess task id in the file name. A real app would use a short-lived
    # signed download link instead.
    return send_from_directory("exports", name, as_attachment=True)
```

(Add `send_from_directory` to the `from flask import ...` line.)

Run three processes in separate terminals: `redis-server`, `celery -A tasks.celery worker --loglevel=info`, and `python app.py`.

---

## Stage 8 — Tell the user when the export is ready (Week 10)

**Concepts:** polling a task-status endpoint, and cleaning up the timer. See [Polling and long polling](../week10/07_client_update_strategies_polling_and_long_polling.md).

```javascript
Vue.component('export-button', {
  data() { return { state: null, file: null, timer: null }; },
  template: `
    <div>
      <button @click="start" :disabled="state === 'PENDING' || state === 'STARTED'">Export CSV</button>
      <span v-if="state && state !== 'SUCCESS'">Export {{ state.toLowerCase() }}...</span>
      <a v-if="file" :href="'/' + file">Download</a>
    </div>`,
  methods: {
    async start() {
      const res = await fetch('/api/exports', { method: 'POST', headers: this.authHeader() });
      const { task_id } = await res.json();
      this.state = 'PENDING';
      this.timer = setInterval(() => this.check(task_id), 2000);   // poll every 2 s
    },
    async check(id) {
      const res = await fetch('/api/exports/' + id, { headers: this.authHeader() });
      const data = await res.json();
      this.state = data.state;
      if (data.state === 'SUCCESS' || data.state === 'FAILURE') {
        clearInterval(this.timer);                                  // stop when finished
        this.file = data.file;
      }
    },
    authHeader() { return { Authorization: 'Bearer ' + localStorage.getItem('token') }; }
  },
  beforeDestroy() { clearInterval(this.timer); }                    // and when the component goes away
});
```

!!! tip "Your turn"
    Swap polling for Server-Sent Events: have Flask stream the task's state, and use `new EventSource(...)` in the component. Which approach puts less load on the server with 100 users?

---

## Stage 9 — Make the book list fast (Week 11)

**Concepts:** Flask-Caching with Redis, and invalidation on write. See [Caching in Flask](../week11/10_flask_caching.md).

```python title="app.py (additions)"
from flask_caching import Cache

cache = Cache(app, config={"CACHE_TYPE": "RedisCache",
                           "CACHE_REDIS_URL": "redis://localhost:6379/2",
                           "CACHE_DEFAULT_TIMEOUT": 300})


@cache.memoize()
def all_books():
    return [b.to_dict() for b in Book.query.order_by(Book.title)]


@app.get("/api/books")
def list_books():
    return jsonify(all_books())                    # served from Redis after the first call


@app.post("/api/books")
@jwt_required()
def add_book():
    ...                                            # validate, add, commit (as in Stage 6)
    cache.delete_memoized(all_books)               # invalidate, or users see a stale list
    return jsonify(book.to_dict()), 201
```

!!! takeaways "What you practised"
    - **Weeks 4–7:** a complete Vue 2 SPA with components, async loading, storage, validation, Vuex and Vue Router, all from a CDN.
    - **Week 8:** replaced fake data with a Flask JSON API protected by JWT.
    - **Weeks 9–10:** moved slow work to Celery and kept the user informed by polling.
    - **Week 11:** cached the hot endpoint and invalidated it on writes.
    - Week 12's security checklist applies to all of it: secrets in environment variables, server-side validation, hashed passwords, and no `v-html` on user data.
