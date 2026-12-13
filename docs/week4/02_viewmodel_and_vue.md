# The ViewModel pattern and Vue

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Distinguish model data, UI state and derived state.
    - Explain the MVVM pattern and how Vue's instance acts as the ViewModel.
    - Use `data`, `computed`, `methods` and `watch` for the right jobs.
    - Create a Vue 2 app with `new Vue({ el, data, computed, methods })`.

!!! prereq "Before you start"
    [Declarative rendering](01_declarative_rendering.md) and [MVC](../week1/02_web_app_development_model.md#the-mvc-pattern-model-view-controller).

!!! question "Start with a problem"
    A login form needs to show "Password too short" as the user types, disable the button until both fields are filled, and show a spinner while logging in. With plain DOM code, the logic for all of this ends up tangled with `querySelector` calls and event listeners.

    Vue's answer is a **ViewModel**: one object holding the form's data and logic, which the template simply reflects.

---

## Three kinds of state

Some data is plainly the **model**: it lives in the database and comes from the API. Users, courses, submissions. Some is plainly the **view**: the HTML on screen. But a lot of data sits in between:

- **UI state** that exists only while the page is open: is the dropdown open? Is the form submitting? Is the password shown or hidden?
- **Form state** that is never saved: the "repeat password" field, validation messages.
- **Derived state** calculated from other data: characters left in a text box, a filtered list, "3 hours ago" from a timestamp.

None of this belongs in the database, and all of it needs logic that's too much for a template. A quick test: *would you ever write a database migration for it, or does it disappear when the tab closes?* If it disappears, it's view state.

Take a registration form. The database stores:

```javascript
{ id: 123, username: "rajesh_k", email: "rajesh@example.com", password_hash: "$2b$12$…" }
```

but the form needs much more:

```javascript
{
  username: "", email: "", password: "",   // will be sent to the server
  repeatPassword: "",                       // checked in the browser, never saved
  isPasswordVisible: false,                 // show/hide toggle
  isSubmitting: false,                      // disables the button, shows a spinner
  errors: {},                               // a message per field
}
```

Derived values raise a design choice. A dashboard's "top posts this week" could be its own table, fast to read but easily out of date, or computed from the posts when needed, always correct but a little more work. Usually computing it is the better start.

---

## The ViewModel

The **ViewModel** is the layer that holds this in-between state. It:

1. holds the **UI state**,
2. computes **derived values** from the model data,
3. provides **methods** the view can call (submit, toggle), and
4. is **bound** to the view, so a change on either side shows up on the other automatically.

```mermaid
flowchart LR
    M[("Model<br>database, API")] <-->|"fetch / save"| VM["ViewModel<br>UI state, derived values, methods"]
    VM <-->|"data binding"| V["View<br>template"]
```

Binding comes in two directions:

- **One-way** (ViewModel to view): when a property changes, the parts of the page that use it re-render. `{{ }}` and `v-bind` do this.
- **Two-way**: as well, when the user edits an input, the property updates. That's `v-model`.

This keeps the business data clean, keeps UI logic out of the HTML, and makes the logic testable without a browser.

## A Vue instance is a ViewModel

Vue's design was partly inspired by this pattern, known as **MVVM** (Model–View–ViewModel), though Vue doesn't follow it strictly. A Vue instance is the ViewModel: `data` holds the state, `computed` holds the derived values, and `methods` holds the actions.

```javascript
new Vue({
  el: '#app',                       // the part of the page this instance controls

  data() {                          // state
    return {
      username: '',
      password: '',
      isPasswordVisible: false,
      isLoading: false,
      errorMessage: '',
    };
  },

  computed: {                       // derived values
    isFormValid() {
      return this.username.length >= 3 && this.password.length >= 8;
    },
    passwordStrengthLabel() {
      if (this.password.length < 6) return 'Weak';
      if (this.password.length < 10) return 'Medium';
      return 'Strong';
    },
  },

  methods: {                        // actions
    async handleLogin() {
      this.isLoading = true;
      try {
        await api.login(this.username, this.password);
      } catch (e) {
        this.errorMessage = e.message;
      } finally {
        this.isLoading = false;
      }
    },
    togglePasswordVisibility() {
      this.isPasswordVisible = !this.isPasswordVisible;
    },
  },
});
```

??? vue3 "Vue 3 equivalent"
    Vue 3 replaces `new Vue({ el })` with `createApp(...)` followed by `.mount()`. The `data`, `computed` and `methods` options are unchanged.

    ```javascript
    const { createApp } = Vue;

    createApp({
      data() {
        return { username: '', password: '', isPasswordVisible: false, isLoading: false, errorMessage: '' }
      },
      computed: { /* same as Vue 2 */ },
      methods:  { /* same as Vue 2 */ }
    }).mount('#app');
    ```

    - `new Vue({ el: '#app' })` → `createApp({...}).mount('#app')`
    - In Vue 3, `data` must always be a function, even on the root app.

The template only **refers** to that state; it contains no logic of its own:

```html
<form @submit.prevent="handleLogin">
  <input v-model="username" placeholder="Username">
  <input v-model="password" :type="isPasswordVisible ? 'text' : 'password'" placeholder="Password">
  <button type="button" @click="togglePasswordVisibility">
    {{ isPasswordVisible ? 'Hide' : 'Show' }}
  </button>

  <span :class="'strength-' + passwordStrengthLabel.toLowerCase()">
    Password strength: {{ passwordStrengthLabel }}
  </span>
  <p v-if="errorMessage" class="error">{{ errorMessage }}</p>

  <button type="submit" :disabled="!isFormValid || isLoading">
    {{ isLoading ? 'Logging in...' : 'Login' }}
  </button>
</form>
```

That answers the opening problem: "password too short" is a computed value, "disable the button" is a binding to `isFormValid`, and the spinner is `isLoading`. No `querySelector` anywhere.

**Try it — the complete page** (Vue 2 from a CDN, with a fake `api.login` so it runs anywhere):

``` { .html .runnable title="login.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>ViewModel demo</title>
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <style>
    body { font-family: sans-serif; padding: 1rem; }
    input, button { margin: 0.25rem 0; padding: 0.35rem; }
    .strength-weak { color: #c62828; }
    .strength-medium { color: #ef6c00; }
    .strength-strong { color: #2e7d32; }
    .error { color: #c62828; }
  </style>
</head>
<body>
  <div id="app">
    <form @submit.prevent="handleLogin">
      <input v-model="username" placeholder="Username (min 3)"><br>
      <input v-model="password" :type="isPasswordVisible ? 'text' : 'password'" placeholder="Password (min 8)">
      <button type="button" @click="togglePasswordVisibility">{{ isPasswordVisible ? 'Hide' : 'Show' }}</button><br>
      <span :class="'strength-' + passwordStrengthLabel.toLowerCase()">Password strength: {{ passwordStrengthLabel }}</span>
      <p v-if="errorMessage" class="error">{{ errorMessage }}</p>
      <button type="submit" :disabled="!isFormValid || isLoading">{{ isLoading ? 'Logging in...' : 'Login' }}</button>
    </form>
  </div>

  <script>
    // Fake API: succeeds only for the user "student"
    const api = {
      login(u, p) {
        return new Promise((resolve, reject) =>
          setTimeout(() => u === 'student' ? resolve() : reject(new Error('Unknown user: ' + u)), 800));
      }
    };

    new Vue({
      el: '#app',
      data() {
        return { username: '', password: '', isPasswordVisible: false, isLoading: false, errorMessage: '' };
      },
      computed: {
        isFormValid() { return this.username.length >= 3 && this.password.length >= 8; },
        passwordStrengthLabel() {
          if (this.password.length < 6) return 'Weak';
          if (this.password.length < 10) return 'Medium';
          return 'Strong';
        }
      },
      methods: {
        async handleLogin() {
          this.isLoading = true;
          this.errorMessage = '';
          try {
            await api.login(this.username, this.password);
            alert('Logged in as ' + this.username);
          } catch (e) {
            this.errorMessage = e.message;
          } finally {
            this.isLoading = false;
          }
        },
        togglePasswordVisibility() { this.isPasswordVisible = !this.isPasswordVisible; }
      }
    });
  </script>
</body>
</html>
```

What happens when the user types one character:

```mermaid
flowchart TD
    A["User types in the password box"] --> B["v-model sets this.password"]
    B --> C["Vue notices the change"]
    C --> D["Recomputes passwordStrengthLabel and isFormValid"]
    D --> E["Re-renders only the parts of the page that use them"]
```

---

## MVC and MVVM

**MVC** (Model–View–Controller) is the classic server-side pattern, used by Flask, Django and Rails. A **controller** handles each request: it gets data from the **model** and renders a **view**, typically a template, once per request.

```python
@app.route('/dashboard')                                  # controller
def dashboard():
    user = db.session.get(User, session['user_id'])        # model
    posts = Post.query.filter_by(author=user).all()
    return render_template('dashboard.html', user=user, posts=posts)   # view
```

**MVVM** suits rich interfaces in the browser. The view is **passive**: it only declares bindings, and the **ViewModel** (the Vue instance) holds the state and logic and keeps the view up to date continuously.

They aren't rivals; a full-stack app uses **both**, at different layers:

```mermaid
flowchart LR
    subgraph browser ["Browser: MVVM"]
        V["Vue template<br>(view)"] <--> VM["Vue instance<br>(ViewModel)"]
    end
    subgraph server ["Server: MVC"]
        C["Flask route<br>(controller)"] <--> M[("SQLAlchemy model<br>and database")]
    end
    VM <-->|"JSON over HTTP"| C
```

The Flask route still authenticates the user, fetches data and returns it, now as JSON. The Vue instance manages the loading state, form values and derived values, and calls the API.

| | MVC | MVVM |
|---|---|---|
| Typical home | The server | The browser |
| The view | Rendered once per request | Kept in sync automatically |
| UI state lives in | Partly the controller, partly the template | The ViewModel |
| Testing UI logic | Needs a request and response | Plain JavaScript tests |
| Examples | Flask, Django, Rails, Laravel | Vue, Angular, Knockout |

---

## Computed properties

A **computed property** is a value derived from other state. Compare logic in the template:

```html
<p>{{ firstName.trim() + ' ' + lastName.trim() }}</p>
<p>{{ score >= 90 ? 'Distinction' : score >= 75 ? 'First class' : 'Pass' }}</p>
```

with names that say what they mean:

```html
<p>{{ fullName }}</p>
<p>{{ gradeStatus }}</p>
```

```javascript
computed: {
  fullName() {
    return `${this.firstName.trim()} ${this.lastName.trim()}`;
  },
  gradeStatus() {
    if (this.score >= 90) return 'Distinction';
    if (this.score >= 75) return 'First class';
    return 'Pass';
  },
},
```

Computed properties have three useful features.

**They update by themselves.** Vue records which reactive values a computed property read, and recomputes it when any of them change. Here, ticking a checkbox bound to `showOnlyInStock` re-filters the list:

```javascript
computed: {
  visibleItems() {
    return this.showOnlyInStock ? this.items.filter(i => i.inStock) : this.items;
  },
},
```

**They're cached.** A computed property runs once and keeps its result until something it depends on changes. A method runs again every time the template calls it:

```html
<p>{{ total }}</p>  <p>{{ total }}</p>  <p>{{ total }}</p>        <!-- computed: runs once -->
<p>{{ total() }}</p> <p>{{ total() }}</p> <p>{{ total() }}</p>    <!-- method: runs three times -->
```

That's also why a computed property that uses something non-reactive never updates: `now() { return Date.now(); }` is computed once and stays frozen. Use a method, or a `data` property updated by a timer.

**They can have a setter.** Usually a computed property is read-only, but you can add `set` to accept a value and update the underlying data:

```javascript
computed: {
  fullName: {
    get() { return `${this.firstName} ${this.lastName}`; },
    set(value) {
      const [first, ...rest] = value.trim().split(' ');
      this.firstName = first;
      this.lastName = rest.join(' ');
    },
  },
},
// this.fullName = 'Rajesh Kumar' sets firstName to 'Rajesh' and lastName to 'Kumar'
```

Typical uses: filtering and sorting lists (sort a copy, `[...this.posts].sort(...)`, never the original), totals such as a cart price, class objects for `:class`, and menus that depend on the user's role.

---

## Watchers

A **watcher** runs code whenever one particular property changes. It gets the new and old values:

```javascript
watch: {
  searchQuery(newValue, oldValue) {
    this.fetchResults(newValue);
  },
},
```

Watchers are for **side effects**: things to *do* because something changed, rather than a value to *compute*:

```javascript
watch: {
  // call an API (debounce comes from a library such as lodash)
  searchQuery: debounce(function (query) {
    if (query.length >= 2) this.search(query);
  }, 300),

  // reload when the route changes but the component is reused
  '$route.params.id'(id) {
    this.loadCourse(id);
  },

  // save settings whenever any part of them changes
  preferences: {
    handler(prefs) {
      localStorage.setItem('prefs', JSON.stringify(prefs));
    },
    deep: true,        // also notice changes inside the object
  },
},
```

Two options: `deep: true` also notices changes to nested properties, such as `user.address.city`; without it, only replacing the whole object counts. `immediate: true` also runs the handler once at the start, not only after the first change.

### Computed or watch?

| | `computed` | `watch` |
|---|---|---|
| For | A value derived from state | An action when state changes |
| Returns | A value | Usually nothing |
| Can be async | No | Yes |
| Side effects (API calls, `localStorage`, timers) | Avoid | What it's for |
| Cached | Yes | No: runs on every change |
| What it depends on | Found automatically | Named explicitly |

The rule: "give me X, worked out from Y" is **computed**; "when Y changes, do Z" is **watch**.

!!! mistake "Common mistake: using a watcher to keep a value in sync"
    ```javascript
    data() { return { firstName: '', lastName: '', fullName: '' }; },
    watch: {
      firstName(v) { this.fullName = v + ' ' + this.lastName; },   // and the same for lastName…
    },
    ```

    This needs a watcher for every input, and forgetting one leaves `fullName` wrong. A computed `fullName() { return this.firstName + ' ' + this.lastName; }` is shorter and can't get out of sync.

## Summary

!!! takeaways "Remember"
    - **Model** = server data. **View** = template. **ViewModel** = the Vue instance that holds UI state and connects the two.
    - `computed` = derived values, cached, no side effects. `methods` = actions. `watch` = side effects when something changes (API calls, saving).
    - Keep the template free of logic: move expressions longer than a few words into `computed`.
    - Vue 2: `new Vue({ el: '#app', ... })`. Vue 3: `createApp({...}).mount('#app')`.

??? abstract "Recap card"
    | You need | Use | Because |
    |---|---|---|
    | State that lives only in the page | `data()` | It disappears with the tab; never saved |
    | A value worked out from other state | `computed` | Updates by itself, cached, synchronous |
    | To act when something changes | `watch` | Can be async; for API calls, storage, timers |
    | Page and state kept in step | `v-bind`, `v-model`, `{{ }}` | The view reflects the ViewModel |
    | Server data | A Flask route returning JSON | MVC on the server, MVVM in the browser |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    You need the number of unread messages, shown in three places. Should it be a `data` property, a `method`, or a `computed` property?

    ??? success "Show answer"
        A **computed** property, for example `unreadCount() { return this.messages.filter(m => !m.read).length }`. It's derived from existing data, cached, and updates automatically. A `data` copy could go out of sync, and a method would recalculate on every render.

!!! quiz "Question 2"
    When should you use `watch` instead of `computed`?

    ??? success "Show answer"
        When a change must cause a **side effect** rather than a new value, for example calling an API when `searchQuery` changes, or saving to `localStorage`. `computed` should only return a value.

!!! quiz "Question 3"
    Why does this throw an error?

    ```javascript
    new Vue({
      el: '#app',
      data: { price: 100 },
      computed: { total: () => this.price * 1.18 }
    })
    ```

    ??? success "Show answer"
        `total` is an arrow function, so `this` is not the Vue instance and `this.price` fails. Write `total() { return this.price * 1.18 }`.
