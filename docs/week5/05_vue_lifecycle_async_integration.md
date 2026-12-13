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

## Component Lifecycle Stages & Hooks

### The Mental Model: Birth, Life, and Teardown

Every Vue component instance goes through a predictable **lifecycle** — a series of stages from the moment it is created until the moment it is destroyed. At each stage transition, Vue automatically calls special **lifecycle hook functions** that you can define inside your component to run custom code at the right moment.

Think of it as a component's lifespan:

```mermaid
flowchart LR
    C["Create<br/><small>beforeCreate, created</small>"] --> M["Mount<br/><small>beforeMount, mounted</small>"]
    M --> U["Update<br/><small>beforeUpdate, updated</small>"]
    U -- "every data change" --> U
    U --> D["Destroy<br/><small>beforeDestroy, destroyed</small>"]
    M --> D
```

Vue provides **two hooks per phase** — one called *before* the phase action and one called *after* — giving you precise control over when your code runs relative to Vue's internal work.

---

### Phase 1: Creation — `beforeCreate` & `created`

This is the very first phase. The component instance is being initialized.

```mermaid
flowchart TD
    A["new Vue() or a component is created"] --> B["beforeCreate<br><small>the instance exists; no data, computed, watchers or events yet</small>"]
    B -->|"Vue sets up reactive data, props, computed, methods, watchers, events"| C["created<br><small>reactivity works; this.data and methods usable<br>no DOM yet: no $el, nothing rendered</small>"]
```

#### `beforeCreate`
- Vue instance exists as an empty object
- `data()`, `computed`, `methods`, and `watch` are **not yet initialized**
- Rarely used in practice — almost nothing is accessible
- Used in some advanced plugin systems that need to hook in before reactivity

#### `created`
- Reactive data system is **fully active** — `this.myData`, `this.myMethod()` all work
- API calls can be initiated here (data will exist to store the results)
- The **DOM has not been created** — `this.$el` is `undefined`, `document.querySelector` won't find any component elements
- The recommended hook for initiating data fetching (explained in 5.2)

```js
export default {
    data() {
        return { user: null };
    },

    beforeCreate() {
        // Careful: this.user is undefined here — reactive data not yet initialized
        console.log(this.user);    // undefined
    },

    created() {
        // Right: Reactive data is ready
        console.log(this.user);    // null (the initialized value)
        // Safe to start fetching data here
    }
};
```

---

### Phase 2: Mounting — `beforeMount` & `mounted`

Vue compiles the template and inserts the component's DOM into the page.

```mermaid
flowchart TD
    C["created"] -->|"Vue compiles the template into a virtual DOM tree"| BM["beforeMount<br><small>virtual DOM ready, not yet in the page</small>"]
    BM -->|"Vue creates real elements and inserts them; this.$el points to them"| M["mounted<br><small>the component is on screen<br>this.$el, this.$refs and querySelector work</small>"]
```

#### `beforeMount`
- The template has been compiled but the real DOM is not yet created
- Rarely used in practice
- `this.$el` does not yet exist

#### `mounted`
- The component's DOM is **live in the browser** — fully rendered and visible
- `this.$el` is now the root DOM element
- `this.$refs` (template refs) are accessible
- Required for any code that **needs to interact with the DOM** — charts, canvas, third-party widgets, measuring element dimensions

```js
export default {
    mounted() {
        // Right: DOM exists here
        console.log(this.$el);               // The root DOM element
        console.log(this.$refs.myCanvas);    // A <canvas ref="myCanvas"> element

        // Third-party libraries that require a DOM element
        this.chart = new Chart(this.$refs.myCanvas, { type: 'bar', data: this.chartData });

        // Measuring DOM element dimensions
        console.log(this.$el.offsetWidth);   // Actual rendered width in pixels
    }
};
```

---

### Phase 3: Updating — `beforeUpdate` & `updated`

Whenever reactive data changes, Vue re-renders the component. This phase can repeat **many times** during a component's life.

```mermaid
flowchart TD
    M["mounted"] -->|"a click, an API response or a new prop changes the data"| BU["beforeUpdate<br><small>data has changed; the DOM still shows the old values</small>"]
    BU -->|"Vue diffs the virtual DOM and patches only changed nodes"| U["updated<br><small>the DOM shows the new data<br>don't change data here: it can loop forever</small>"]
    U -.->|"the next change"| BU
```

#### `beforeUpdate`
- Reactive state has changed but the DOM still reflects the **old** values
- Useful for capturing the current scroll position or DOM measurements before a re-render

#### `updated`
- DOM is now synchronized with the new reactive state
- **Do not change reactive data here** — it would trigger another update, creating an infinite loop
- Use `nextTick()` if you need to perform DOM operations after a specific update

```js
export default {
    data() { return { count: 0 }; },

    beforeUpdate() {
        // DOM still shows old count value
        console.log('DOM count:', this.$el.textContent);   // Old value
        console.log('Data count:', this.count);             // New value
    },

    updated() {
        // DOM now reflects the new count
        console.log('DOM updated. New count in DOM:', this.$el.textContent);
        // Careful: DO NOT do: this.count++ — infinite loop!
    }
};
```

---

### Phase 4: Teardown / Destruction — `beforeDestroy` & `destroyed`

When a component is removed from the DOM (e.g., `v-if` becomes `false`, or the user navigates away), Vue tears it down.

> **This course uses Vue 2**: `beforeDestroy` / `destroyed`.
> Vue 3 renamed them to `beforeUnmount` / `unmounted` — see the dropdown below the example.

```mermaid
flowchart TD
    A["mounted / updated"] -->|"v-if becomes false, the route changes, or the parent removes it"| BD["beforeDestroy<br><small>still fully working: watchers, events, children<br>your last chance to clean up</small>"]
    BD -->|"Vue removes its watchers, child components and its own event listeners"| D["destroyed<br><small>torn down; timers and global listeners you added yourself<br>must already be removed in beforeDestroy</small>"]
```

```js
export default {
    data() {
        return { intervalId: null };
    },

    mounted() {
        // Start a timer when component mounts
        this.intervalId = setInterval(() => {
            console.log('Polling server...');
        }, 5000);
    },

    beforeDestroy() {
        // Right: Clean up the timer before the component is destroyed
        clearInterval(this.intervalId);
        console.log('Timer cleared — component being removed');
    }
};
```

??? vue3 "Vue 3 equivalent"
    Only the hook names change. The code inside them is the same.

    ```js
    export default {
        mounted()       { this.intervalId = setInterval(() => console.log('Polling server...'), 5000); },
        beforeUnmount() { clearInterval(this.intervalId); }   // was beforeDestroy
        // unmounted()  { ... }                                // was destroyed
    };
    ```

**Try it — watch every lifecycle hook fire.** Toggle the child on and off, and type into the box to trigger updates:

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
        clearInterval(this.timer);            // Right: cleanup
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

---

### Complete Lifecycle Hook Reference Table

| Hook | Vue 2 Name | Vue 3 Name | DOM Available? | When to Use |
|---|---|---|---|---|
| `beforeCreate` | `beforeCreate` | `beforeCreate` | No | Plugin internals; rarely used |
| `created` | `created` | `created` | No | **Initiate API calls**, set up non-DOM state |
| `beforeMount` | `beforeMount` | `beforeMount` | No | Rarely needed |
| `mounted` | `mounted` | `mounted` | Yes | Access `$el`, `$refs`; init third-party DOM libs (charts, maps) |
| `beforeUpdate` | `beforeUpdate` | `beforeUpdate` | Yes (old) | Read DOM before re-render |
| `updated` | `updated` | `updated` | Yes (new) | Post-render DOM operations (carefully!) |
| `beforeDestroy` | `beforeDestroy` | `beforeUnmount` | Yes | **Cleanup**: clear timers, remove listeners, cancel requests |
| `destroyed` | `destroyed` | `unmounted` | No | Post-teardown logging; rarely needed |

---

## Initiating Async Data Fetching in the Lifecycle

### Where to Trigger API Calls: `created()` vs `mounted()`

This is one of the most common practical questions when building Vue components that fetch data.

---

### Why `created()` Is Preferred for Pure Data Fetching

```js
export default {
    data() {
        return {
            posts: [],
            isLoading: true,
            error: null
        };
    },

    async created() {
        // Right: Preferred: API call starts as early as possible
        // Reactive data (this.posts, this.isLoading) is already available
        // DOM doesn't need to exist for a network request
        try {
            const response = await axios.get('/api/posts');
            this.posts = response.data;
        } catch (err) {
            this.error = err.message;
        } finally {
            this.isLoading = false;
        }
    }
};
```

**Why `created()` is better for data fetching:**
- `created()` fires **before** the component is mounted to the DOM
- The network request starts sooner → data arrives sooner → the user waits less
- By the time Vue has finished mounting the component to the DOM, the API request is already in flight (or even complete for fast APIs)
- The reactive data system (`this.posts`, `this.isLoading`) is fully ready — no DOM is needed to store data

```
Timeline with created():
t=0ms  created() fires → axios.get() starts (request in-flight)
t=2ms  mounted() fires → DOM is inserted, shows "Loading..."
t=150ms API response arrives → this.posts updated → Vue re-renders → user sees data

Timeline with mounted():
t=0ms  created() fires → (nothing happens)
t=2ms  mounted() fires → DOM inserted, shows "Loading..." → axios.get() starts (request in-flight)
t=154ms API response arrives → user sees data
(~4ms slower — small here, but matters for slow network conditions)
```

---

### When `mounted()` Is Required

Some code **must** run in `mounted()` because it requires the DOM to exist:

```js
export default {
    data() { return { chartData: null }; },

    async created() {
        // Right: Data fetching starts here (doesn't need DOM)
        const response = await axios.get('/api/chart-data');
        this.chartData = response.data;
    },

    mounted() {
        // Right: Chart initialization MUST be here — needs a real canvas DOM element
        this.chart = new Chart(this.$refs.myChart, {
            type: 'line',
            data: this.chartData
        });

        // Right: Measuring element width — needs real rendered DOM
        console.log('Component width:', this.$el.offsetWidth);

        // Right: Third-party map library — needs a real div to attach to
        this.map = L.map(this.$refs.mapContainer).setView([19.0760, 72.8777], 13);
    }
};
```

| Scenario | Use `created()` | Use `mounted()` |
|---|---|---|
| Fetching API data to store in `data()` | Yes | Unnecessarily late |
| Initializing a chart (Chart.js, D3) | DOM not ready | Yes |
| Accessing `this.$refs.myElement` | Refs don't exist | Yes |
| Starting a `setInterval` for polling | Works | Also works |
| Measuring element dimensions (`offsetWidth`) | No DOM | Yes |
| Setting up a WebSocket connection | Works | Also works |

---

### Managing UI Async States: The 3-State Pattern

Whenever an async operation is in progress, the UI must communicate status to the user. The standard Vue pattern uses **three reactive data properties**:

```js
data() {
    return {
        data: null,        // Holds the result when fetch succeeds
        isLoading: true,   // true while the request is in-flight
        error: null        // Holds the error message if fetch fails
    };
}
```

These map to **three distinct UI states**:

```html
<template>
  <div>
    <!-- State 1: Loading -->
    <div v-if="isLoading" class="spinner">
      Loading articles...
    </div>

    <!-- State 2: Error -->
    <div v-else-if="error" class="error-banner">
      {{ error }}
      <button @click="retry">Try Again</button>
    </div>

    <!-- State 3: Data ready -->
    <div v-else>
      <article v-for="post in posts" :key="post.id">
        <h2>{{ post.title }}</h2>
        <p>{{ post.body }}</p>
      </article>
    </div>
  </div>
</template>
```

The `finally` block is critical — it ensures `isLoading` becomes `false` whether the request succeeded or failed:

```js
async created() {
    // isLoading starts as true
    try {
        const res = await axios.get('/api/posts');
        this.posts = res.data;      // Success → populate data
    } catch (err) {
        this.error = err.message;   // Failure → store error message
    } finally {
        this.isLoading = false;     // Always runs → hide spinner
    }
}
```

```
State Machine:
  [isLoading=true, data=null, error=null]   ← Initial / Loading
          │
          ├── Success ──► [isLoading=false, data=[...], error=null]   ← Show data
          │
          └── Failure ──► [isLoading=false, data=null, error="..."]   ← Show error
```

---

## Lifecycle Cleanup & Preventing Memory Leaks

### Why Cleanup Matters

When a component is **destroyed** (e.g., the user navigates to a different page via Vue Router, or a `v-if` removes it), Vue automatically cleans up:
- Its own watchers
- Its own event listeners (registered via `v-on` / `@`)
- Its child component instances

However, Vue **does NOT automatically clean up** things you set up manually:
- `setInterval()` / `setTimeout()` timers
- Global `window` or `document` event listeners
- Pending `fetch()` / `axios` requests
- WebSocket connections

If these are not cleaned up, they continue running after the component is gone — leaking memory and potentially causing errors when their callbacks try to update `this.someData` on a component instance that no longer exists.

---

### Cleanup 1: Clearing Intervals and Timeouts

```js
export default {
    data() {
        return {
            livePrice: null,
            pollInterval: null
        };
    },

    mounted() {
        // Start polling every 5 seconds
        this.pollInterval = setInterval(async () => {
            const res = await axios.get('/api/stock-price');
            this.livePrice = res.data.price;   // Careful: If component unmounts during fetch,
                                                //    this line runs on a dead instance!
        }, 5000);
    },

    beforeDestroy() {   // Vue 3: beforeUnmount()
        // Right: Stop the interval — no more callbacks will fire
        clearInterval(this.pollInterval);
    }
};
```

---

### Cleanup 2: Removing Global Event Listeners

Vue's `v-on` / `@` directive automatically removes listeners when the component unmounts. But `window.addEventListener()` and `document.addEventListener()` are **not managed by Vue** — they must be removed manually.

```js
export default {
    methods: {
        handleResize() {
            this.windowWidth = window.innerWidth;
        },
        handleKeydown(event) {
            if (event.key === 'Escape') this.closeModal();
        }
    },

    mounted() {
        // Careful: These are global — Vue doesn't know about them
        window.addEventListener('resize', this.handleResize);
        document.addEventListener('keydown', this.handleKeydown);
    },

    beforeDestroy() {
        // Right: Must remove manually — using the EXACT same function reference
        window.removeEventListener('resize', this.handleResize);
        document.removeEventListener('keydown', this.handleKeydown);
    }
};
```

> **Critical**: `removeEventListener` requires the **exact same function reference** used in `addEventListener`. This is why the handler is defined as a named `method` rather than an inline arrow function — anonymous functions cannot be removed.

---

### Cleanup 3: Canceling Pending HTTP Requests

If a component is unmounted while an HTTP request is still in-flight, the response may arrive after the component is gone. The callback will then try to mutate data on a dead component instance, causing Vue warnings and potential memory leaks.

The solution is to **cancel the request** during teardown.

#### Canceling `fetch()` with `AbortController`

```js
export default {
    data() {
        return { results: [], controller: null };
    },

    async created() {
        // Create an AbortController and store it
        this.controller = new AbortController();

        try {
            const response = await fetch('/api/large-dataset', {
                signal: this.controller.signal    // Link the fetch to the controller
            });

            if (!response.ok) throw new Error('Request failed');
            this.results = await response.json();
        } catch (err) {
            if (err.name === 'AbortError') {
                console.log('Fetch was cancelled — component unmounted');
                // Don't treat a deliberate abort as an error
            } else {
                console.error('Fetch error:', err);
            }
        }
    },

    beforeDestroy() {
        // Right: Cancel the in-flight fetch request
        if (this.controller) {
            this.controller.abort();
        }
    }
};
```

#### Canceling `axios` with `AbortSignal` (Axios 0.22+)

```js
import axios from 'axios';

export default {
    data() {
        return { data: null, controller: null };
    },

    async created() {
        this.controller = new AbortController();

        try {
            const response = await axios.get('/api/data', {
                signal: this.controller.signal    // Axios also accepts AbortSignal
            });
            this.data = response.data;
        } catch (err) {
            if (axios.isCancel(err) || err.name === 'AbortError') {
                console.log('Request cancelled');
            } else {
                console.error('Request failed:', err.message);
            }
        }
    },

    beforeDestroy() {
        // Right: Cancel the in-flight axios request
        if (this.controller) {
            this.controller.abort();
        }
    }
};
```

---

### Complete Component: All Cleanup Patterns Together

```js
export default {
    data() {
        return {
            posts: [],
            isLoading: true,
            error: null,
            windowWidth: window.innerWidth,
            pollIntervalId: null,
            abortController: null
        };
    },

    async created() {
        // Set up AbortController for the initial fetch
        this.abortController = new AbortController();

        try {
            const res = await axios.get('/api/posts', {
                signal: this.abortController.signal
            });
            this.posts = res.data;
        } catch (err) {
            if (err.name !== 'AbortError') {
                this.error = err.message;
            }
        } finally {
            this.isLoading = false;
        }
    },

    mounted() {
        // Global event listener
        window.addEventListener('resize', this.handleResize);

        // Polling interval
        this.pollIntervalId = setInterval(this.refreshPosts, 30000);
    },

    methods: {
        handleResize() {
            this.windowWidth = window.innerWidth;
        },
        async refreshPosts() {
            const res = await axios.get('/api/posts');
            this.posts = res.data;
        }
    },

    beforeDestroy() {
        // Right: Cancel any in-flight request
        this.abortController?.abort();

        // Right: Remove global event listener
        window.removeEventListener('resize', this.handleResize);

        // Right: Clear the polling interval
        clearInterval(this.pollIntervalId);
    }
};
```

---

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
        Start the API call in `created` (or `mounted`). Create the chart in `mounted`, because `this.$refs.chart` doesn't exist before then. If the data arrives later, update the chart when it does, for example in a `watch`.

!!! quiz "Question 2"
    A component starts `setInterval(this.poll, 5000)` in `mounted`. The user navigates away and back 10 times. What happens if you never clear it?

    ??? success "Show answer"
        You end up with 10 intervals still running, each polling the server and updating dead component instances: a memory leak and wasted requests. Clear it in `beforeDestroy` with `clearInterval(this.timer)`.

!!! quiz "Question 3"
    Why can't you read `this.$el` in `created`?

    ??? success "Show answer"
        The template hasn't been rendered into DOM yet. `$el` is set during mounting, so it's first available in `mounted`.
