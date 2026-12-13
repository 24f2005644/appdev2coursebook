# Fetch API and Axios

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Make GET, POST, PUT and DELETE requests with `fetch`.
    - Parse responses and handle HTTP errors correctly.
    - Use Axios (instances, automatic JSON, interceptors) and compare it with `fetch`.
    - Consume a third-party API from a Vue component using the loading, error and data states.

!!! prereq "Before you start"
    [Promises and `async`/`await`](03_async_patterns_callbacks_events_promises.md) and [JSON](../week2/04_json.md).

!!! question "Start with a problem"
    Your Vue page calls `fetch('/api/courses')` and the course list stays empty. The Network tab shows the API returned **404**, yet your `.catch()` never ran, and no error appeared anywhere.

    `fetch` and Axios treat failures differently. Knowing exactly how is the difference between a clear error message and a silently empty page.

---

## fetch

`fetch` is the browser's built-in way to make HTTP requests (and Node.js's, from version 18). It replaced the older, callback-based `XMLHttpRequest`, and it returns a promise, because a network round trip (DNS lookup, connection, TLS, the server's work, the download) takes an unpredictable time.

It takes two steps to get data:

```javascript
const response = await fetch("/api/courses");   // 1. the response arrives: status and headers
const courses = await response.json();          // 2. the body is read and parsed
```

The first promise resolves as soon as the headers arrive, with a `Response` object. Reading the body is a second asynchronous step:

| Method | Gives you | For |
|---|---|---|
| `response.json()` | A parsed object or array | JSON APIs |
| `response.text()` | A string | Text or HTML |
| `response.blob()` | Binary data | Images and files |
| `response.formData()` | A `FormData` object | Form submissions |

### fetch only fails on network errors

This is the opening problem. `fetch` rejects only when no response arrives at all: the server is down, there's no connection, or the browser blocks the request (CORS). A **404 or 500 is still a response**, so the promise resolves and `.catch` never runs. You have to check yourself:

```javascript
async function loadCourses() {
  const response = await fetch("/api/courses");
  if (!response.ok) {                                   // ok means status 200-299
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}
```

| Response | `fetch` | Axios |
|---|---|---|
| 200 OK | Resolves | Resolves |
| 404, 401, 500… | **Resolves**; `response.ok` is `false` | Rejects with `error.response` |
| Server down, offline, CORS blocked | Rejects with `TypeError` | Rejects; `error.response` is undefined |

!!! mistake "Common mistake: assuming `fetch` rejects on HTTP errors"
    `fetch` rejects only on *network* failures. A `404` or `500` still **resolves**, so you must check `response.ok` yourself. Axios rejects on any status outside 2xx. If you forget `if (!response.ok) throw ...` with `fetch`, your code will try to show an error page as if it were data.

### Other methods

Pass an options object as the second argument:

```javascript
// POST: create
await fetch("/api/courses", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ title: "MAD2", level: "diploma" }),
});

// PUT: replace or update
await fetch("/api/courses/2", {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ title: "Modern Application Development II" }),
});

// DELETE
await fetch("/api/courses/2", { method: "DELETE" });

// give up after 5 seconds
await fetch("/api/report", { signal: AbortSignal.timeout(5000) });
```

## Axios

**Axios** is a widely used HTTP library. Install it with `npm install axios`, or add `<script src="https://cdn.jsdelivr.net/npm/axios/dist/axios.min.js">` to a plain HTML page. It wraps the same requests in a friendlier API:

```javascript
const { data: courses } = await axios.get("/api/courses");          // parsed already
await axios.post("/api/courses", { title: "MAD2", level: "diploma" });   // JSON sent for you
await axios.get("/api/courses", { params: { level: "diploma", page: 2 } });   // builds ?level=…&page=2
```

When a request fails, the error tells you which kind of failure it was:

```javascript
try {
  await axios.get("/api/courses/999");
} catch (error) {
  if (error.response) {
    console.log(error.response.status, error.response.data);   // the server said no: 404 {...}
  } else {
    console.log("No response:", error.message);                // network down, timeout, CORS
  }
}
```

### Instances and interceptors

In a Vue app, create one configured *instance* in its own file and import it everywhere:

```javascript
// src/api.js
import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  timeout: 10000,
});

// before every request: attach the login token
api.interceptors.request.use(config => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// after every response: send the user to log in if the token has expired
api.interceptors.response.use(
  response => response,
  error => {
    if (error.response && error.response.status === 401) {
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;
```

Then a component simply calls `api.get("/courses")`, and the base URL, timeout and token are handled in one place.

### fetch or Axios?

| | `fetch` | Axios |
|---|---|---|
| **Install** | Built in | `npm install axios` (about 14 KB gzipped) |
| **Reading JSON** | `await response.json()` | Already in `response.data` |
| **Sending JSON** | `JSON.stringify` + `Content-Type` header | Pass an object |
| **HTTP errors** | Resolve; check `response.ok` | Reject |
| **Query strings** | Build the URL yourself (`URLSearchParams`) | `params: {...}` |
| **Timeouts and cancelling** | `AbortController`, `AbortSignal.timeout()` | `timeout` option; also accepts a `signal` |
| **Interceptors** | Write your own wrapper function | Built in |
| **Upload progress** | Not available | `onUploadProgress` |

Both are fine. `fetch` needs nothing installed; Axios saves repeated code in a larger app. Many Vue 2 projects, including Vue CLI templates, use Axios. Whichever you pick, put the calls in one module rather than scattering them through components.

## Using an API from a Vue component

A component that loads data has three states: loading, failed, and loaded. Show something sensible for each:

```html
<template>
  <div class="github-card">
    <div v-if="isLoading">Loading GitHub profile...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="user">
      <img :src="user.avatar_url" :alt="user.login" width="80" />
      <h2>{{ user.name }}</h2>
      <p>{{ user.bio }}</p>
      <p>{{ user.public_repos }} public repos · {{ user.followers }} followers</p>
    </div>
  </div>
</template>

<script>
import axios from "axios";

export default {
  data() {
    return { user: null, isLoading: true, error: null };
  },
  async created() {
    try {
      const response = await axios.get("https://api.github.com/users/vuejs");
      this.user = response.data;
    } catch (err) {
      this.error = "Failed to load GitHub profile: " + err.message;
    } finally {
      this.isLoading = false;      // runs on success and failure, so the spinner always stops
    }
  },
};
</script>
```

**Try it: the same component on a plain HTML page** (Vue 2 + Axios from CDNs). Type another GitHub username and press Enter:

``` { .html .runnable title="github-card.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/axios@1.7.9/dist/axios.min.js"></script>
  <style>body { font-family: sans-serif; padding: 1rem; } .error { color: #c62828; }</style>
</head>
<body>
  <div id="app">
    <input v-model.trim="username" @keyup.enter="load" placeholder="GitHub username">
    <button @click="load">Load</button>

    <div v-if="isLoading">Loading GitHub profile...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="user">
      <img :src="user.avatar_url" :alt="user.login" width="80">
      <h2>{{ user.name || user.login }}</h2>
      <p>{{ user.bio }}</p>
      <p>{{ user.public_repos }} public repos · {{ user.followers }} followers</p>
    </div>
  </div>
  <script>
    new Vue({
      el: '#app',
      data: { username: 'vuejs', user: null, isLoading: false, error: null },
      created() { this.load(); },
      methods: {
        async load() {
          this.isLoading = true;
          this.error = null;
          try {
            const response = await axios.get('https://api.github.com/users/' + this.username);
            this.user = response.data;            // axios parses JSON for you
          } catch (err) {
            // axios rejects on 4xx/5xx; fetch would NOT
            this.error = err.response && err.response.status === 404
              ? 'No such user: ' + this.username
              : 'Failed to load GitHub profile: ' + err.message;
            this.user = null;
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

??? info "Deep dive: other free public APIs to practise with"
    A decoupled frontend can be built on APIs someone else runs. These are handy for practice (check each one's rate limits and terms):

    | API | Gives you | Key needed? | Example request |
    |---|---|---|---|
    | GitHub | Users, repositories, issues | No (about 60 requests an hour without one) | `https://api.github.com/users/vuejs/repos?sort=stars&per_page=5` |
    | Hacker News | Top stories and comments | No | `https://hacker-news.firebaseio.com/v0/topstories.json`, then `/v0/item/<id>.json` |
    | Wikipedia | Article search and summaries | No; add `origin=*` for CORS | `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=Vue&format=json&origin=*` |
    | OpenWeatherMap | Current weather and forecasts | Yes, a free key | `https://api.openweathermap.org/data/2.5/weather?q=Chennai&units=metric&appid=KEY` |

    Hacker News shows a common pattern: one request for a list of IDs, then the details for several at once with `Promise.all`:

    ```javascript
    const { data: ids } = await axios.get("https://hacker-news.firebaseio.com/v0/topstories.json");
    const stories = await Promise.all(
      ids.slice(0, 5).map(id =>
        axios.get(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then(r => r.data))
    );
    ```

    Never put a secret API key in frontend code: anyone can read it in DevTools. For APIs that need a private key, call them from your Flask backend instead.

## Summary

!!! takeaways "Remember"
    - `fetch` resolves even on 404 and 500. Check `response.ok` and throw yourself.
    - With `fetch` you `JSON.stringify` the body and set `Content-Type` yourself. Axios does both for you.
    - Axios interceptors are the clean place to attach an `Authorization` token to every request.
    - Every data-loading component needs three states: `isLoading`, `error`, and the data itself.

??? abstract "Recap card"
    | | fetch | Axios |
    |---|---|---|
    | **What** | Built into browsers and Node 18+ | A library: `npm install axios` |
    | **JSON** | Call `await res.json()` yourself | Parsed automatically into `response.data` |
    | **HTTP errors** | Rejects only on network failure; check `res.ok` | Rejects on 4xx and 5xx |
    | **Extras** | Small and standard | Interceptors for adding tokens or handling 401s globally |

    Public APIs such as GitHub, Wikipedia and Hacker News let you build apps without a backend. In Vue, fetch in `created()` and track three states: `isLoading`, `error` and the data.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Write a `fetch` call that POSTs `{ title: 'MAD2' }` as JSON to `/api/courses`, and throws if the status is not 2xx.

    ??? success "Show answer"
        ```javascript
        const res = await fetch('/api/courses', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: 'MAD2' })
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const created = await res.json();
        ```

!!! quiz "Question 2"
    Every request to your Flask API needs `Authorization: Bearer <token>`. What's the Axios way to avoid repeating it?

    ??? success "Show answer"
        Create an instance with `axios.create({ baseURL: '/api' })` and add a request interceptor: `api.interceptors.request.use(cfg => { cfg.headers.Authorization = 'Bearer ' + localStorage.getItem('token'); return cfg; })`.

!!! quiz "Question 3"
    Why is `finally` a good place for `this.isLoading = false`?

    ??? success "Show answer"
        It runs whether the request succeeded or failed, so the spinner can never get stuck.

!!! quiz "Question 4"
    In an Axios `catch` block, `error.response` is `undefined`. What does that tell you, and what message should the user see?

    ??? success "Show answer"
        No response arrived at all: the network is down, the request timed out, or CORS blocked it. Retrying might help, so show something like "Can't reach the server. Check your connection and try again", not "Course not found".
