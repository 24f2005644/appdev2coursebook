# Vue 2 vs Vue 3 cheat sheet

This course teaches **Vue 2** (loaded from a CDN, then with Vue CLI). Most tutorials and documentation you'll find online today use **Vue 3**. This page maps one to the other, so you can read Vue 3 material and write Vue 2 code, or the other way round.

!!! objectives "When to use this page"
    - You found a Vue 3 snippet online (`createApp`, `ref()`, `<script setup>`) and need the Vue 2 version for your assignment or project.
    - You want to know which of your Vue 2 skills carry over to Vue 3. Almost all of them do.

!!! tip "The good news"
    Templates (`v-if`, `v-for`, `v-model`, `:prop`, `@event`, slots) and the **Options API** (`data`, `computed`, `methods`, `watch`, lifecycle hooks) are almost identical in both versions. The differences are mostly in **how an app is created**, **a few renamed hooks**, and **the ecosystem libraries**.

## CDN links

=== "Vue 2 (this course)"

    ```html
    <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/vue-router@3.6.5/dist/vue-router.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/vuex@3.6.2/dist/vuex.js"></script>
    ```

=== "Vue 3"

    ```html
    <script src="https://unpkg.com/vue@3/dist/vue.global.js"></script>
    <script src="https://unpkg.com/vue-router@4"></script>
    <!-- Pinia needs vue-demi first when used from a CDN -->
    ```

!!! mistake "Common mistake: mixing versions"
    `vue@3` with `vue-router@3`, or `vue@2` with `vuex@4`, fails with confusing errors such as *"Cannot read properties of undefined"*. Vue 2 pairs with **Router 3 + Vuex 3**. Vue 3 pairs with **Router 4 + Pinia (or Vuex 4)**. Also pin a version (`vue@2.7.16`, not `vue`), because the unversioned URL now serves Vue 3.

## Creating the app

| Task | Vue 2 | Vue 3 |
|---|---|---|
| Create + mount | `new Vue({ el: '#app', data: {...} })` | `Vue.createApp({ data() {...} }).mount('#app')` |
| Mount later | `vm.$mount('#app')` | `app.mount('#app')` |
| Root `data` | object **or** function | must be a function |
| Global component | `Vue.component('x', {...})` | `app.component('x', {...})` |
| Plugin | `Vue.use(VueRouter)` | `app.use(router)` |
| Global property | `Vue.prototype.$api = api` | `app.config.globalProperties.$api = api` |
| Custom delimiters | `delimiters: ['${', '}']` | `compilerOptions: { delimiters: ['${', '}'] }` |
| Render function | `render(h) { return h('div') }` | `import { h } from 'vue'`; `render() { return h('div') }` |

## Lifecycle hooks

| Vue 2 | Vue 3 (Options API) | Vue 3 (Composition API) |
|---|---|---|
| `beforeCreate` / `created` | same | code directly inside `setup()` |
| `beforeMount` / `mounted` | same | `onBeforeMount` / `onMounted` |
| `beforeUpdate` / `updated` | same | `onBeforeUpdate` / `onUpdated` |
| **`beforeDestroy`** | **`beforeUnmount`** | `onBeforeUnmount` |
| **`destroyed`** | **`unmounted`** | `onUnmounted` |

## Reactivity

| Situation | Vue 2 | Vue 3 |
|---|---|---|
| How it works | `Object.defineProperty` getters/setters | `Proxy` |
| Add a new property | `this.$set(obj, 'key', val)` | `obj.key = val` just works |
| Set array item by index | `this.$set(arr, i, val)` or `splice` | `arr[i] = val` just works |
| Delete a property | `this.$delete(obj, 'key')` | `delete obj.key` |
| Standalone reactive object | `Vue.observable({...})` | `reactive({...})` / `ref(value)` |

## Components

| Feature | Vue 2 | Vue 3 |
|---|---|---|
| Root elements in a template | exactly **one** | several allowed (fragments) |
| `v-model` on a component | `value` prop + `input` event (configurable with `model:`) | `modelValue` prop + `update:modelValue` event |
| Two-way bound prop | `:title.sync="x"` | `v-model:title="x"` |
| Declaring events | optional | `emits: ['enroll']` recommended |
| Event bus | `new Vue()` as a bus with `$on` / `$emit` | removed: use a store or a small library such as `mitt` |
| Filters | `{{ price \| currency }}` | removed: use a method or computed |
| Teleport (render elsewhere in the DOM) | not built in | `<teleport to="body">` |

## Composition API at a glance (Vue 3)

You don't need this for the course, but you'll see it everywhere online. Here is the same component written both ways:

=== "Vue 2 — Options API"

    ```javascript
    export default {
      props: ['start'],
      data() {
        return { count: this.start };
      },
      computed: {
        double() { return this.count * 2; }
      },
      methods: {
        increment() { this.count++; }
      },
      mounted() {
        console.log('ready');
      }
    };
    ```

=== "Vue 3 — `<script setup>`"

    ```vue
    <script setup>
    import { ref, computed, onMounted } from 'vue';

    const props = defineProps(['start']);
    const count = ref(props.start);              // data
    const double = computed(() => count.value * 2);
    function increment() { count.value++; }      // methods
    onMounted(() => console.log('ready'));
    </script>
    ```

The mapping to remember: `data` → `ref()` / `reactive()`, `computed:` → `computed()`, `methods:` → plain functions, `this.x` → `x.value` (but just `x` inside the template).

## Ecosystem

| Need | Vue 2 | Vue 3 |
|---|---|---|
| Routing | Vue Router 3: `new VueRouter({ mode: 'history', routes })` | Vue Router 4: `createRouter({ history: createWebHistory(), routes })` |
| Catch-all route | `path: '*'` | `path: '/:pathMatch(.*)*'` |
| State management | Vuex 3: `new Vuex.Store({...})` | Pinia: `defineStore(...)` (or Vuex 4) |
| Project scaffolding | Vue CLI: `vue create app`, `npm run serve` | create-vue / Vite: `npm create vue@latest`, `npm run dev` |
| Unit testing | Vue Test Utils **v1** + Jest (`propsData`, `localVue`) | Vue Test Utils **v2** + Vitest (`props`, `global.plugins`) |
| SSR framework | Nuxt 2 | Nuxt 3 |

!!! takeaways "Key takeaways"
    - Write your course code in **Vue 2**: `new Vue`, `Vue.component`, `beforeDestroy`, Vuex 3, Router 3.
    - When you read Vue 3 code, translate `createApp` → `new Vue`, `app.component` → `Vue.component`, `beforeUnmount` → `beforeDestroy`, `ref(x)` → a `data()` property.
    - The template syntax and the Options API you learn here carry over to Vue 3 almost unchanged.
