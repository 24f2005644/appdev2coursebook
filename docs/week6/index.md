# Week 6: Storage, Forms, Components, and Testing

This week explores client-side persistence, form validation, Vue Single File Components, modern frontend tooling, and testing strategies.

!!! info "Why this week matters"
    These are the everyday skills of a working Vue app: remembering data across reloads, validating forms, organising code into `.vue` files, and testing it.

- **Builds on:** [Week 5: Using APIs](../week5/index.md)
- **Leads to:** [Week 7: Vue Application Architecture](../week7/index.md)

## How the topics fit together

```mermaid
flowchart LR
    A[localStorage and cookies] --> E[A Vue app ready for real users]
    B[Form validation with v-model and computed] --> E
    C[Single File Components and Vue CLI] --> E
    D[Testing with Vue Test Utils] --> E
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [Persistent storage](01_persistent_storage.md) | ~10 min |
| 2 | [Form validation](02_form_validation.md) | ~12 min |
| 3 | [Single File Components](03_sfc_components.md) | ~12 min |
| 4 | [Testing Vue applications](04_testing_vue.md) | ~13 min |

**Total: about 47 minutes** of core reading, plus time to try the examples.


## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. Persistent storage

- Reload the page and every `data()` value starts again from scratch.
- **Cookies**: small, sent to the server with every request. **localStorage**: about 5 MB, kept until cleared. **sessionStorage**: lasts for one tab. **IndexedDB**: large, structured, asynchronous.
- Web Storage stores **strings** only, so use `JSON.stringify` and `JSON.parse`.
- Load in `data()` (or `created`), save in a `watch` (`deep: true` for objects).
- Never store secrets you can't afford to leak. Any script on the page can read `localStorage`.

### 2. Form validation

- Client-side validation = fast feedback. Server-side validation = actual protection. You need both.
- `v-model.trim`, `.number` and `.lazy` clean input as it's bound.
- Derive errors in `computed`, so they update automatically as the user types.
- Show an error only after the field is touched or the form is submitted, so users aren't scolded before they start.
- `novalidate` turns off the browser's own popups so your Vue messages are the only ones shown.

### 3. Single File Components

- Global `Vue.component` names can collide, template strings get no editor help, and CSS leaks between components.
- A `.vue` file = `<template>` + `<script>` (`export default {...}`) + `<style scoped>`.
- Browsers can't read `.vue` files. A build tool (Vue CLI/Webpack, or Vite for Vue 3) compiles them.
- In Vue 2, a template must have **exactly one root element**.
- Vue CLI commands: `vue create app`, `npm run serve` (dev), `npm run build` (production into `dist/`).

### 4. Testing Vue applications

- Many fast unit tests at the bottom, fewer slow end-to-end tests at the top.
- A test = arrange (fixture) → act (trigger an event) → assert (`expect`).
- Vue 2 uses Vue Test Utils **v1**: `mount(Comp, { propsData: {...} })`.
- `await` after `trigger`/`setValue`, because Vue updates the DOM asynchronously.
- `shallowMount` stubs child components to test one component in isolation.
