# Vuex: state, getters, mutations and actions

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Create a Vuex 3 store with state, getters, mutations and actions.
    - Explain why mutations must be synchronous and where async code goes.
    - Read the store from components with `mapState` and `mapGetters`.
    - Use Vue DevTools to follow every change to the store.

!!! prereq "Before you start"
    [State management](01_state_management.md): why a shared store, and one-way data flow.

!!! question "Start with a problem"
    The cart now lives in one shared store. Three components can change it, and one day the total is wrong. Which component did it, and when?

    Vuex answers that by allowing changes only through named mutations, which you can watch one by one in DevTools.

---

## Vuex Architecture & Core Building Blocks

**Vuex** is the official, Vue-team-maintained library for centralized state management in Vue.js applications. It adapts the principles of Flux/Redux to work natively with Vue's reactivity system.

### The Big Picture

```mermaid
flowchart LR
    V["Vue components"] -- "dispatch" --> A["Actions<br/><small>async allowed</small>"]
    A -- "commit" --> M["Mutations<br/><small>synchronous only</small>"]
    V -. "commit (simple cases)" .-> M
    M -- "mutate" --> S[("State<br/><small>reactive</small>")]
    S --> G["Getters<br/><small>computed from state</small>"]
    S -- "re-render" --> V
    G -- "re-render" --> V
```

### The Four Core Concepts

| Concept | What it is | Analogy | How you access it |
| :--- | :--- | :--- | :--- |
| **State** | The raw reactive data object | The database | `this.$store.state.count` |
| **Getters** | Computed/derived values from state | Database views / computed columns | `this.$store.getters.evenCount` |
| **Mutations** | Synchronous functions that change state | Database write transactions | `this.$store.commit('mutationName')` |
| **Actions** | Async operations that eventually commit mutations | Database stored procedures with API calls | `this.$store.dispatch('actionName')` |

### The Single State Tree

Vuex uses a **single state tree** — one JavaScript object that is the *only* authoritative representation of all application-level state:

```javascript
// ONE object represents the entire app's global state
const state = {
  currentUser: null,
  products: [],
  cart: {
    items: [],
    couponCode: null
  },
  ui: {
    isLoading: false,
    activeModal: null,
    sidebarOpen: true
  }
};
```

**Benefits:**
- Snapshots of the entire app state at any point in time are trivially simple
- Serializing state to JSON for debugging, bug reports, or time-travel is straightforward
- A single place to look when understanding "what is the app's current situation"

### Local State vs. Global State — When to Use Each

Not everything belongs in the Vuex store. A useful decision rule:

```
Ask: "Do multiple unrelated components need this data?"

YES → Put it in Vuex (global)
  Examples:
  - Authenticated user's profile
  - Shopping cart items
  - List of products fetched from API
  - Global loading indicator
  - Application theme / dark mode preference

NO → Keep it as local component state
  Examples:
  - Whether a dropdown is open in a specific component
  - The current value of a text input before form submit
  - Which accordion panel is expanded
  - A hover state
```

### Basic Vuex Store Setup

```javascript
// store/index.js
import Vue from 'vue'
import Vuex from 'vuex'

Vue.use(Vuex)

const store = new Vuex.Store({

  // ── STATE ──────────────────────────────────────────────────
  state: {
    count: 0,
    user: null,
    products: []
  },

  // ── GETTERS ────────────────────────────────────────────────
  getters: {
    // Like computed properties for the store
    doubleCount(state) {
      return state.count * 2;
    },
    isLoggedIn(state) {
      return state.user !== null;
    },
    expensiveProducts(state) {
      return state.products.filter(p => p.price > 100);
    }
  },

  // ── MUTATIONS ──────────────────────────────────────────────
  mutations: {
    INCREMENT(state) {
      state.count++;
    },
    SET_USER(state, user) {
      state.user = user;
    },
    SET_PRODUCTS(state, products) {
      state.products = products;
    }
  },

  // ── ACTIONS ────────────────────────────────────────────────
  actions: {
    async fetchProducts({ commit }) {
      const res = await fetch('/api/products');
      const data = await res.json();
      commit('SET_PRODUCTS', data);
    }
  }

});

export default store;
```

```javascript
// main.js — inject store into root Vue instance
new Vue({
  store,  // makes this.$store available in every component
  render: h => h(App)
}).$mount('#app')
```

**Try it — the same store with the CDN, no build step.** Two separate components share one counter through Vuex:

``` { .html .runnable title="vuex-cdn.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/vuex@3.6.2/dist/vuex.js"></script>
  <style>body { font-family: sans-serif; padding: 1rem; } .box { border: 1px solid #ccc; padding: .5rem; margin: .5rem 0; }</style>
</head>
<body>
  <div id="app">
    <counter-display></counter-display>
    <counter-buttons></counter-buttons>
    <p><button @click="$store.dispatch('loadUser')">Log in (async action)</button>
       {{ $store.getters.isLoggedIn ? 'Hi, ' + $store.state.user.name : 'Guest' }}</p>
  </div>

  <script>
    // With the CDN, Vuex is available as the global `Vuex`
    const store = new Vuex.Store({
      state: { count: 0, user: null },
      getters: {
        doubleCount: state => state.count * 2,
        isLoggedIn: state => state.user !== null
      },
      mutations: {                         // the ONLY place state changes (synchronous)
        INCREMENT(state) { state.count++; },
        DECREMENT(state) { state.count--; },
        SET_USER(state, user) { state.user = user; }
      },
      actions: {                           // async work, then commit a mutation
        loadUser({ commit }) {
          setTimeout(() => commit('SET_USER', { name: 'Asha' }), 600);
        }
      }
    });

    Vue.component('counter-display', {
      computed: {
        ...Vuex.mapState(['count']),
        ...Vuex.mapGetters(['doubleCount'])
      },
      template: `<div class="box">Count: {{ count }} · Double: {{ doubleCount }}</div>`
    });

    Vue.component('counter-buttons', {
      methods: Vuex.mapMutations(['INCREMENT', 'DECREMENT']),
      template: `<div class="box"><button @click="DECREMENT">−1</button> <button @click="INCREMENT">+1</button></div>`
    });

    new Vue({ el: '#app', store });
  </script>
</body>
</html>
```

??? vue3 "Vue 3 equivalent: Pinia"
    Vue 3 apps usually use **Pinia** instead of Vuex. Vuex 4 also exists for Vue 3, but Pinia is now the official recommendation. Pinia has no mutations: actions change state directly.

    ```javascript
    // stores/counter.js
    import { defineStore } from 'pinia'

    export const useCounterStore = defineStore('counter', {
      state: () => ({ count: 0, user: null, products: [] }),
      getters: {
        doubleCount: (state) => state.count * 2,
        isLoggedIn: (state) => state.user !== null
      },
      actions: {
        increment() { this.count++ },            // no mutations needed
        async fetchProducts() {
          const res = await fetch('/api/products')
          this.products = await res.json()
        }
      }
    })

    // main.js
    import { createApp } from 'vue'
    import { createPinia } from 'pinia'
    createApp(App).use(createPinia()).mount('#app')

    // In a component
    const counter = useCounterStore()
    counter.increment()
    ```

    | Vuex 3 (Vue 2) | Pinia (Vue 3) |
    |---|---|
    | One store with `modules` | Many small stores, each made with `defineStore` |
    | `state`, `getters`, `mutations`, `actions` | `state`, `getters`, `actions` (no mutations) |
    | `this.$store.commit('INCREMENT')` | `store.increment()` |
    | `new Vuex.Store({...})` + `Vue.use(Vuex)` | `createPinia()` + `app.use(pinia)` |

### Accessing Store in Components

```html
<template>
  <div>
    <p>Count: {{ count }}</p>
    <p>Double: {{ doubleCount }}</p>
    <p>Status: {{ isLoggedIn ? 'Logged In' : 'Guest' }}</p>
    <button @click="increment">+1</button>
  </div>
</template>

<script>
export default {
  computed: {
    // Access state
    count()       { return this.$store.state.count; },
    // Access getters
    doubleCount() { return this.$store.getters.doubleCount; },
    isLoggedIn()  { return this.$store.getters.isLoggedIn; }
  },
  methods: {
    increment() {
      this.$store.commit('INCREMENT');
    }
  }
};
</script>
```

---

## Vuex Mutations & Synchronous State Changes

### The Golden Rule of Mutations

> **Mutations are the ONLY place in Vuex where state is allowed to be modified.**
> **Mutations MUST always be synchronous.**

These two rules together are what make Vuex's time-travel debugging possible.

### Why Mutations Must Be Synchronous

When Vue Devtools logs a mutation, it captures:
- The mutation's name
- The payload passed to it
- A **snapshot of the state before** the mutation ran
- A **snapshot of the state after** the mutation ran

For this before/after snapshot to be meaningful, the state must change **predictably and immediately** when the mutation handler runs. If a mutation were allowed to contain asynchronous callbacks:

```javascript
// ❌ WRONG — async inside mutation
mutations: {
  SET_USER_ASYNC(state) {
    setTimeout(() => {
      state.user = { name: 'Alice' }; // This runs AFTER the mutation "completes"
    }, 1000);
  }
}
```

The Devtools would record the mutation as complete (capturing state before the `setTimeout` fires), then a second state change would happen silently inside the timer callback with no mutation logged — making the state history incorrect and useless for debugging.

### Commit Patterns

#### Basic Commit (No Payload)
```javascript
// Mutation definition
mutations: {
  INCREMENT(state) {
    state.count++;
  }
}

// Usage in component or action
this.$store.commit('INCREMENT')
```

#### Commit with Payload (Primitive)
```javascript
// Mutation definition
mutations: {
  INCREASE_BY(state, amount) {
    state.count += amount;
  }
}

// Usage
this.$store.commit('INCREASE_BY', 10)
this.$store.commit('INCREASE_BY', 25)
```

#### Commit with Payload (Object)
```javascript
// Mutation definition — object payload
mutations: {
  UPDATE_PROFILE(state, payload) {
    state.user.name = payload.name;
    state.user.email = payload.email;
  }
}

// Usage
this.$store.commit('UPDATE_PROFILE', {
  name: 'Alice',
  email: 'alice@example.com'
})
```

#### Object-Style Commit
```javascript
// Alternative commit syntax where the entire argument is an object
// The `type` key is the mutation name
this.$store.commit({
  type: 'UPDATE_PROFILE',
  name: 'Alice',
  email: 'alice@example.com'
})

// The mutation receives the entire commit object as payload
mutations: {
  UPDATE_PROFILE(state, payload) {
    // payload = { type: 'UPDATE_PROFILE', name: 'Alice', email: 'alice@example.com' }
    state.user.name = payload.name;
    state.user.email = payload.email;
  }
}
```

---

## Vue Devtools & Time-Travel Debugging

### What the Devtools Record

Because every state change flows through a named, synchronous mutation, Vue Devtools can build a **complete, chronological audit log** of everything that happened to the application state:

```
Timeline of Mutations:

  [14:23:01.042]  FETCH_START          payload: null
                  state.isLoading: false → true

  [14:23:01.891]  SET_PRODUCTS         payload: [ { id:1, ... }, { id:2, ... }, ... ]
                  state.products: [] → [ 47 items ]

  [14:23:01.892]  FETCH_END            payload: null
                  state.isLoading: true → false

  [14:23:04.120]  ADD_TO_CART          payload: { productId: 3, quantity: 1 }
                  state.cart.items: [] → [{ id:3, qty:1 }]
```

For every mutation you can see: **when** it happened, **what** the payload was, **what the state looked like before**, and **what it looked like after**.

### Time-Travel Debugging

The Devtools panel lists every mutation in sequence. You can:

1. **Click any past mutation** → The UI instantly reverts to the exact state at that point in time
2. **Step forward** mutation by mutation to watch the state evolve
3. **Commit** or **revert** individual mutations to see their isolated effect on the UI
4. **Export** the entire state tree as JSON and share it with a teammate to reproduce a bug
5. **Import** a state snapshot to instantly reproduce a reported bug state locally

This is only possible because mutations are synchronous, named, and pass through a single channel.

---

## Vuex Actions & Asynchronous Logic

### Why Actions Exist

Real applications need to:
- Fetch data from APIs before updating state
- Wait for a file upload to complete before committing progress
- Dispatch multiple mutations in sequence
- Run conditional logic based on the current state before mutating

None of this can live in mutations (synchronous only). **Actions** handle all asynchronous operations and complex business logic, ultimately committing mutations when they have a result.

### Actions vs. Mutations

| | **Mutations** | **Actions** |
| :--- | :--- | :--- |
| **Can be async?** | ❌ No — must be synchronous | ✅ Yes — async/await, Promises |
| **Modifies state directly?** | ✅ Yes — only place that can | ❌ No — commits mutations only |
| **Triggered by** | `store.commit('name')` | `store.dispatch('name')` |
| **Purpose** | Atomic state write operation | Async coordination, business logic |

### Action Syntax & Context Object

An action receives a **context** object as its first argument. Context exposes the same methods and properties as the store:

```javascript
actions: {
  // Full context object
  doSomething(context) {
    context.commit('MUTATION_NAME');
    context.dispatch('anotherAction');
    console.log(context.state.count);
    console.log(context.getters.doubleCount);
  },

  // Destructured (much more common in practice)
  async fetchUser({ commit, state, dispatch, getters }, userId) {
    commit('SET_LOADING', true);

    try {
      const res = await fetch(`/api/users/${userId}`);
      const user = await res.json();
      commit('SET_USER', user);
    } catch (error) {
      commit('SET_ERROR', error.message);
    } finally {
      commit('SET_LOADING', false);
    }
  }
}
```

### Dispatching Actions from Components

```javascript
// In a Vue component
methods: {
  async loadUser() {
    await this.$store.dispatch('fetchUser', this.userId);
    // state is updated after this line
  },

  // Object-style dispatch
  login() {
    this.$store.dispatch({
      type: 'authenticate',
      email: this.email,
      password: this.password
    });
  }
}
```

### Practical Pattern: Optimistic UI with Rollback

```javascript
actions: {
  async addToCart({ state, commit }, product) {
    // 1. Save current state for potential rollback
    const previousItems = [...state.cart.items];

    // 2. Optimistically update UI immediately (feels instant to user)
    commit('ADD_CART_ITEM', product);

    try {
      // 3. Confirm with server
      await fetch('/api/cart', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id }),
        headers: { 'Content-Type': 'application/json' }
      });
      // Success: optimistic update was correct, nothing more to do

    } catch (error) {
      // 4. Server failed: rollback to previous state
      commit('SET_CART_ITEMS', previousItems);
      commit('SET_ERROR', 'Failed to add to cart. Please try again.');
    }
  }
}
```

### Composing Actions — Chaining with async/await

`store.dispatch()` always returns a Promise. This allows actions to await other actions:

```javascript
actions: {
  async login({ commit, dispatch }, credentials) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    });
    const { token, userId } = await res.json();

    commit('SET_TOKEN', token);

    // Compose: wait for fetchUserProfile to complete before continuing
    await dispatch('fetchUserProfile', userId);
    // Now both token AND user profile are in state

    await dispatch('fetchUserCart', userId);
    // Now cart data is also loaded

    commit('SET_READY', true); // Signal that initialization is complete
  },

  async fetchUserProfile({ commit }, userId) {
    const res = await fetch(`/api/users/${userId}`);
    const profile = await res.json();
    commit('SET_USER', profile);
  },

  async fetchUserCart({ commit }, userId) {
    const res = await fetch(`/api/cart/${userId}`);
    const cart = await res.json();
    commit('SET_CART', cart);
  }
}
```

---

## Summary

!!! takeaways "Remember"
    - **State**: the data. **Getters**: computed values from it. **Mutations**: the *only* way to change state, and synchronous. **Actions**: async work that then `commit`s a mutation.
    - Components `dispatch` actions or `commit` mutations, and read through `mapState`/`mapGetters`.
    - Every change goes through a named mutation, so Vue DevTools can show a timeline of changes.
    - Vue 3 projects use **Pinia** instead: no mutations, and actions change state directly.

### When Should You Use Vuex?

```
Use Vuex when:
  ✅ Multiple unrelated components need to read the same data
  ✅ State needs to persist across route changes
  ✅ Async data fetching results need to be shared app-wide
  ✅ Complex workflows where multiple steps must happen in sequence
  ✅ You need time-travel debugging for complex bugs

Keep state local when:
  ✅ Only one component and its children care about the data
  ✅ The data is ephemeral UI state (hover, focus, open/closed)
  ✅ The data doesn't make sense outside that component's context
```

### The Full Vuex Data Flow

??? abstract "Recap card"
    ```text
    User Interaction (click, submit, keypress)
               │
               ▼
       Vue Component Method
               │
               │ this.$store.dispatch('actionName', payload)
               ▼
       Vuex Action (async OK)
       ├── await API calls
       ├── await other actions
       └── this.$store.commit('MUTATION', data)
                    │
                    ▼
       Vuex Mutation (sync only)
       └── state.field = data  ← ONLY place state changes
                    │
                    ▼
       Vuex State (reactive)
                    │
                    │ Vue detects reactive change
                    ▼
       Getters recompute (if dependent on changed state)
                    │
                    ▼
       Components re-render (computed properties update)
                    │
                    ▼
       Updated UI visible to user
    ```

### Rules to remember

| Rule | Detail |
| :--- | :--- |
| $\text{UI} = f(\text{State})$ | UI is always a pure reflection of state |
| One-way data flow | View → Action → State → View, never backwards |
| Mutations: sync only | Async code in mutations breaks Devtools time-travel |
| Actions: async allowed | Actions commit mutations when async work completes |
| Single state tree | One store object, one source of truth |
| `commit()` vs `dispatch()` | `commit` triggers mutations; `dispatch` triggers actions |
| Props down, events up | Standard component communication without Vuex |
| Vuex vs local state | Global = Vuex; ephemeral/single-component = `data()` |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Why must Vuex mutations be synchronous?

    ??? success "Show answer"
        DevTools records a snapshot after each mutation. If a mutation changed state later (after an `await`), the snapshot would be wrong and debugging by replaying changes would break. Put the async part in an action and `commit` when it's done.

!!! quiz "Question 2"
    Login: call `POST /api/login`, then store the user. Which parts are the action and which the mutation?

    ??? success "Show answer"
        Action `login({ commit }, creds)`: makes the API call. On success it calls `commit('SET_USER', data.user)`. Mutation `SET_USER(state, user) { state.user = user }`: the actual state change.
