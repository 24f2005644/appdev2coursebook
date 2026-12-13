# State management

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain why passing props through many levels ("prop drilling") breaks down.
    - Describe the Flux idea of a single store with one-way data flow.
    - Compare Flux, Redux and Elm, and see where Vuex fits.
    - Decide what belongs in a shared store and what stays in a component.

!!! prereq "Before you start"
    [Understanding state](../week3/03_understanding_state.md) and [Vue components](../week4/03_vue_components.md) (props and events).

!!! question "Start with a problem"
    The navbar shows the cart count, the cart page lists the items, and the checkout button needs the total. All three need the same cart. Passing it down as props and sending events back up through five layers of components that don't use it soon becomes unmanageable.

    State management puts shared data in one place, with clear rules for changing it.

---

## Fundamentals of UI State

### What is "State"?

**State** is any data that determines what the user sees on screen at a given moment. It encompasses:

- **Application data**: the list of products fetched from an API, the currently logged-in user's profile
- **UI flags**: `isModalOpen`, `isLoading`, `isSidebarCollapsed`
- **User input in-progress**: text typed in a search box before it is submitted
- **Selections & toggles**: active tab index, selected items in a list, accordion open/closed

Every visible element of a web page is ultimately a **function of some state**.

### The Declarative Paradigm: $\text{UI} = f(\text{State})$

In **imperative** programming (vanilla JS, jQuery), the developer manually manipulates the DOM to reflect data changes:

```javascript
// Imperative: developer manually syncs DOM to data
let cartCount = 0;

function addToCart(item) {
  cartCount++;
  document.getElementById('cart-badge').innerText = cartCount;
  document.getElementById('cart-badge').style.display = 'block';
  if (cartCount > 9) {
    document.getElementById('cart-badge').innerText = '9+';
  }
  // ... more manual DOM updates
}
```

Problems:
- DOM manipulation code is scattered everywhere
- As the app grows, keeping every DOM node in sync with every data change becomes unmanageable
- A single forgotten `document.getElementById` call means the UI is out of sync with the data

In **declarative** frameworks like Vue, the UI is defined as a **pure function of state**:

$$\mathbf{UI} = f(\mathbf{State})$$

```html
<!-- Declarative: describe WHAT the UI should look like given the state -->
<span class="cart-badge" v-if="cartCount > 0">
  {{ cartCount > 9 ? '9+' : cartCount }}
</span>
```

```javascript
data() {
  return { cartCount: 0 };
},
methods: {
  addToCart(item) {
    this.cartCount++;     // Only mutate state — Vue handles the DOM automatically
  }
}
```

**How it works:**
- $\text{State}$: the reactive data (`cartCount`, `user`, `products`, etc.)
- $f$: Vue's template / render function
- $\text{UI}$: the resulting DOM nodes on screen

When `cartCount` changes, Vue automatically re-evaluates $f(\text{State})$, computes a **Virtual DOM diff**, and applies the minimal necessary DOM updates. The developer never touches the DOM.

### Why Declarative State is Powerful

```
Imperative approach:
  State changes → Developer manually identifies every affected DOM node
                → Developer writes code to update each one
                → Easy to miss updates, create bugs, have stale UI

Declarative approach:
  State changes → Vue automatically re-renders the entire affected subtree
                → UI is ALWAYS an accurate reflection of state
                → Developer only thinks about data, never DOM
```

---

## The State Management Pattern & One-Way Data Flow

### The Three Pillars

A self-contained Vue component manages its own internal state through three interconnected concepts:

```
┌────────────────────────────────────────────┐
│                                            │
│   STATE                                    │
│   The source of truth. Raw data.           │
│   data() { return { count: 0 } }           │
│            │                               │
│            │  f(State) — declarative mapping│
│            ▼                               │
│   VIEW                                     │
│   What the user sees. Rendered HTML.       │
│   <p>{{ count }}</p>                       │
│   <button @click="increment">+</button>    │
│            │                               │
│            │  user interaction             │
│            ▼                               │
│   ACTIONS                                  │
│   What happens when user interacts.        │
│   methods: { increment() { this.count++ } }│
│            │                               │
│            │  mutates State                │
│            └───────────────────────────────┤
│                                            │
└────────────────────────────────────────────┘
```

1. **State**: The single authoritative source of truth. All reactive data that drives the UI.
2. **View**: The declarative template rendered from the current state. Pure output — no logic.
3. **Actions**: Event handlers and methods triggered by user interaction. They update the state.

### One-Way (Unidirectional) Data Flow

Data moves in **one direction only**, completing a cycle:

```
         ┌─────────┐
         │  State  │◄──────────────────────┐
         └────┬────┘                       │
              │ renders                    │
              ▼                            │ mutates
         ┌─────────┐                  ┌───┴────┐
         │  View   │──── triggers ───►│Actions │
         └─────────┘                  └────────┘
```

**Why unidirectional?**

In older frameworks (e.g., classic Angular 1 two-way binding at scale), data could flow in both directions freely. This made it extremely difficult to trace *who changed what* when a bug appeared. With one-way flow:

- A state change always starts from an explicit Action
- Actions always flow through defined, named methods
- The chain is predictable and traceable at every step

**Concrete example:**

```
1. State: { count: 0 }
   View renders: "Count: 0" and a "+" button

2. User clicks "+"
   Action: increment() is called

3. increment() mutates: this.count++
   State is now: { count: 1 }

4. Vue detects reactive state changed
   View re-renders: "Count: 1"
   → back to step 1 with new state
```

---

## UI State vs. Server State — Contrast with MVC

### A Common Confusion

Students coming from backend-focused courses often ask: *"We already have state in the database and the MVC model — why do we need state management on the frontend too?"*

These are two entirely **different kinds of state** operating at different layers:

### Comparison Table

| Dimension | **UI / Frontend State** | **System / Backend State (MVC)** |
| :--- | :--- | :--- |
| **Where it lives** | JavaScript memory in the browser | Database (PostgreSQL, MongoDB, etc.) |
| **Lifespan** | Exists only while browser tab is open | Persists indefinitely across sessions |
| **Examples** | `isDropdownOpen`, `activeTabIndex`, `searchQuery`, `formDraft` | User records, orders, product inventory |
| **Managed by** | Vue, React, Vuex, Pinia | Flask/Django Model, SQLAlchemy ORM |
| **Reactivity** | Instant, sub-millisecond DOM updates | Request/response cycle (100ms–seconds) |
| **Scope** | One user's current browser session | All users, all sessions, all time |
| **Lost when** | User closes or refreshes the tab | Never (unless explicitly deleted) |

### They Coexist — Not Competing

Frontend state management does **not** replace the backend MVC pattern:

```
Backend (Flask + SQLAlchemy MVC):
  Model:      User, Product, Order database tables
  View:       JSON API responses (not HTML anymore in SPAs)
  Controller: Route handlers, business validation, auth

Frontend (Vue + Vuex):
  State:      Cached API data, UI flags, current user session data
  View:       Vue templates rendered from state
  Actions:    User interactions → API calls → state mutations
```

A typical SPA flow combining both:

```
User clicks "Add to Cart"
      │
      ▼
Vue Action (frontend) → POST /api/cart { productId: 5 }
      │                         │
      │                         ▼
      │                 Flask Controller validates request
      │                 SQLAlchemy updates CartItem in DB
      │                 Returns JSON { success: true, cartTotal: 3 }
      │                         │
      ▼                         │
Vue Mutation (frontend) receives response
Commits: SET_CART_COUNT(3)
      │
      ▼
Vue re-renders cart badge: shows "3"
```

---

## Component Hierarchy & Communication Challenges

### How Components Communicate (The Right Way)

Vue's component system enforces **explicit, directional data flow**:

```
             Parent Component
             data: { title: 'Hello' }
                    │              ▲
       props down   │              │  events up
    :title="title"  │              │  $emit('update', value)
                    ▼              │
             Child Component
             props: ['title']
```

#### Parent → Child: Props

```html
<!-- Parent template -->
<UserCard :user="currentUser" :is-admin="userIsAdmin" />
```

```javascript
// Child component (UserCard.vue)
export default {
  props: {
    user: { type: Object, required: true },
    isAdmin: { type: Boolean, default: false }
  }
}
```

Props are **read-only** inside the child. A child must never directly mutate a prop.

#### Child → Parent: Custom Events (`$emit`)

```javascript
// Child component: signals to parent that something happened
methods: {
  handleDeleteClick() {
    this.$emit('delete-user', this.user.id);
    // Sends event named 'delete-user' with payload this.user.id up to parent
  }
}
```

```html
<!-- Parent template: listens for the emitted event -->
<UserCard :user="currentUser" @delete-user="onDeleteUser" />
```

```javascript
// Parent component: handles the event
methods: {
  onDeleteUser(userId) {
    // Now parent can decide what to do with the user's deletion request
    this.users = this.users.filter(u => u.id !== userId);
  }
}
```

### The Anti-Pattern: Direct Parent Access

A child *can* technically do:

```javascript
// Child component — NEVER do this
this.$parent.someData = 'mutated from child'; // ❌ Anti-pattern
this.$parent.someMethod(); // ❌ Anti-pattern
```

**Why this is dangerous:**
- **Tight coupling**: The child now depends on knowing the internal structure of its parent. Moving or reusing the child component anywhere else breaks the app.
- **Silent mutations**: The parent's state is modified without any visible event trail. When debugging, you have no idea who changed the data.
- **Breaks the one-way flow contract**: Data no longer flows predictably; it can change from anywhere.

### The Sibling Problem: Prop Drilling & Event Bubbling

What happens when two components that are **not in a parent-child relationship** need to share state?

Consider this component tree:

```
                    App.vue
                 /          \
          Header.vue      MainContent.vue
          /                /           \
    SearchBar.vue    Sidebar.vue    ProductList.vue
                                         │
                                   ProductCard.vue
```

Scenario: User types a search query in `SearchBar.vue`. `ProductList.vue` needs to filter products based on that query.

**Without global state — the painful path:**

```
SearchBar emits 'search' to Header
Header emits 'search' to App
App passes :searchQuery prop to MainContent
MainContent passes :searchQuery prop to ProductList
ProductList finally uses the searchQuery to filter

= 4 layers of props/events for one piece of data
```

This is called **prop drilling** — threading a value through layers of intermediary components that don't actually use it themselves, just to deliver it to a deeply nested consumer.

**Problems as the app scales:**
- Every intermediary component must declare and pass through the prop/event even though it has no use for it
- Refactoring the component tree breaks the entire data delivery chain
- Adding a new consumer of the same data requires re-threading through the entire hierarchy again

---

## Evaluating Global State Solutions

### The Naive Solution: Global JavaScript Object

The obvious fix seems to be: put shared state somewhere globally accessible.

```javascript
// Naive approach: plain global object
window.appState = {
  searchQuery: '',
  cartItems: [],
  currentUser: null
};
```

Or as an exported module:

```javascript
// sharedState.js
export const sharedState = {
  searchQuery: '',
  cartItems: []
};
```

**Why this fails:**

| Problem | Explanation |
| :--- | :--- |
| **No reactivity** | Plain JS objects are not reactive. Changing `window.appState.searchQuery` does nothing to the Vue component — it won't re-render. |
| **No traceability** | Any component, method, or async callback can write `window.appState.cartItems = []` at any time. When a bug causes the cart to mysteriously empty, you cannot determine who did it or when. |
| **Race conditions** | Multiple async operations writing to the same global object simultaneously produce unpredictable results. |
| **No dev tooling** | There is no way to log, replay, or inspect these mutations. |

### The Right Mental Model: Restricted Global Access

A proper global state solution must satisfy two requirements:

```
1. READ:    Any component anywhere can READ from the global state freely.
            (Components should be able to display global data without ceremony)

2. WRITE:   State can ONLY be modified through explicitly defined, named handlers.
            (No direct assignments: state.count++ is forbidden; only commit('increment') is allowed)
```

This design guarantees that every state change is:
- **Named**: you can see in logs that `INCREMENT_CART` happened
- **Trackable**: you know which action triggered it
- **Reversible**: you can replay or undo it in dev tools

This is exactly what **Vuex** implements.

---

## Ecosystem Perspectives: Flux, Redux & Elm

Vuex was not invented in isolation. It drew from influential patterns that emerged to solve the same class of problems in other ecosystems.

### The Problem That Motivated Flux (Facebook, 2014)

Facebook's engineering team discovered that their MVC architecture broke down at scale. With many models talking to many views bidirectionally, a single action could trigger cascading updates in unpredictable sequences — famously demonstrated by the notification counter bug that kept showing unread counts even when the inbox was empty.

**Their diagnosis**: Two-way data binding between many models and many views creates a spaghetti of dependencies impossible to reason about.

**Their solution**: Enforce strict unidirectional data flow.

### Flux Architecture

```
┌──────────┐   action   ┌────────────┐   action   ┌───────┐   change event   ┌──────┐
│  Action  │──────────►│ Dispatcher │──────────►│ Store │────────────────►│ View │
│ Creators │            └────────────┘            └───────┘                  └──┬───┘
└──────────┘                                                                    │
     ▲                                                                          │ user interaction
     └──────────────────────────────────────────────────────────────────────────┘
```

- **Action Creators**: Functions that create action objects describing *what happened*
- **Dispatcher**: A central hub that broadcasts every action to every registered Store
- **Store**: Contains application state and the logic to respond to specific actions
- **View**: React components that subscribe to Store changes and re-render

The key insight: every mutation goes through the Dispatcher, creating a single observable pipeline.

### Redux (Dan Abramov, 2015)

Redux distilled Flux further into three immutable principles:

**Principle 1 — Single Source of Truth:**
```
The entire application state is stored in a single JavaScript object tree
inside a single store. There is exactly ONE store.

state = {
  user: { id: 1, name: 'Alice' },
  cart: { items: [], total: 0 },
  ui: { isLoading: false, activeModal: null }
}
```

**Principle 2 — State is Read-Only:**
```
State cannot be directly assigned. The only way to change state
is to dispatch an Action — a plain object describing what happened.

store.dispatch({ type: 'INCREMENT_CART', payload: { productId: 5 } })

// You NEVER do:
store.state.cart.items.push(product) // ❌ Forbidden
```

**Principle 3 — Changes are Made with Pure Reducer Functions:**

A **reducer** is a pure function: `(previousState, action) → newState`

```javascript
function cartReducer(state = { items: [], total: 0 }, action) {
  switch (action.type) {
    case 'ADD_ITEM':
      return {
        ...state,               // never mutate previous state
        items: [...state.items, action.payload],
        total: state.total + action.payload.price
      };
    case 'CLEAR_CART':
      return { items: [], total: 0 };
    default:
      return state;             // always return state unchanged for unknown actions
  }
}
```

- **Pure**: given the same inputs, always produces the same output
- **No side effects**: never makes API calls, reads from disk, or modifies external variables
- **Immutable**: returns a new state object instead of mutating the old one

### The Elm Architecture

Elm is a purely functional language that compiles to JavaScript. Its architecture later heavily influenced Redux:

```
┌────────────────────────────────────────────────┐
│                                                │
│   MODEL         The application state.         │
│   (State)       A single immutable record.     │
│       │                                        │
│       │  view function                         │
│       ▼                                        │
│   VIEW          A function: Model → HTML       │
│   (Template)    Pure — no side effects.        │
│       │                                        │
│       │  user interaction sends Msg            │
│       ▼                                        │
│   UPDATE        A function: (Msg, Model) → Model│
│   (Reducer)     Pure — returns new Model.      │
│       │                                        │
│       └────────────────────────────────────────┘
│
└────────────────────────────────────────────────┘
```

The Elm architecture guarantees that **no runtime exceptions can occur** (Elm has no `null`, no undefined is not a function) and that every state transition is perfectly trackable.

---

## Summary

!!! takeaways "Remember"
    - **UI = f(state)**: the screen is a function of the data, so manage the data and the UI follows.
    - Passing props down many levels and events up many levels ("prop drilling") becomes unmanageable as apps grow.
    - Flux puts shared state in **one store** that changes only through named, one-way steps: view → action → state → view.
    - Shared application state (user, cart) goes in the store. UI state used by one component (an open dropdown) stays local.

**Next:** [Vuex: state, getters, mutations and actions](02_vuex.md) turns these ideas into code.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Should "is the dropdown in the navbar open" go in Vuex?

    ??? success "Show answer"
        No. It's UI state used by one component, so keep it in that component's `data`. Putting everything in the store adds ceremony without any benefit.

!!! quiz "Question 2"
    Three sibling components (navbar, cart page, checkout button) all need the cart. Why is "lift the state to the common parent" a poor fix in a large app?

    ??? success "Show answer"
        Every component between that parent and the three users has to pass the cart down as a prop and pass events back up, even though it doesn't use them. Any change to the cart's shape touches all of them. A store lets each of the three read and change the cart directly, through one controlled API.
