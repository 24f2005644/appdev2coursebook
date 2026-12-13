# Vue lifecycle and asynchronous integration

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Name Vue 2's lifecycle hooks in order and say what is available in each.
    - Choose between `created` and `mounted` for loading data.
    - Build the loading, error and data UI pattern.
    - Clean up timers, global listeners and pending requests in `beforeDestroy`.

!!! prereq "Before you start"
    [Vue components](../week4/03_vue_components.md) and [Fetch API and Axios](04_fetch_api_and_axios.md).

!!! question "Start with a problem"
    A dashboard component starts a timer that refreshes data every 5 seconds. The user navigates away and back three times. Now four timers are running, and the console shows errors from components that no longer exist.

    Lifecycle hooks tell you *when* to start work (like fetching) and *when* to clean it up.

---

## The lifecycle

Every component goes through the same stages: it's created, put on the page (*mounted*), updated whenever its data changes, and finally destroyed. At each step Vue calls a **lifecycle hook**, a method you can define to run code at that moment. There are two hooks per stage, one just before and one just after.

```mermaid
flowchart LR
    C["Create<br/><small>beforeCreate, created</small>"] --> M["Mount<br/><small>beforeMount, mounted</small>"]
    M --> U["Update<br/><small>beforeUpdate, updated</small>"]
    U -- "every data change" --> U
    U --> D["Destroy<br/><small>beforeDestroy, destroyed</small>"]
    M --> D
```

=== "Create"

    ```mermaid
    flowchart TD
        A["new Vue() or a component is created"] --> B["beforeCreate<br><small>the instance exists; no data, computed, watchers or events yet</small>"]
        B -->|"Vue sets up reactive data, props, computed, methods, watchers, events"| C["created<br><small>reactivity works; this.data and methods usable<br>no DOM yet: no $el, nothing rendered</small>"]
    ```

=== "Mount"

    ```mermaid
    flowchart TD
        C["created"] -->|"Vue compiles the template into a virtual DOM tree"| BM["beforeMount<br><small>virtual DOM ready, not yet in the page</small>"]
        BM -->|"Vue creates real elements and inserts them; this.$el points to them"| M["mounted<br><small>the component is on screen<br>this.$el, this.$refs and querySelector work</small>"]
    ```

=== "Update"

    ```mermaid
    flowchart TD
        M["mounted"] -->|"a click, an API response or a new prop changes the data"| BU["beforeUpdate<br><small>data has changed; the DOM still shows the old values</small>"]
        BU -->|"Vue diffs the virtual DOM and patches only changed nodes"| U["updated<br><small>the DOM shows the new data<br>don't change data here: it can loop forever</small>"]
        U -.->|"the next change"| BU
    ```

=== "Destroy"

    ```mermaid
    flowchart TD
        A["mounted / updated"] -->|"v-if becomes false, the route changes, or the parent removes it"| BD["beforeDestroy<br><small>still fully working: watchers, events, children<br>your last chance to clean up</small>"]
        BD -->|"Vue removes its watchers, child components and its own event listeners"| D["destroyed<br><small>torn down; timers and global listeners you added yourself<br>must already be removed in beforeDestroy</small>"]
    ```

| Hook | Data ready? | DOM ready? | Use it for |
|---|---|---|---|
| `beforeCreate` | No | No | Almost never; some plugins |
| `created` | Yes | No | **Starting API calls**; setting up non-DOM state |
| `beforeMount` | Yes | No | Rarely needed |
| `mounted` | Yes | Yes | `this.$refs`, charts, maps, measuring elements, focusing an input |
| `beforeUpdate` | Yes (new) | Yes (still old) | Reading the DOM before it changes, such as a scroll position |
| `updated` | Yes | Yes (new) | Reading the new DOM; **never changing data** (it re-triggers an update) |
| `beforeDestroy` | Yes | Yes | **Cleanup**: timers, global listeners, pending requests |
| `destroyed` | — | — | Rarely needed |

```javascript
export default {
  data() { return { user: null }; },
  beforeCreate() { console.log(this.user); },   // undefined: data isn't set up yet
  created()      { console.log(this.user); },   // null: data ready, no DOM
  mounted()      { console.log(this.$el); },    // the component's root element
};
```

??? vue3 "Vue 3 equivalent"
    Only the teardown hooks are renamed; the code inside them is the same.

    ```js
    export default {
        mounted()       { this.intervalId = setInterval(() => console.log('Polling server...'), 5000); },
        beforeUnmount() { clearInterval(this.intervalId); }   // was beforeDestroy
        // unmounted()  { ... }                                // was destroyed
    };
    ```

**Try it: watch every lifecycle hook fire.** Toggle the child on and off, and type into the box to trigger updates:

``` { .html .runnable title="lifecycle.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <style>
    body { font-family: sans-serif; padding: 1rem; }
    .child { border: 1px dashed #42b883; padding: .5rem; margin: .5rem 0; }
    ol { font-family: monospace; font-size: 13px; max-height: 140px; overflow: auto; }
  </style>
</head>
<body>
  <div id="app">
    <button @click="show = !show">{{ show ? 'Remove' : 'Add' }} child</button>
    <button @click="log = []">Clear log</button>
    <lifecycle-demo v-if="show" @hook-fired="log.push($event)"></lifecycle-demo>
    <ol><li v-for="(entry, i) in log" :key="i">{{ entry }}</li></ol>
  </div>
  <script>
    Vue.component('lifecycle-demo', {
      data() { return { text: 'edit me', seconds: 0, timer: null }; },
      template: `
        <div class="child">
          <input v-model="text"> — alive for {{ seconds }}s
        </div>`,
      beforeCreate()  { this.$emit('hook-fired', 'beforeCreate  (no data yet)'); },
      created()       { this.$emit('hook-fired', 'created       (data ready: "' + this.text + '", no DOM)'); },
      beforeMount()   { this.$emit('hook-fired', 'beforeMount'); },
      mounted() {
        this.$emit('hook-fired', 'mounted       (DOM ready: <' + this.$el.tagName.toLowerCase() + '>)');
        this.timer = setInterval(() => this.seconds++, 1000);
      },
      beforeUpdate()  { this.$emit('hook-fired', 'beforeUpdate'); },
      updated()       { this.$emit('hook-fired', 'updated'); },
      beforeDestroy() {
        clearInterval(this.timer);            // cleanup
        this.$emit('hook-fired', 'beforeDestroy (timer cleared)');
      },
      destroyed()     { console.log('destroyed'); }
    });

    new Vue({ el: '#app', data: { show: true, log: [] } });
  </script>
</body>
</html>
```

Notice that `updated` fires every second. Changing `seconds` re-renders the component, which is why heavy work in `updated` is a bad idea.

## Loading data

### created or mounted?

Start requests in `created`. The request doesn't need the DOM, and starting it a little earlier means the data arrives a little sooner: Vue mounts the component, showing your loading state, while the request is already in flight. (Fetching in `mounted` also works; the difference is usually only milliseconds.)

Code that needs real elements must wait for `mounted`: charts and maps that draw into an element, `this.$refs`, and measuring sizes.

When you need both, such as a chart of API data, fetch in `created` and draw once both the data *and* the DOM exist:

```javascript
export default {
  data() { return { points: null }; },
  async created() {
    const response = await axios.get("/api/enrolments-by-month");
    this.points = response.data;
    this.$nextTick(this.drawChart);     // wait until the template has rendered the canvas
  },
  methods: {
    drawChart() {
      this.chart = new Chart(this.$refs.canvas, {
        type: "line",
        data: { labels: this.points.map(p => p.month),
                datasets: [{ label: "Enrolments", data: this.points.map(p => p.count) }] },
      });
    },
  },
  beforeDestroy() {
    if (this.chart) this.chart.destroy();
  },
};
```

### Three states

While a request is in flight, the page must say so; if it fails, it must say that too. Keep three pieces of data:

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Loaded: success
    Loading --> Failed: error
    Failed --> Loading: Try again
```

```html
<template>
  <div>
    <div v-if="isLoading" class="spinner">Loading posts...</div>

    <div v-else-if="error" class="error-banner">
      {{ error }}
      <button @click="load">Try again</button>
    </div>

    <div v-else>
      <article v-for="post in posts" :key="post.id">
        <h2>{{ post.title }}</h2>
      </article>
      <p v-if="posts.length === 0">No posts yet.</p>
    </div>
  </div>
</template>

<script>
import axios from "axios";

export default {
  data() {
    return { posts: [], isLoading: true, error: null };
  },
  created() {
    this.load();
  },
  methods: {
    async load() {
      this.isLoading = true;
      this.error = null;
      try {
        const response = await axios.get("/api/posts");
        this.posts = response.data;
      } catch (err) {
        this.error = "Couldn't load posts: " + err.message;
      } finally {
        this.isLoading = false;        // runs either way, so the spinner always stops
      }
    },
  },
};
</script>
```

Putting the request in a `load` method, rather than directly in `created`, lets the Try again button reuse it.

## Cleaning up

When a component is destroyed (a `v-if` turns false, or the router moves to another page), Vue removes what *it* set up: watchers, `@event` listeners, child components. It knows nothing about what *you* started. Those keep running after the component has gone:

| You started | Stop it with |
|---|---|
| `setInterval` / `setTimeout` | `clearInterval(id)` / `clearTimeout(id)` |
| `window.addEventListener(...)` or `document.addEventListener(...)` | `removeEventListener(...)` with the same function |
| A `fetch` or Axios request still in flight | `abortController.abort()` |
| A WebSocket or `EventSource` | `.close()` |
| A chart or map library instance | Its `destroy()` or `remove()` method |

That's the opening problem: each visit to the dashboard started a new interval, and none were ever cleared. Here is the dashboard done properly:

```javascript
export default {
  data() {
    return { stats: null, isWide: window.innerWidth > 900, timer: null, controller: null };
  },
  created() {
    this.refresh();
  },
  mounted() {
    this.timer = setInterval(this.refresh, 5000);
    window.addEventListener("resize", this.onResize);
  },
  methods: {
    async refresh() {
      if (this.controller) this.controller.abort();         // cancel a slow earlier refresh
      this.controller = new AbortController();
      try {
        const response = await fetch("/api/stats", { signal: this.controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        this.stats = await response.json();
      } catch (err) {
        if (err.name !== "AbortError") console.error(err);  // aborting on purpose isn't an error
      }
    },
    onResize() {
      this.isWide = window.innerWidth > 900;
    },
  },
  beforeDestroy() {
    clearInterval(this.timer);
    window.removeEventListener("resize", this.onResize);
    if (this.controller) this.controller.abort();
  },
};
```

Axios accepts the same signal: `axios.get(url, { signal: this.controller.signal })`. A cancelled Axios request rejects with an error for which `axios.isCancel(err)` is true.

!!! mistake "Common mistake: removing a different function than you added"
    `removeEventListener` only works with the *same function object* that was added:

    ```javascript
    mounted()       { window.addEventListener("resize", () => this.onResize()); },
    beforeDestroy() { window.removeEventListener("resize", () => this.onResize()); }   // removes nothing
    ```

    Each arrow function is a new object, so the listener is never removed. Pass the method itself, `this.onResize`, in both places; Vue binds methods to the component, so it's the same function each time.

## Summary

!!! takeaways "Remember"
    - Order: `beforeCreate` → `created` → `beforeMount` → `mounted` → (`beforeUpdate` → `updated`)* → `beforeDestroy` → `destroyed`.
    - `created`: data is ready, no DOM, so start API calls here. `mounted`: the DOM exists, so use it for `$refs`, charts and maps.
    - Anything you start yourself (setInterval, `window.addEventListener`, fetch) you must stop yourself in `beforeDestroy`.
    - Don't change data in `updated`: it triggers another update, possibly forever.
    - Vue 3 renames `beforeDestroy`/`destroyed` to `beforeUnmount`/`unmounted`.

??? abstract "Recap card"
    | Phase | Hook | What's true | Use it for |
    |---|---|---|---|
    | Create | `beforeCreate` | The instance exists; no reactive data yet | Rarely needed |
    | | `created` | Data ready; no DOM | Starting API calls |
    | Mount | `beforeMount` | Template compiled; not in the page yet | Rarely needed |
    | | `mounted` | DOM in the page; `$el` and `$refs` work | Charts, maps, focusing inputs |
    | Update (repeats) | `beforeUpdate` | Data changed; DOM still old | Reading the old DOM, such as scroll position |
    | | `updated` | DOM patched | Reading the new DOM; never changing data |
    | Destroy | `beforeDestroy` | Still fully working | Clearing timers, removing global listeners, aborting requests |
    | | `destroyed` | Torn down | Rarely needed |

    For data loading, keep three states: `isLoading`, `error` and the data, and show a spinner, an error with a retry button, or the content.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    You need to draw a Chart.js chart into `<canvas ref="chart">` using data from an API. Which hooks do you use?

    ??? success "Show answer"
        Start the API call in `created`. Draw the chart only once the data has arrived *and* the canvas exists, for example with `this.$nextTick(...)` after the data is set, as in the chart example above. `this.$refs.chart` doesn't exist before mounting.

!!! quiz "Question 2"
    A component starts `setInterval(this.poll, 5000)` in `mounted`. The user navigates away and back 10 times. What happens if you never clear it?

    ??? success "Show answer"
        You end up with 10 intervals still running, each polling the server and updating dead component instances: a memory leak and wasted requests. Clear it in `beforeDestroy` with `clearInterval(this.timer)`.

!!! quiz "Question 3"
    Why can't you read `this.$el` in `created`?

    ??? success "Show answer"
        The template hasn't been rendered into DOM yet. `$el` is set during mounting, so it's first available in `mounted`.

!!! quiz "Question 4"
    A search box fires a request on every keystroke. Sometimes an older, slower response arrives last and overwrites newer results. How does an `AbortController` fix this?

    ??? success "Show answer"
        Before each new request, call `abort()` on the previous request's controller. The stale request rejects with an `AbortError` (which you ignore) instead of finishing, so only the latest response can update the results.
