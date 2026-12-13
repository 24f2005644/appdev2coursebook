# Single File Components

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain the limits of global, string-template components.
    - Describe the three blocks of a `.vue` file and what `scoped` styles do.
    - Explain what a build tool does with SFCs.
    - Scaffold and run a Vue 2 project with Vue CLI and npm.

!!! prereq "Before you start"
    [Vue components](../week4/03_vue_components.md). This page explains why the CDN style stops scaling.

!!! question "Start with a problem"
    One `components.js` file holds 15 components. Every template is a string in backticks with no syntax highlighting, and all the CSS is global, so styling one component changes another.

    Single File Components keep each component's template, logic and style together in its own `.vue` file.

---

## Where CDN components stop scaling

`Vue.component(...)` with a template string is fine for a page or two. In a real app, four problems appear:

| Problem | What happens |
|---|---|
| **One global namespace** | Every component name is global. Registering `course-card` twice silently replaces the first. |
| **Templates are strings** | The editor sees one long string: no HTML highlighting, no completion for `v-if` or `v-for`, no warning about a missing `</div>`. |
| **Global CSS** | A `h2 { color: red }` meant for one component turns every `h2` on the page red. |
| **No build step** | No `import` between files, no npm packages, no minifying, no instant reload while you edit. |

```javascript
// components.js: everything global, every template a string
Vue.component("course-card", {
  props: ["course"],
  template: `
    <div class="card">
      <h2>{{ course.title }}</h2>
      <p>{{ course.credits }} credits</p>
    </div>
  `,
});
```

## A .vue file

A **Single File Component** (SFC) puts one component in one `.vue` file with three blocks:

```vue
<!-- src/components/CourseCard.vue -->
<template>
  <div class="card">
    <h2>{{ course.title }}</h2>
    <p>{{ course.credits }} credits</p>
    <button @click="$emit('enrol', course.id)">Enrol</button>
  </div>
</template>

<script>
export default {
  name: "CourseCard",
  props: {
    course: { type: Object, required: true },
  },
};
</script>

<style scoped>
.card { border: 1px solid #ccc; border-radius: 8px; padding: 1rem; }
h2 { color: steelblue; }          /* only this component's h2 */
</style>
```

| Block | Holds | Notes |
|---|---|---|
| `<template>` | The HTML, with all Vue directives | In Vue 2, exactly **one root element** |
| `<script>` | The component options, `export default { ... }` | A normal ES module: it can `import` other files and packages |
| `<style>` | CSS | `scoped` limits it to this component; `lang="scss"` lets you use Sass |

A parent imports the file and registers it *locally*, so the name only exists where it's used:

```vue
<template>
  <div>
    <course-card v-for="c in courses" :key="c.id" :course="c" @enrol="enrol" />
  </div>
</template>

<script>
import CourseCard from "./CourseCard.vue";

export default {
  components: { CourseCard },     // usable as <course-card> or <CourseCard>
  data() {
    return { courses: [{ id: 1, title: "MAD2", credits: 4 }] };
  },
  methods: {
    enrol(id) { console.log("enrol in", id); },
  },
};
</script>
```

### How `scoped` works

The compiler gives each component a unique attribute, adds it to every element in that component's template, and adds it to every selector in its scoped CSS:

```html
<!-- what you write -->
<style scoped> h2 { color: steelblue; } </style>

<!-- what reaches the browser -->
<h2 data-v-7ba5bd90>MAD2</h2>
<style> h2[data-v-7ba5bd90] { color: steelblue; } </style>
```

Another component's `h2` doesn't have that attribute, so the rule can't match it. Without `scoped`, the block is ordinary global CSS.

!!! mistake "Common mistake: expecting scoped styles to reach into child components"
    Scoped CSS applies to this component's own elements, plus the *root* element of each child. It won't style elements deeper inside a child component. To reach them, use the deep selector, `.card ::v-deep h2 { ... }` in Vue 2 (`:deep(h2)` in Vue 3), or give the child a prop or class to style itself.

### Is this still separation of concerns?

Putting HTML, JavaScript and CSS in one file looks like the opposite of what you were taught. But the template, logic and style of one course card change together; splitting them by file type just spreads one feature across three places.

| Split by file type | Split by component |
|---|---|
| `index.html`, `styles.css`, `app.js` | `CourseCard.vue`, `NavBar.vue`, `LoginForm.vue` |
| One feature is spread over three files | One feature is in one file |
| Deleting a feature means hunting through all three | Delete one file |
| CSS is global | CSS is scoped per component |

The concern being separated is the *feature*, not the language.

## Building a project

Browsers can't read `.vue` files. A **build tool** turns them into plain JavaScript and CSS:

```mermaid
flowchart LR
    V[".vue files<br/>+ imports from node_modules"] --> B["Build tool<br/><small>split the blocks, compile templates<br/>to render functions, scope the CSS,<br/>bundle and minify</small>"]
    B --> D["dist/<br/><small>index.html, app.js, app.css</small>"]
```

| Tool | Notes |
|---|---|
| **Vue CLI** (webpack) | The standard for Vue 2 projects, and what this course uses. Now in maintenance mode. |
| **Vite** | The standard for Vue 3; very fast dev server using the browser's native modules. |
| **webpack** | The configurable bundler underneath Vue CLI. |
| **esbuild** | A very fast compiler written in Go; Vite uses it internally. |

### Creating a Vue 2 project

[npm](../week2/02_modularity_and_oop.md) installs the packages, and Vue CLI generates the project:

```bash
npm install -g @vue/cli
vue create my-project        # pick "Default ([Vue 2] babel, eslint)",
                             # or "Manually select features" to add Router, Vuex, unit tests
cd my-project
npm run serve                # dev server with instant reload at http://localhost:8080
```

```
my-project/
├── package.json          dependencies and npm scripts
├── package-lock.json     exact installed versions (commit it)
├── node_modules/         installed packages (never commit it)
├── public/index.html     the one HTML page the app mounts into
└── src/
    ├── main.js           creates the root Vue instance
    ├── App.vue           the root component
    └── components/       your .vue files
```

| Command | Does |
|---|---|
| `npm install` | Installs everything listed in `package.json` (run it after cloning) |
| `npm install axios` | Adds a package and records it in `package.json` |
| `npm run serve` | Development: fast rebuilds, readable errors, source maps, Vue DevTools |
| `npm run build` | Production: minified, optimised files in `dist/`, ready to deploy |
| `npm run lint` | Checks code style with ESLint |

??? vue3 "Vue 3 equivalent: Vite + create-vue"
    Vue CLI is in maintenance mode. New Vue 3 projects are scaffolded with `create-vue`, which uses Vite:

    ```bash
    npm create vue@latest my-project
    cd my-project
    npm install
    npm run dev          # instead of npm run serve
    ```

    - Build tool: Vite instead of Webpack, so the dev server starts almost instantly.
    - `index.html` sits in the project root instead of `public/`, and the config file is `vite.config.js`.
    - Optional extras: Vue Router 4, **Pinia** (instead of Vuex), and Vitest (instead of Jest).

## Summary

!!! takeaways "Remember"
    - Global `Vue.component` names can collide, template strings get no editor help, and CSS leaks between components.
    - A `.vue` file = `<template>` + `<script>` (`export default {...}`) + `<style scoped>`.
    - Browsers can't read `.vue` files. A build tool (Vue CLI/Webpack, or Vite for Vue 3) compiles them.
    - In Vue 2, a template must have **exactly one root element**.
    - Vue CLI commands: `vue create app`, `npm run serve` (dev), `npm run build` (production into `dist/`).

??? abstract "Recap card"
    | Problem with `Vue.component` + string templates | How single-file components fix it |
    |---|---|
    | Global names can collide | Register components locally in `<script>` |
    | Templates are strings, with no editor support | A real `<template>` block with highlighting and checks |
    | CSS leaks across the app | `<style scoped>` |
    | No build step | A build step (Vue CLI with webpack for Vue 2; Vite for Vue 3) compiles `.vue` files |

    Organise by feature (one component per file), not by file type.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    This SFC template fails to compile in Vue 2. Why?

    ```html
    <template>
      <h1>Title</h1>
      <p>Body</p>
    </template>
    ```

    ??? success "Show answer"
        Vue 2 templates need exactly one root element. Wrap them in a single `<div>`. (Vue 3 allows several root elements.)

!!! quiz "Question 2"
    What does `<style scoped>` do behind the scenes?

    ??? success "Show answer"
        Vue adds a unique attribute such as `data-v-3ba67c28` to the component's elements and rewrites the CSS selectors to include it, so the styles only match this component.

!!! quiz "Question 3"
    Which folder should never be committed to Git in a Vue CLI project, and why?

    ??? success "Show answer"
        `node_modules/`. It's huge and can be recreated from `package.json` and `package-lock.json` with `npm install`. The build output `dist/` is usually left out too.

!!! quiz "Question 4"
    You add `import CourseCard from "./CourseCard.vue"` to a parent, but `<course-card>` renders as an unknown element and the console warns "Unknown custom element". What did you forget?

    ??? success "Show answer"
        Registering it. Importing only brings the object into the file; add `components: { CourseCard }` to the parent's options so its template can use it.
