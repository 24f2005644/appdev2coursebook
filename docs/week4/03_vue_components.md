# Vue components

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain why components help (reuse, refactoring, isolation).
    - Define a component with `Vue.component` and use it in an HTML page.
    - Pass data down with props and send events up with `$emit`.
    - Explain why a component's `data` must be a function.

!!! prereq "Before you start"
    [The ViewModel pattern and Vue](02_viewmodel_and_vue.md).

!!! question "Start with a problem"
    Your course page shows twelve course cards. Each is the same 20 lines of HTML, copied twelve times. Now the design changes: every card needs a "Wishlist" button. You edit twelve places, and miss one.

    Components let you write the card once, give it data (props), and reuse it anywhere.

---

## Motivations: Code Reuse & Refactoring (DRY Principle)

### The Problem: Repetition in UI

Imagine building a course listing page for the IITM portal. Without components, you'd write something like this:

```html
<!-- Without components — copy-pasting the same HTML block repeatedly -->

<div class="course-card">
  <img src="/courses/python.jpg" alt="Python">
  <h3>Introduction to Python</h3>
  <p>Dr. Arpit Gupta · 12 weeks</p>
  <span class="tag">Beginner</span>
  <button>Enroll</button>
</div>

<div class="course-card">
  <img src="/courses/ml.jpg" alt="Machine Learning">
  <h3>Machine Learning Foundations</h3>
  <p>Dr. Priya Rajan · 16 weeks</p>
  <span class="tag">Intermediate</span>
  <button>Enroll</button>
</div>

<div class="course-card">
  <img src="/courses/dbms.jpg" alt="DBMS">
  <h3>Database Management</h3>
  <p>Dr. Srinivasan · 10 weeks</p>
  <span class="tag">Beginner</span>
  <button>Enroll</button>
</div>

<!-- ... 20 more courses? Copy-paste 20 more times? -->
```

**Problems with this approach**:
- If you want to add a "Wishlist" button to every card → edit every single copy.
- If a CSS class name changes → hunt down every occurrence.
- The HTML file balloons to thousands of lines for a real catalogue.
- One typo → one broken card (hard to spot).

---

### Motivation 1: Reuse (DRY — Don't Repeat Yourself)

> **DRY Principle**: Every piece of knowledge (logic, structure, style) must have a **single, unambiguous, authoritative representation** within a system.

**With a component** (Vue 2 from a CDN — the way this course writes components first):
```javascript
// Defined ONCE, registered globally
Vue.component('course-card', {
  props: ['course'],
  template: `
    <div class="course-card">
      <img :src="course.thumbnail" :alt="course.title">
      <h3>{{ course.title }}</h3>
      <p>{{ course.instructor }} · {{ course.duration }} weeks</p>
      <span class="tag">{{ course.level }}</span>
      <button @click="$emit('enroll', course.id)">Enroll</button>
    </div>
  `
});
```

```html
<!-- Parent page (inside <div id="app">) — clean and expressive -->
<course-card v-for="course in courses" :key="course.id" :course="course" @enroll="handleEnroll"></course-card>
```

!!! mistake "Common mistake: `<CourseCard />` in an HTML page"
    When the template is written directly in your `.html` file (the CDN setup), the **browser** parses it before Vue does. Browsers lowercase tag names and don't understand self-closing custom tags. So:

    - ✅ `<course-card ...></course-card>` — kebab-case with a closing tag
    - ❌ `<CourseCard ... />` — works only inside `template:` strings and `.vue` files

    Later in the course (Weeks 6–7) you'll move this component into its own `CourseCard.vue` file, where `<CourseCard />` is fine.

Now adding a "Wishlist" button means editing **one place** — the `course-card` component. All 20+ card instances update automatically.

**Real-world component reuse patterns**:

| Pattern | Example |
|---|---|
| **Card components** | IITM portal course cards, Amazon product tiles, Twitter posts |
| **Navigation items** | Sidebar links, breadcrumbs, tab bars |
| **Form controls** | Custom `<DatePicker>`, `<RatingStars>`, `<SearchInput>` |
| **Layout wrappers** | `<PageLayout>`, `<Modal>`, `<Accordion>` |
| **Notification/badges** | `<Toast>`, `<Badge count="5">`, `<Alert type="error">` |

---

### Motivation 2: Refactoring

**Refactoring** means restructuring code to improve its internal quality **without changing external behaviour**. Components enable this at scale.

**Before refactoring** (monolithic single-file page):
```
index.html — 1,500 lines
├── Navigation HTML (lines 1–80)
├── Hero banner HTML (lines 81–140)
├── Course listing HTML (lines 141–900)  ← massive and unwieldy
├── Footer HTML (lines 901–980)
└── <script> with 400 lines of Vue logic
```

**After refactoring** (componentised):
```
App.vue
├── <NavBar />         →  components/NavBar.vue       (80 lines)
├── <HeroBanner />     →  components/HeroBanner.vue   (60 lines)
├── <CourseList />     →  components/CourseList.vue   (50 lines)
│     └── <CourseCard /> → components/CourseCard.vue (40 lines)
└── <Footer />         →  components/Footer.vue       (80 lines)
```

**Benefits of refactoring into components**:
- **Isolation**: A bug in `CourseCard` cannot break `NavBar`.
- **Parallel development**: Team members can work on different components simultaneously without conflicts.
- **Readability**: `App.vue` becomes a high-level description of the page structure.
- **Testability**: Each component can be unit-tested in isolation.
- **Replaceability**: Swap out `NavBar.vue` entirely without touching anything else.

---

## Vue Component Structure (Props, Data, Template)

### The Three Pillars of a Component

A Vue component is a **self-contained, reusable unit** that bundles together:

```
┌─────────────────────────────────────────────────────────────────┐
│                        Vue Component                            │
│                                                                 │
│  ┌─────────────┐    ┌──────────────────┐    ┌───────────────┐  │
│  │   PROPS     │    │      DATA        │    │   TEMPLATE    │  │
│  │             │    │                  │    │               │  │
│  │  Inputs     │    │  Private state   │    │  HTML markup  │  │
│  │  from       │───►│  + computed      │───►│  rendered to  │  │
│  │  parent     │    │  + methods       │    │  the DOM      │  │
│  │             │    │  + watchers      │    │               │  │
│  └─────────────┘    └──────────────────┘    └───────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

### Props — The Component's Public Interface

**Props** (short for *properties*) are the mechanism by which a **parent component passes data down to a child component**.

Think of props as **function parameters** — they let the parent customise how each instance of a component renders and behaves.

```javascript
// CourseCard.vue — Child component
export default {
  name: 'CourseCard',

  props: {
    // Simple type declaration
    title: String,

    // With validation rules
    instructor: {
      type: String,
      required: true,
    },
    duration: {
      type: Number,
      default: 12,
    },
    level: {
      type: String,
      default: 'Beginner',
      validator(value) {
        return ['Beginner', 'Intermediate', 'Advanced'].includes(value);
      }
    },
    thumbnailUrl: {
      type: String,
      required: true,
    }
  }
}
```

**Parent passing props**:
```html
<!-- Static prop value -->
<CourseCard title="Intro to Python" instructor="Dr. Arpit" :duration="12" />

<!-- Dynamic prop (from parent's data) -->
<CourseCard
  v-for="course in courses"
  :key="course.id"
  :title="course.title"
  :instructor="course.instructor"
  :duration="course.duration"
  :level="course.level"
  :thumbnailUrl="course.thumbnail"
/>
```

**Critical rule — Props are read-only in the child**:
```javascript
// ❌ NEVER mutate a prop directly in the child
this.title = "New Title";  // Vue will warn about this

// ✅ If you need to modify it locally, copy it into local data
data() {
  return {
    localTitle: this.title  // copy prop → local data
  }
}
```

**Prop Types Supported**:
`String`, `Number`, `Boolean`, `Array`, `Object`, `Date`, `Function`, `Symbol`

---

### Data — Private, Encapsulated State

The `data()` function returns the **component instance's private reactive state**. This state is:
- **Isolated**: Not accessible from outside the component (unless sent to the parent with `$emit`).
- **Reactive**: Changes trigger the component's template to re-render.
- **Instance-scoped**: Each component instance gets its own separate copy of `data`.

```javascript
// CourseCard.vue
export default {
  props: ['course'],

  data() {
    return {
      // Private UI state — not passed in from outside
      isWishlisted: false,
      isEnrolling: false,
      showDetails: false,
    }
  },

  computed: {
    wishlistIcon() {
      return this.isWishlisted ? '❤️' : '🤍';
    }
  },

  methods: {
    toggleWishlist() {
      this.isWishlisted = !this.isWishlisted;
    },
    async enroll() {
      this.isEnrolling = true;
      await api.enroll(this.course.id);
      this.isEnrolling = false;
      this.$emit('enrolled', this.course.id);
    }
  }
}
```

**Why `data` must be a function (not a plain object)**:

```javascript
// ❌ WRONG — plain object (shared between ALL instances)
data: {
  isWishlisted: false   // all 20 cards share the same object!
}

// ✅ CORRECT — factory function (each instance gets its own copy)
data() {
  return {
    isWishlisted: false   // each card has its own independent copy
  }
}
```

If `data` were a plain object, toggling `isWishlisted` on one card would toggle it on **every** card simultaneously — because they'd all reference the same object in memory.

---

### Template — The Component's HTML Blueprint

The `template` defines how the component's data and props are **rendered to HTML**. It is the View layer of the component's mini-MVVM.

```html
<!-- CourseCard.vue — Full SFC (Single File Component) -->
<template>
  <div class="course-card" :class="{ 'is-wishlisted': isWishlisted }">

    <img :src="course.thumbnailUrl" :alt="course.title" class="thumbnail" />

    <div class="card-body">
      <h3 class="course-title">{{ course.title }}</h3>
      <p class="meta">{{ course.instructor }} · {{ course.duration }} weeks</p>
      <span class="level-badge" :class="'level-' + course.level.toLowerCase()">
        {{ course.level }}
      </span>
    </div>

    <div class="card-actions">
      <button class="wishlist-btn" @click="toggleWishlist">
        {{ wishlistIcon }}
      </button>
      <button
        class="enroll-btn"
        :disabled="isEnrolling"
        @click="enroll"
      >
        {{ isEnrolling ? 'Enrolling...' : 'Enroll Now' }}
      </button>
    </div>

  </div>
</template>
```

---

### Single File Components (SFC) — The `.vue` File

Vue's recommended way to write components puts template, script, and style all in **one `.vue` file**:

```
CourseCard.vue
├── <template>  ← HTML structure
├── <script>    ← JavaScript logic (props, data, methods, computed)
└── <style>     ← CSS scoped to this component only
```

```html
<template>
  <div class="card">{{ course.title }}</div>
</template>

<script>
export default {
  name: 'CourseCard',
  props: { course: Object },
  data() {
    return { isWishlisted: false }
  }
}
</script>

<style scoped>
/* 'scoped' means these styles ONLY apply to this component */
.card {
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 1rem;
}
</style>
```

**`<style scoped>`**: Vue generates a unique attribute (e.g., `data-v-3ba67c28`) and rewrites CSS selectors to `.card[data-v-3ba67c28]` — so styles don't leak out and clash with other components.

---

### Component Registration

Before using a component, it must be **registered**:

```javascript
// A component is just an options object
const CourseCard = { props: ['course'], template: '<div>{{ course.title }}</div>' };

// ─── Global Registration (available everywhere in the app) ───
// Must run BEFORE `new Vue(...)` creates the root instance.
Vue.component('course-card', CourseCard);

new Vue({ el: '#app' });

// ─── Local Registration (only available where it is listed) ───
new Vue({
  el: '#app',
  components: {
    'course-card': CourseCard
  }
});

// With build tools (Weeks 6–7), CourseCard comes from a .vue file instead:
// import CourseCard from './CourseCard.vue';
// export default { components: { CourseCard } }
```

??? vue3 "Vue 3 equivalent"
    Vue 3 has no global `Vue.component`. Components are registered on the app instance that `createApp` returns.

    ```javascript
    const app = Vue.createApp({});
    app.component('course-card', CourseCard);   // global for THIS app only
    app.mount('#app');
    ```

    - `Vue.component(...)` → `app.component(...)`. Two apps on one page no longer share components.
    - Local registration (`components: { ... }`) is the same in both versions.

**Try it — a complete component example** (props down, events up):

``` { .html .runnable title="components.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <style>
    body { font-family: sans-serif; padding: 1rem; }
    .course-card { border: 1px solid #ccc; border-radius: 8px; padding: .5rem 1rem; margin: .5rem 0; }
    .enrolled { border-color: #42b883; background: #f1fbf6; }
  </style>
</head>
<body>
  <div id="app">
    <p>Enrolled in {{ enrolledIds.length }} course(s)</p>
    <!-- kebab-case + closing tag, because the browser parses this HTML first -->
    <course-card
      v-for="course in courses"
      :key="course.id"
      :course="course"
      :enrolled="enrolledIds.includes(course.id)"
      @enroll="handleEnroll">
    </course-card>
  </div>

  <script>
    Vue.component('course-card', {
      props: {
        course: { type: Object, required: true },
        enrolled: { type: Boolean, default: false }
      },
      data() {
        return { isWishlisted: false };   // private to EACH card
      },
      template: `
        <div class="course-card" :class="{ enrolled: enrolled }">
          <h3>{{ course.title }}</h3>
          <p>{{ course.instructor }} · {{ course.duration }} weeks</p>
          <button @click="isWishlisted = !isWishlisted">{{ isWishlisted ? '❤️' : '🤍' }}</button>
          <button :disabled="enrolled" @click="$emit('enroll', course.id)">
            {{ enrolled ? 'Enrolled' : 'Enroll' }}
          </button>
        </div>
      `
    });

    new Vue({
      el: '#app',
      data: {
        enrolledIds: [],
        courses: [
          { id: 1, title: 'Introduction to Python', instructor: 'Dr. Gupta', duration: 12 },
          { id: 2, title: 'Machine Learning Foundations', instructor: 'Dr. Rajan', duration: 16 },
          { id: 3, title: 'Database Management', instructor: 'Dr. Srinivasan', duration: 10 }
        ]
      },
      methods: {
        handleEnroll(id) { this.enrolledIds.push(id); }
      }
    });
  </script>
</body>
</html>
```

Click the 🤍 on one card: only that card changes, because each instance gets its own `data()`.

**When to use which**:
- **Global**: Truly universal UI primitives (e.g., `<BaseButton>`, `<BaseInput>`).
- **Local**: Feature-specific components. Preferred — better for tree-shaking (unused components aren't bundled).

---

### Component Communication Patterns

Components communicate through a well-defined system:

```
        Parent
          │
          │  Props (data flows DOWN ↓)
          ▼
        Child
          │
          │  $emit (events flow UP ↑)
          ▼
        Parent

```

**Child emitting events to parent**:
```javascript
// Child: CourseCard.vue
methods: {
  enroll() {
    this.$emit('enroll', this.course.id);  // emit event with payload
  }
}
```

```html
<!-- Parent: CoursePage.vue -->
<CourseCard
  :course="course"
  @enroll="handleEnroll"    <!-- listen for the emitted event -->
/>
```

```javascript
// Parent
methods: {
  handleEnroll(courseId) {
    console.log(`Enrolling in course: ${courseId}`);
  }
}
```

---

## Summary

!!! takeaways "Remember"
    - Props go **down**, events go **up**. A child never modifies its props directly.
    - A component's `data` must be a **function**, so each instance gets its own copy.
    - In HTML pages (CDN), write components in kebab-case with a closing tag: `<course-card></course-card>`.
    - Register global components *before* `new Vue(...)`.

**Next:** [Templates, render functions and slots](04_templates_render_functions_and_slots.md).

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A child component does `this.title = 'New'` where `title` is a prop. What happens, and what should it do instead?

    ??? success "Show answer"
        Vue warns that you are mutating a prop, and the change is overwritten the next time the parent re-renders. Either copy the prop into local `data`, or `$emit('update-title', 'New')` and let the parent change its own data.

!!! quiz "Question 2"
    Your page has `<CourseCard :course="c" />` inside `<div id="app">` in an HTML file, and nothing renders. Why?

    ??? success "Show answer"
        The browser parses the HTML first. It lowercases the tag to `<coursecard>` and doesn't support self-closing custom tags, so Vue never sees a `CourseCard`. Use `<course-card :course="c"></course-card>`.

!!! quiz "Question 3"
    Child: `this.$emit('enroll', course.id)`. Write the parent tag that calls `handleEnroll(id)`.

    ??? success "Show answer"
        `<course-card :course="course" @enroll="handleEnroll"></course-card>`. Vue passes the emitted id as the first argument.
