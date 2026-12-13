# Declarative rendering

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain declarative rendering and how Vue keeps the DOM in sync with data.
    - Use `{{ }}`, `v-bind` (`:`), `v-on` (`@`) and `v-model`.
    - Bind classes and styles with object and array syntax.
    - Choose between `v-if` and `v-show`, and render lists with `v-for` and `:key`.

!!! prereq "Before you start"
    [Programming paradigms](../week3/02_programming_paradigms.md) (`UI = f(state)`) and [The DOM and interactivity](../week1/13_dom_and_interactivity.md).

!!! question "Start with a problem"
    You show a list of courses with plain JavaScript. Every time a course is added, removed or renamed, you write code to find the right `<li>`, change its text, add or remove elements, and update the "3 courses" counter. Miss one step and the page shows something the data doesn't say.

    What if you only described *what* the page should look like for the current data, and something else kept the DOM in sync? That is declarative rendering.

---

## Concept of Reactivity

### What is Reactivity?

Reactivity in the context of UI frameworks means that the **view (what you see on screen) automatically updates whenever the underlying data (state) changes** — without you having to manually manipulate the DOM.

Think of it like a spreadsheet: when you change a value in cell A1, every formula that depends on A1 instantly recalculates. Vue works the same way — change the data, the UI updates itself.

### The Paradigm Shift: Declarative vs Imperative

| Approach | Style | You describe... |
|---|---|---|
| **Imperative** (jQuery, vanilla JS) | "How" | Step-by-step DOM operations |
| **Declarative** (Vue) | "What" | The desired end state of the UI |

**Imperative (old way)**:
```javascript
// You have to manually select elements and update them
document.getElementById('username').textContent = user.name;
document.getElementById('avatar').src = user.avatarUrl;
document.getElementById('nav-login').style.display = 'none';
document.getElementById('nav-logout').style.display = 'block';
```

**Declarative (Vue way)**:
```html
<!-- Just describe what the UI should look like based on state -->
<span>{{ user.name }}</span>
<img :src="user.avatarUrl" />
<button v-if="!isLoggedIn">Login</button>
<button v-if="isLoggedIn">Logout</button>
```
When `user.name` changes, the `<span>` updates automatically. No manual DOM calls needed.

### Core Mechanism

Vue establishes a **reactive binding** between:
- The **Model** (your JavaScript data/state object)
- The **View** (the HTML template rendered in the browser)

When data changes → Vue detects it → re-renders only the affected parts of the DOM.

---

## Why Reactivity? (Motivation & State Changes)

### The Problem: UI State is Complex

Modern web apps are highly interactive. A **single user action** can trigger a cascade of UI updates across multiple independent parts of the page simultaneously.

### Real-World Example: User Login

When a user logs in, the following things might need to update:

When the user clicks **Login**, all of these must update:

1. **Navigation bar**: show "Profile" and "Logout" links.
2. **Main content**: show enrolled courses and the dashboard.
3. **Sidebar**: show personalised recommendations.
4. **Theme**: apply the user's saved preferences.
5. **Notifications**: load pending alerts.

### Without Reactivity (Manual Approach):
You would write **imperative code** to touch each of these 5 DOM regions separately. Any new feature means tracking down every update location. Easy to miss one → bugs.

### With Reactivity (Vue):
All those UI elements are bound to `isLoggedIn`, `user.courses`, `user.theme` etc. When the login completes and you set `this.isLoggedIn = true`, everything updates automatically through the binding system.

> **Key Insight**: Reactivity shifts the developer's responsibility from **"update this specific element"** to **"manage state"**. The framework handles the rest.

---

## Approaches to State & Rendering

### Approach 1: Traditional Server-Side Rendering (SSR)

- **Where state lives**: Server (session, database).
- **How rendering works**: On every state change, client sends a request → server processes it → server renders full HTML page → sends entire new HTML back → browser replaces/reloads the page.

```mermaid
flowchart LR
    A["User action"] --> B["HTTP request"] --> C["Server builds the page"] --> D["Full HTML response"] --> E["Browser redraws the whole page"]
```

**Advantages**: Simple mental model, good SEO by default, single source of truth.
**Disadvantages**: Full page reloads are slow; poor UX for dynamic/interactive apps; high server load for frequent updates.

---

### Approach 2: Traditional Client-Side JavaScript (jQuery era)

- **Where state lives**: Server (for persistence) + ad-hoc JS variables on the client.
- **How rendering works**: JS code manually selects DOM elements and updates them one-by-one.

```javascript
// Login happens → manually update every affected element
$.ajax('/api/login', { success: function(user) {
  $('#nav-username').text(user.name);
  $('#nav-login-btn').hide();
  $('#nav-logout-btn').show();
  $('#course-list').html(renderCourses(user.courses));
  // ... (forgot to update notifications? → bug)
}});
```

**Advantages**: Only parts of the page update (no full reload), faster feel.
**Disadvantages**:
- Tedious and error-prone (easy to miss updating an element).
- State becomes scattered across many variables and DOM nodes.
- Code becomes tangled and hard to maintain as app grows ("spaghetti code").

---

### Approach 3: Vue's Declarative Approach

- **Where state lives**: A centralized reactive `data` object on the Vue instance.
- **How rendering works**: Template bindings are declared once. Vue's reactivity system tracks which template regions depend on which data. When data changes, only those regions re-render.

``` { .html .runnable title="declarative.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <!-- Vue 2 from a CDN: no install, no build step -->
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
</head>
<body>
  <!-- The template: WHAT the UI should look like for any state -->
  <div id="app">
    <span v-if="isLoggedIn">Welcome, {{ user.name }}</span>
    <button v-if="!isLoggedIn" @click="login">Login</button>
    <button v-if="isLoggedIn" @click="logout">Logout</button>
  </div>

  <script>
    new Vue({
      el: '#app',                       // Vue controls everything inside #app
      data: {
        isLoggedIn: false,
        user: null
      },
      methods: {
        // We only change STATE. We never touch the DOM ourselves.
        login()  { this.user = { name: 'Asha' }; this.isLoggedIn = true; },
        logout() { this.user = null;             this.isLoggedIn = false; }
      }
    });
  </script>
</body>
</html>
```

??? vue3 "Vue 3 equivalent"
    The template is identical. Only the way the app is created changes:

    ```html
    <script src="https://unpkg.com/vue@3/dist/vue.global.js"></script>
    <script>
      Vue.createApp({
        data() { return { isLoggedIn: false, user: null } },
        methods: {
          login()  { this.user = { name: 'Asha' }; this.isLoggedIn = true; },
          logout() { this.user = null; this.isLoggedIn = false; }
        }
      }).mount('#app');
    </script>
    ```

When `isLoggedIn` flips to `true`, Vue automatically updates every binding that depends on it.

**Advantages**:
- No manual DOM manipulation.
- Single source of truth in `data`.
- Easier to reason about, test, and maintain.

---

## Vue Directives (`v-bind`, `v-model`, `v-on`)

Directives are **special HTML attributes prefixed with `v-`** that tell Vue to do something special with a DOM element. They are the bridge between your reactive data and the HTML template.

---

### `v-bind` — One-Way Data Binding

**Direction**: Data → DOM (JavaScript → HTML attribute)

Reactively binds a JavaScript expression to an HTML attribute. When the JS value changes, the attribute updates; but the user cannot change the JS value through the DOM element.

```html
<!-- Longhand -->
<img v-bind:src="user.avatarUrl" v-bind:alt="user.name">

<!-- Shorthand (colon syntax) -->
<img :src="user.avatarUrl" :alt="user.name">

<!-- Dynamic class binding -->
<div :class="isActive ? 'active' : 'inactive'">...</div>

<!-- Boolean attribute -->
<button :disabled="isLoading">Submit</button>
```

**Use when**: You want the HTML attribute to reflect JS state, but you don't need the HTML element to write back into JS.

---

### `v-model` — Two-Way Data Binding

**Direction**: Data ↔ DOM (bidirectional synchronization)

Keeps a form input element's value perfectly in sync with a JavaScript variable in both directions:
- If JS variable changes → input value updates.
- If user types in the input → JS variable updates.

```html
<input v-model="searchQuery" placeholder="Search...">
<p>You typed: {{ searchQuery }}</p>
```

```javascript
data() {
  return {
    searchQuery: ''  // Stays perfectly in sync with <input> above
  }
}
```

**Works on**: `<input>`, `<textarea>`, `<select>`, custom components (with `modelValue` prop).

**Under the hood**, `v-model` is syntactic sugar for:
```html
<!-- v-model on an input is equivalent to: -->
<input :value="searchQuery" @input="searchQuery = $event.target.value">
```

| Control | Synced Property | Synced Event |
|---|---|---|
| `<input type="text">` | `value` | `input` |
| `<input type="checkbox">` | `checked` | `change` |
| `<select>` | `value` | `change` |

---

### `v-on` — Event Binding

**Direction**: DOM → Data (user action triggers JS function)

Listens to DOM events and executes a JavaScript method or expression when they fire.

```html
<!-- Longhand -->
<button v-on:click="handleLogin">Login</button>

<!-- Shorthand (@ syntax) -->
<button @click="handleLogin">Login</button>

<!-- Inline expression -->
<button @click="count++">Increment</button>

<!-- With event modifiers -->
<form @submit.prevent="handleSubmit">...</form>  <!-- .prevent calls event.preventDefault() -->
<input @keyup.enter="search">                    <!-- .enter fires only on Enter key -->
```

**Common Events**: `click`, `input`, `change`, `submit`, `keyup`, `keydown`, `mouseover`, `focus`, `blur`

**Event Modifiers**: `.prevent`, `.stop`, `.once`, `.capture`, `.self`, `.passive`

---

### Summary Comparison

| Directive | Alias | Direction | Best For |
|---|---|---|---|
| `v-bind` | `:` | JS → DOM | Binding JS values to HTML attributes |
| `v-model` | — | JS ↔ DOM | Form inputs, two-way sync |
| `v-on` | `@` | DOM → JS | Handling user events |

---

## Class and Style Binding

Vue provides special handling for `:class` and `:style` bindings because manipulating an element's classes and inline styles is one of the most common UI patterns.

### `:class` — Dynamic Class Binding

#### Object Syntax (Most Common)
Pass an object where **keys are class names** and **values are booleans**. A class is added when its value is `true`, removed when `false`.

```html
<div :class="{ active: isActive, 'text-danger': hasError }">
  Content
</div>
```

```javascript
data() {
  return {
    isActive: true,    // → 'active' class IS applied
    hasError: false    // → 'text-danger' class is NOT applied
  }
}
// Result: <div class="active">Content</div>
```

You can also bind to a computed object for cleaner templates:
```javascript
computed: {
  classObject() {
    return {
      active: this.isActive && !this.hasError,
      'text-danger': this.hasError && this.errorType === 'fatal'
    }
  }
}
```
```html
<div :class="classObject">...</div>
```

#### Array Syntax
Apply a list of classes:
```html
<div :class="[activeClass, errorClass]">...</div>
<!-- Renders: <div class="active text-danger"> -->
```

#### Mixing Static and Dynamic
```html
<div class="base-styles" :class="{ active: isActive }">...</div>
<!-- Static 'base-styles' always present; 'active' is conditional -->
```

---

### `:style` — Inline Style Binding

#### Object Syntax
```html
<div :style="{ color: activeColor, fontSize: fontSize + 'px' }">...</div>
```
```javascript
data() {
  return {
    activeColor: '#42b883',  // Vue green!
    fontSize: 18
  }
}
```

#### Bind to a Style Object (Recommended for clarity):
```javascript
computed: {
  cardStyles() {
    return {
      backgroundColor: this.theme.bg,
      borderColor: this.theme.border,
      padding: '1rem'
    }
  }
}
```
```html
<div :style="cardStyles">...</div>
```

> **Note**: Vue automatically handles vendor prefixes for CSS properties that require them (e.g., `transform`, `transition`).

---

## Conditional Rendering (`v-if` vs `v-show`)

Both control whether an element is visible, but they work very differently under the hood — and that difference matters for performance.

---

### `v-if` — True Conditional Rendering

The element is **added to or removed from the DOM** based on the condition.

```html
<div v-if="isLoggedIn">
  Welcome back, {{ user.name }}!
</div>
<div v-else>
  Please log in.
</div>
```

**How it works internally**:
- When condition is `true` → Vue **mounts** the element into the real DOM.
- When condition becomes `false` → Vue **unmounts and destroys** the element (and its children, watchers, event listeners).

**With `v-else-if` and `v-else`**:
```html
<div v-if="role === 'admin'">Admin Panel</div>
<div v-else-if="role === 'editor'">Editor Dashboard</div>
<div v-else>Read-only View</div>
```

**`<template>` with `v-if`** (group multiple elements without a wrapper):
```html
<template v-if="isLoaded">
  <h1>{{ title }}</h1>
  <p>{{ description }}</p>
</template>
```

---

### `v-show` — CSS Display Toggle

The element is **always rendered and stays in the DOM**. Only its CSS `display` property is toggled.

```html
<div v-show="isMenuOpen">
  <!-- Menu is always in DOM; just hidden/shown via CSS -->
  <ul>...</ul>
</div>
```

- When `isMenuOpen = true` → `display` is its natural value (e.g., `block`).
- When `isMenuOpen = false` → Vue inlines `style="display: none;"`.

> **Important**: `v-show` does NOT work with `<template>` tags or `v-else`.

---

### `v-if` vs `v-show` — When to Use Which?

| Feature | `v-if` | `v-show` |
|---|---|---|
| **DOM presence** | Removed when false | Always in DOM |
| **Initial render cost** | Low (if initially false, nothing is rendered) | Higher (always renders) |
| **Toggle cost** | High (mount/unmount cycle) | Very Low (just CSS toggle) |
| **Supports `v-else`** | Yes | No |
| **Lifecycle hooks fire?** | Yes (created, mounted, destroyed) | No (element stays alive) |
| **Best for** | Conditions that rarely change | Conditions that toggle frequently |

**Rule of Thumb**:
- Use `v-if` when the condition is unlikely to change at runtime (e.g., user role, feature flags).
- Use `v-show` when you need to toggle visibility frequently (e.g., dropdown menus, modals, tooltips).

---

## Looping & Iteration (`v-for`)

`v-for` renders a list of elements by iterating over a JavaScript iterable. It's the Vue equivalent of a `for` loop in your template.

### Iterating Over Arrays

```html
<ul>
  <li v-for="course in courses" :key="course.id">
    {{ course.name }} — {{ course.instructor }}
  </li>
</ul>
```

With index:
```html
<li v-for="(course, index) in courses" :key="course.id">
  {{ index + 1 }}. {{ course.name }}
</li>
```

---

### Iterating Over Objects

```html
<!-- Just values -->
<p v-for="value in userProfile">{{ value }}</p>

<!-- Value + key (property name) -->
<p v-for="(value, key) in userProfile">
  <strong>{{ key }}:</strong> {{ value }}
</p>

<!-- Value + key + index -->
<p v-for="(value, key, index) in userProfile">
  {{ index }}. {{ key }}: {{ value }}
</p>
```

```javascript
data() {
  return {
    userProfile: {
      name: 'Rajesh Kumar',
      rollNo: 'DS21B001',
      program: 'B.Sc. Data Science'
    }
  }
}
// Renders:
// 0. name: Rajesh Kumar
// 1. rollNo: DS21B001
// 2. program: B.Sc. Data Science
```

---

### Iterating Over a Range of Numbers

```html
<!-- Renders: 1, 2, 3, 4, 5 -->
<span v-for="n in 5" :key="n">{{ n }} </span>
```

---

### `v-for` on `<template>`

To render multiple elements per iteration without adding an extra wrapper element:
```html
<template v-for="item in items" :key="item.id">
  <dt>{{ item.term }}</dt>
  <dd>{{ item.definition }}</dd>
</template>
```

---

### Template Syntax Comparison (Jinja vs Vue)

| Feature | Jinja2 (Server-side) | Vue `v-for` (Client-side) |
|---|---|---|
| Loop syntax | `{% for item in items %}` | `v-for="item in items"` |
| Interpolation | `{{ item.name }}` | `{{ item.name }}` |
| Index access | `loop.index` | `(item, index) in items` |
| End marker | `{% endfor %}` | (none needed — on the element itself) |

!!! mistake "Common mistake: `v-if` and `v-for` on the same element"
    ```html
    <li v-for="c in courses" v-if="c.active" :key="c.id">{{ c.title }}</li>
    ```

    In Vue 2, `v-for` runs first, so the `v-if` is checked for every item on every render, and the style guide warns against it. (Vue 3 reverses the priority, so the same code breaks there.) Filter in a computed property instead:

    ```javascript
    computed: {
      activeCourses() { return this.courses.filter(c => c.active); }
    }
    ```

    and loop over `activeCourses`.

---

## Loop Keys & Virtual DOM Diffing

This is one of the most important performance concepts in Vue. Understanding *why* `:key` exists requires understanding how Vue updates the DOM.

### The Virtual DOM

Vue doesn't directly manipulate the real browser DOM for every data change (that would be slow). Instead it maintains a **Virtual DOM** — a lightweight JavaScript tree representation of what the real DOM should look like.

**Process**:
1. Data changes.
2. Vue re-renders the Virtual DOM tree (fast, in-memory JS operation).
3. Vue **diffs** (compares) the new Virtual DOM with the previous Virtual DOM snapshot.
4. Vue computes the **minimal set of real DOM operations** needed.
5. Vue applies only those changes to the real browser DOM.

```mermaid
flowchart TD
    A["Data changes"] --> B["Render a new virtual DOM tree"]
    B --> C["Compare it with the previous tree (diff)"]
    C --> D["Patch only the changed nodes in the real DOM"]
```

---

### Why Diffing Fails Without `:key`

Consider this list:
```javascript
items = ['Apple', 'Banana', 'Cherry']
```
```html
<li v-for="item in items">{{ item }}</li>
```

If you **prepend** an item:
```javascript
items = ['Avocado', 'Apple', 'Banana', 'Cherry']
```

Without `:key`, Vue uses a simple **positional heuristic** — it compares elements by their position in the list:
- Position 0: `Apple` → `Avocado` → **Update**
- Position 1: `Banana` → `Apple` → **Update**
- Position 2: `Cherry` → `Banana` → **Update**
- Position 3: *(new)* → `Cherry` → **Insert**

Vue re-renders **all 4 elements** even though only a single item was prepended. With complex components (having their own state, animations, inputs), this causes **incorrect state** being preserved in the wrong components.

---

### `:key` — The Solution

The `:key` attribute gives Vue a **stable identity** for each rendered element/component. Vue uses it to track which virtual node corresponds to which real DOM element across renders.

```html
<li v-for="item in items" :key="item.id">
  {{ item.name }}
</li>
```

With `:key`:
- Position 0: key=`avocado-id` (new) → **Insert**
- Position 1: key=`apple-id` → **Reuse** (move if needed)
- Position 2: key=`banana-id` → **Reuse**
- Position 3: key=`cherry-id` → **Reuse**

Vue now only **inserts one new element** and efficiently reuses the rest.

---

### `:key` Best Practices

```html
<!-- Best: a unique, stable ID from your data -->
<li v-for="user in users" :key="user.id">{{ user.name }}</li>

<!-- Acceptable only for lists that never reorder or filter: the index -->
<li v-for="(item, index) in staticList" :key="index">{{ item }}</li>

<!-- Wrong: the index, when the list can be reordered or filtered -->
<!-- Using index as key on a dynamic list defeats the purpose -->
```

> **Why avoid index as key?** If the list gets sorted or filtered, items' indices change, but Vue will still try to reuse DOM elements at the same index — leading to stale component state bugs.

---

### Summary: `v-for` with `:key` — Full Example

```html
<div v-for="course in enrolledCourses" :key="course.courseId" class="course-card">
  <h3>{{ course.title }}</h3>
  <p>Instructor: {{ course.instructor }}</p>
  <span :class="{ completed: course.isCompleted }">
    {{ course.isCompleted ? 'Completed' : 'In progress' }}
  </span>
</div>
```

```javascript
data() {
  return {
    enrolledCourses: [
      { courseId: 'CS101', title: 'Intro to Python', instructor: 'Dr. A', isCompleted: true },
      { courseId: 'MA201', title: 'Linear Algebra', instructor: 'Dr. B', isCompleted: false },
      { courseId: 'DS301', title: 'Machine Learning', instructor: 'Dr. C', isCompleted: false },
    ]
  }
}
```

---

## Summary

!!! takeaways "Remember"
    - You change **data**, and Vue updates the **DOM**. You never call `querySelector` to update the page.
    - `:attr="expr"` binds an attribute to data. `@event="handler"` listens. `v-model` does both for form inputs.
    - `v-if` adds and removes elements (lifecycle hooks run). `v-show` toggles `display: none` (cheap to flip often).
    - Always give `v-for` items a **stable, unique** `:key` (an id, not the index).
    - Vue renders through a virtual DOM and patches only what changed.

### Quick reference

| Concept | Directive / Feature | Key Point |
|---|---|---|
| Reactivity | (framework core) | Data changes → UI auto-updates |
| One-way bind | `v-bind` / `:` | JS → DOM attribute |
| Two-way bind | `v-model` | JS ↔ Form input (bidirectional) |
| Event handling | `v-on` / `@` | DOM event → JS method |
| Class binding | `:class="{ name: bool }"` | Toggle CSS classes via boolean object |
| Style binding | `:style="{ prop: val }"` | Inline CSS via JS object |
| DOM conditional | `v-if` / `v-else` | Mounts/unmounts DOM node |
| CSS conditional | `v-show` | Toggles `display: none` |
| List rendering | `v-for="item in list"` | Renders element per item |
| Identity tracking | `:key="unique-id"` | Efficient Virtual DOM diffing |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A tab panel is toggled many times per second, and another panel is shown only once per session. Which gets `v-if` and which gets `v-show`?

    ??? success "Show answer"
        The frequently toggled panel gets `v-show` (cheap CSS toggle). The rarely shown one gets `v-if`, which avoids rendering it at all until needed.

!!! quiz "Question 2"
    What's wrong with `<li v-for="(todo, i) in todos" :key="i">` when todos can be reordered or deleted?

    ??? success "Show answer"
        When items move, their index changes, so Vue reuses DOM elements and component state for the wrong item: an input or checkbox ends up next to the wrong todo. Use a stable id: `:key="todo.id"`.

!!! quiz "Question 3"
    Write the binding that gives a `<div>` the class `active` only when `isActive` is true, while always keeping the class `card`.

    ??? success "Show answer"
        `<div class="card" :class="{ active: isActive }">`
