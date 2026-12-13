# Templates, render functions and slots

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Recognise templates, render functions and JSX as three ways to describe output.
    - Read a compiled render function and explain what the template became.
    - Use default, named and scoped slots.
    - Choose between props and slots for customising a component.

!!! prereq "Before you start"
    [Vue components](03_vue_components.md): props, events and registration.

!!! question "Start with a problem"
    A `modal-box` component needs different buttons everywhere it's used: "Save / Cancel" on one page, "Delete" on another, a link on a third. Adding a prop for every combination doesn't scale.

    Slots let the parent pass in markup. Render functions show what a template really becomes.

---

## Templates & Render Functions

### Template Syntax

Vue templates are **valid HTML** extended with special syntax. The Vue compiler compiles them into efficient JavaScript render functions at build time.

#### Text Interpolation — Mustache `{{ }}`

```html
<h1>Hello, {{ user.name }}!</h1>
<p>Score: {{ score * 10 }}%</p>
<span>{{ isLoggedIn ? 'Online' : 'Offline' }}</span>
```

The content inside `{{ }}` is a **JavaScript expression** evaluated in the context of the component instance. Can contain: variable references, arithmetic, ternary operators, method calls.

**Cannot contain**: `if` statements, `for` loops, variable declarations (`let`, `const`). These belong in `computed` or `methods`.

```html
<!-- Wrong: NOT valid inside {{ }} -->
{{ if (score > 90) { return 'A'; } }}

<!-- Right: Use ternary instead -->
{{ score > 90 ? 'A' : 'B' }}
```

---

#### Jinja vs Vue Template — Syntactic Similarity

| Feature | Jinja2 (Python) | Vue (JavaScript) |
|---|---|---|
| Interpolation | `{{ variable }}` | `{{ variable }}` |
| Conditional | `{% if condition %}` | `v-if="condition"` |
| Loop | `{% for item in list %}` | `v-for="item in list"` |
| Attribute binding | `href="{{ url }}"` | `:href="url"` |
| Filters/pipes | `{{ name\|upper }}` | `{{ name.toUpperCase() }}` |
| Template inheritance | `{% extends 'base.html' %}` | Components + Slots |

The syntax was deliberately made familiar to developers coming from Jinja/Mustache server-side templating.

---

#### Built-In Security: Auto-Escaping (XSS Prevention)

Vue **automatically HTML-escapes** all content rendered via `{{ }}`.

```javascript
data() {
  return {
    // Imagine this came from user input / a database
    userInput: '<script>alert("XSS Attack!")</script>'
  }
}
```

```html
<p>{{ userInput }}</p>
<!-- Renders as literal text: <script>alert("XSS Attack!")</script>  -->
<!-- The <script> tag is NOT executed — it's escaped to:             -->
<!-- &lt;script&gt;alert("XSS Attack!")&lt;/script&gt;              -->
```

**What if you actually need to render HTML** (from a trusted source)?
```html
<!-- v-html bypasses escaping — ONLY use with trusted content! -->
<div v-html="trustedHtmlContent"></div>
```
!!! warning "Never use `v-html` on user-generated content"
    It lets an attacker run scripts in other users' browsers (XSS).

---

#### Syntax Enforcement

The Vue template compiler also performs **structural validation** at compile time:
- Detects unclosed tags: `<div><p>content</div>` → compile error.
- Warns on invalid nesting: `<p><div>...</div></p>` → invalid HTML structure.
- Type checks props (if using TypeScript or prop validators).
- Catches undefined variables in development mode.

This turns what would be silent runtime bugs in plain HTML into **loud compile-time errors**.

---

### Render Functions — Programmatic Rendering

Vue templates are syntactic sugar that compile down to **render functions**. In most cases, you'll never need to write render functions manually. But understanding them explains how Vue works internally.

**What a template compiles to**:
```html
<!-- Template -->
<div class="card">
  <h3>{{ title }}</h3>
  <p v-if="isVisible">{{ description }}</p>
</div>
```

```javascript
// Compiled render function (what Vue 2 actually executes — simplified)
// _c = createElement, _v = text node, _s = toString, _e = empty (comment) node
render() {
  with (this) {
    return _c('div', { staticClass: 'card' }, [
      _c('h3', [_v(_s(title))]),
      isVisible
        ? _c('p', [_v(_s(description))])
        : _e()
    ])
  }
}
```

??? vue3 "Vue 3 equivalent"
    Vue 3's compiler produces different helpers, imported from the `vue` package, and adds "patch flags" so updates can skip static parts.

    ```javascript
    import { createElementVNode as _c, createCommentVNode as _cv,
             toDisplayString as _s } from 'vue'

    render() {
      return _c('div', { class: 'card' }, [
        _c('h3', null, _s(this.title)),
        this.isVisible ? _c('p', null, _s(this.description)) : _cv('v-if', true)
      ])
    }
    ```

**When to write render functions manually**:

You'd use render functions directly when the logic to determine *what* to render is so dynamic that a declarative template becomes awkward:

```javascript
// Example: A component that renders different heading levels (h1-h6)
// based on a prop — this is clunky as a template but clean as a render fn
Vue.component('dynamic-heading', {
  props: ['level', 'text'],   // level: 1, 2, 3, 4, 5, or 6

  // Vue 2 passes `h` (createElement) INTO render as its argument
  render(h) {
    return h(`h${this.level}`, this.text);
    // Renders: <h1>text</h1> or <h2>text</h2>, etc.
  }
});
```

??? vue3 "Vue 3 equivalent"
    In Vue 3, `h` is no longer passed to `render`. You import it from `vue`, or use `Vue.h` with the CDN.

    ```javascript
    import { h } from 'vue';

    export default {
      props: ['level', 'text'],
      render() {
        return h(`h${this.level}`, this.text);
      }
    }
    ```

---

### JSX — HTML + JavaScript Combined

Vue also supports **JSX** (JavaScript XML) — a syntax extension that lets you write HTML-like markup directly inside JavaScript. JSX is the default syntax in React and an option in Vue.

```jsx
// ─── JSX in Vue 2 (similar to React) ─────────────────────────
// Needs a build step (Vue CLI + Babel JSX plugin) — JSX does not work with the CDN.

export default {
  props: ['course'],

  methods: {
    handleEnroll() {
      console.log('Enrolling in:', this.course.title);
    }
  },

  // JSX goes inside render(); `h` is injected automatically by the Babel plugin
  render() {
    return (
      <div class="course-card">
        <h3>{this.course.title}</h3>
        <p>{this.course.instructor}</p>
        <button onClick={this.handleEnroll}>Enroll</button>
      </div>
    );
  }
};
```

??? vue3 "Vue 3 equivalent"
    In Vue 3, JSX is usually written with `defineComponent` and the Composition API's `setup()`. `setup()` returns the render function.

    ```jsx
    import { defineComponent } from 'vue';

    export default defineComponent({
      props: ['course'],
      setup(props) {
        const handleEnroll = () => console.log('Enrolling in:', props.course.title);
        return () => (
          <div class="course-card">
            <h3>{props.course.title}</h3>
            <button onClick={handleEnroll}>Enroll</button>
          </div>
        );
      }
    });
    ```

    - `this.course` → `props.course` (there is no `this` in `setup`)
    - Methods become plain functions declared inside `setup`

**JSX vs Vue Template**:

| | Vue Template (`.vue`) | JSX |
|---|---|---|
| **Syntax** | HTML + directives (`v-if`, `v-for`) | JavaScript + inline HTML |
| **Familiarity** | Familiar to HTML/Django/Jinja devs | Familiar to React devs |
| **Dynamic rendering** | `v-if`, `v-for` directives | Native JS (`if`, `map()`) |
| **Compile step needed?** | Yes (via Vue compiler) | Yes (via Babel/JSX transform) |
| **When to use** | Almost always (preferred) | Complex dynamic rendering, render function replacement |

---

## Component Slots

### What are Slots?

Slots are **content distribution outlets** — they let a parent component inject its own template content into a designated location inside a child component's template.

Think of a slot like a **hole** or **placeholder** in the component's template that the parent can **fill in** with custom content.

**Without slots**, components can only be customised via props — and props can only pass data (strings, numbers, objects), not arbitrary HTML structure.

**With slots**, the parent can pass in anything: text, HTML, even other components.

---

### Basic / Default Slot

```html
<!-- BaseCard.vue — defines a slot -->
<template>
  <div class="base-card">
    <div class="card-header">
      <h2>{{ title }}</h2>
    </div>
    <div class="card-body">
      <slot></slot>   <!-- the parent's content goes here -->
    </div>
  </div>
</template>

<script>
export default {
  props: ['title']
}
</script>
```

```html
<!-- Parent — fills the slot with custom content -->
<BaseCard title="Course Overview">
  <!-- Everything between the tags goes into <slot> -->
  <p>This course covers Python fundamentals.</p>
  <ul>
    <li>Variables & Data Types</li>
    <li>Control Flow</li>
    <li>Functions</li>
  </ul>
  <button>Start Learning</button>
</BaseCard>
```

**Rendered output**:
```html
<div class="base-card">
  <div class="card-header">
    <h2>Course Overview</h2>
  </div>
  <div class="card-body">
    <p>This course covers Python fundamentals.</p>
    <ul>
      <li>Variables & Data Types</li>
      <li>Control Flow</li>
      <li>Functions</li>
    </ul>
    <button>Start Learning</button>
  </div>
</div>
```

---

### Fallback / Default Slot Content

You can provide **fallback content** that renders when the parent doesn't fill the slot:

```html
<!-- BaseCard.vue -->
<slot>
  <!-- Fallback content — shown if parent provides nothing -->
  <p class="empty-state">No content provided.</p>
</slot>
```

```html
<!-- Parent provides content → fallback is ignored -->
<BaseCard title="My Card">
  <p>Custom content here!</p>
</BaseCard>

<!-- Parent provides nothing → fallback renders -->
<BaseCard title="Empty Card" />
```

---

### Named Slots — Multiple Slots in One Component

A component can have **multiple slots**, each with a unique name:

```html
<!-- AppLayout.vue — a page layout component -->
<template>
  <div class="layout">

    <header class="layout-header">
      <slot name="header">
        <h1>Default Header</h1>   <!-- fallback -->
      </slot>
    </header>

    <main class="layout-body">
      <slot></slot>   <!-- default (unnamed) slot -->
    </main>

    <aside class="layout-sidebar">
      <slot name="sidebar"></slot>
    </aside>

    <footer class="layout-footer">
      <slot name="footer">
        <p>© 2026 IITM</p>       <!-- fallback -->
      </slot>
    </footer>

  </div>
</template>
```

**Parent filling named slots using `v-slot`**:
```html
<AppLayout>
  <!-- Fill the 'header' slot -->
  <template v-slot:header>
    <h1>Dashboard</h1>
    <nav>...</nav>
  </template>

  <!-- Fill the default slot (no name) -->
  <CourseList :courses="courses" />

  <!-- Fill the 'sidebar' slot — shorthand: #sidebar -->
  <template #sidebar>
    <RecommendedCourses />
    <ProgressTracker />
  </template>

  <!-- 'footer' slot not provided → fallback "© 2026 IITM" renders -->
</AppLayout>
```

**Shorthand**: `v-slot:header` can be written as `#header`.

---

### Scoped Slots — Child Passes Data Back to Parent

Scoped slots are the most powerful slot variant. They allow the **child component to pass data back up to the parent** within the slot — letting the parent decide how to render that data.

**Use case**: A `CourseList` component fetches and manages the courses internally, but lets the parent decide how each course should be rendered (card, row, grid, etc.).

```html
<!-- CourseList.vue — child exposes each course via scoped slot -->
<template>
  <div class="course-list">
    <div v-for="(course, index) in courses" :key="course.id">
      <!-- Pass 'course' and 'index' up to whoever fills this slot -->
      <slot :course="course" :index="index"></slot>
    </div>
  </div>
</template>
```

```html
<!-- Parent — receives the 'course' data and decides how to render it -->

<!-- Option A: Render as cards -->
<CourseList>
  <template #default="{ course }">
    <CourseCard :course="course" />
  </template>
</CourseList>

<!-- Option B: Render as a simple list row -->
<CourseList>
  <template #default="{ course, index }">
    <div class="list-row">
      {{ index + 1 }}. {{ course.title }} — {{ course.instructor }}
    </div>
  </template>
</CourseList>
```

The same `CourseList` component works with **both** layouts without any changes to the component itself. The parent controls the rendering strategy.

!!! mistake "Common mistake: using the child's data in slot content"
    ```html
    <course-card :course="mad2">
      <p>{{ course.credits }} credits</p>   <!-- error: 'course' is not defined in the parent -->
    </course-card>
    ```

    Slot content is compiled in the *parent's* scope, so it can only see the parent's data, even though it appears inside the child. Use the parent's own value (`mad2.credits`), or have the child pass its data out through a scoped slot.

---

### Slots vs Props — When to Use Which?

| Scenario | Props | Slots |
|---|---|---|
| Passing plain data (text, numbers, booleans) | Yes | No |
| Passing an object or array | Yes | No |
| Passing HTML structure | No (`v-html` only for trusted HTML) | Yes |
| Passing other components | No | Yes |
| Letting the parent control layout | No | Yes |
| Letting the parent's template use the child's data | No | Yes, a scoped slot |

---|---|---|
| Passing plain data (text, numbers, booleans) | | |
| Passing an object or array | | |
| Passing HTML structure | (use `v-html` carefully) | |
| Passing other components | | |
| Letting parent control layout/structure | | |
| Sharing child's internal data with parent's template | | Scoped Slot |

---

## Summary

!!! takeaways "Remember"
    - A template is compiled into a **render function** that returns virtual DOM nodes. You can write that function yourself with `render(h)`.
    - Render functions (and JSX) suit output that is very dynamic; templates are clearer for everything else.
    - Slots let the parent supply markup. **Named** slots give several holes; **scoped** slots let the child pass data back to that markup.

### Quick reference

| Concept | Feature | Key Point |
|---|---|---|
| **Why components?** | DRY Principle | Define once, reuse everywhere; isolate changes |
| **Parent → Child data** | `props` | Read-only in child; typed and validated |
| **Private component state** | `data()` (function) | Must be a factory function for per-instance isolation |
| **Component rendering** | `<template>` | HTML + Vue directives; compiled to render functions |
| **Text output** | `{{ expression }}` | Auto-escaped, prevents XSS |
| **Raw HTML output** | `v-html` | Bypasses escaping — trusted content only |
| **Programmatic rendering** | Render functions / JSX | For highly dynamic structures |
| **Default content injection** | `<slot>` | Parent fills placeholder in child template |
| **Multiple injection points** | Named slots (`v-slot:name` / `#name`) | Multiple holes in one component |
| **Child data to parent template** | Scoped slots (`:course="course"`) | Child exposes data; parent decides rendering |
| **Child → Parent communication** | `$emit('event', payload)` | Events flow up; props flow down |

### Component Architecture Pattern

??? abstract "Recap card"
    How the three ways of connecting components fit together in one page:

    ```html
    <!-- App.vue -->
    <NavBar />
    <CourseList :courses="courses">                 <!-- prop: data goes down -->
      <template #default="{ course }">              <!-- scoped slot: the child lends its item -->
        <CourseCard :course="course"                <!-- prop -->
                    @enroll="handleEnroll">         <!-- event: messages come up -->
          <template #actions>                       <!-- named slot: the parent supplies markup -->
            <WishlistButton />
          </template>
        </CourseCard>
      </template>
    </CourseList>
    <Footer />
    ```

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A `modal-box` component should let each parent choose the title text *and* the buttons. Props or slots?

    ??? success "Show answer"
        Slots: a named `title` slot and a named `footer` slot, because the parent supplies markup (buttons with their own click handlers), not just data. Plain strings like a title could be props, but buttons need slots.

!!! quiz "Question 2"
    In `<course-list><template v-slot:default="{ course }">{{ course.name }}</template></course-list>`, where does `course` come from?

    ??? success "Show answer"
        From the child. `course-list` renders `<slot :course="course"></slot>` inside its `v-for`, exposing each course to the parent's template. That is a scoped slot.

!!! quiz "Question 3"
    When would you write a render function instead of a template?

    ??? success "Show answer"
        When the output structure depends heavily on data, for example a heading component that renders `<h1>`…`<h6>` from a `level` prop, or a component that builds its children programmatically. For ordinary markup, templates are clearer.
