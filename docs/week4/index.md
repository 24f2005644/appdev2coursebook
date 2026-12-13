# Week 4: Vue.js Fundamentals

This week covers Vue’s declarative rendering model, the ViewModel pattern, reusable components, and the mechanisms behind Vue reactivity.

!!! info "Why this week matters"
    This is your first Vue week. Everything from here on uses the ideas in these four pages: templates, reactivity and components.

- **Builds on:** [Week 3: Frontend Architecture and State](../week3/index.md)
- **Leads to:** [Week 5: Using APIs](../week5/index.md)

## How the topics fit together

```mermaid
flowchart LR
    A[Declarative templates and directives] --> B[Vue instance as ViewModel: data, computed, methods, watch]
    B --> C[Components: props down, events up]
    C --> C2[Templates, render functions, slots]
    B --> D[Reactivity: getters/setters, track and trigger]
    D --> E["Vue 2 caveats: $set"]
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [Declarative rendering](01_declarative_rendering.md) | ~20 min |
| 2 | [The ViewModel pattern and Vue](02_viewmodel_and_vue.md) | ~15 min |
| 3 | [Vue components](03_vue_components.md) | ~15 min |
| 4 | [Templates, render functions and slots](04_templates_render_functions_and_slots.md) | ~15 min |
| 5 | [Reactivity under the hood](05_reactivity_under_the_hood.md) | ~19 min |

**Total: about 84 minutes** of core reading, plus time to try the examples.


## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. Declarative rendering

- You change **data**, and Vue updates the **DOM**. You never call `querySelector` to update the page.
- `:attr="expr"` binds an attribute to data. `@event="handler"` listens. `v-model` does both for form inputs.
- `v-if` adds and removes elements (lifecycle hooks run). `v-show` toggles `display: none` (cheap to flip often).
- Always give `v-for` items a **stable, unique** `:key` (an id, not the index).
- Vue renders through a virtual DOM and patches only what changed.

### 2. The ViewModel pattern and Vue

- **Model** = server data. **View** = template. **ViewModel** = the Vue instance that holds UI state and connects the two.
- `computed` = derived values, cached, no side effects. `methods` = actions. `watch` = side effects when something changes (API calls, saving).
- Keep the template free of logic: move expressions longer than a few words into `computed`.
- Vue 2: `new Vue({ el: '#app', ... })`. Vue 3: `createApp({...}).mount('#app')`.

### 3. Vue components

- Props go **down**, events go **up**. A child never modifies its props directly.
- A component's `data` must be a **function**, so each instance gets its own copy.
- In HTML pages (CDN), write components in kebab-case with a closing tag: `<course-card></course-card>`.
- Register global components *before* `new Vue(...)`.

### 4. Templates, render functions and slots

- A template is compiled into a **render function** that returns virtual DOM nodes. You can write that function yourself with `render(h)`.
- Render functions (and JSX) suit output that is very dynamic; templates are clearer for everything else.
- Slots let the parent supply markup. **Named** slots give several holes; **scoped** slots let the child pass data back to that markup.

### 5. Reactivity under the hood

- Getter → *track* who read the value. Setter → *trigger* everyone who depends on it.
- Vue 2 converts each property in `data` into a getter and setter when the instance is created.
- **Vue 2 caveats**: it can't detect *new* properties or *index assignments* on arrays. Use `this.$set` or `splice`, or declare every key up front.
- Updates are batched: the DOM updates on the next tick, not immediately. Use `this.$nextTick()` to run code after it.
- Vue 3 uses `Proxy` and detects additions and deletions automatically.
