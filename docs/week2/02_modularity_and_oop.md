# Modularity and object-oriented JavaScript

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain the problems modules solve and how JavaScript modules evolved (script tags → CommonJS → ES modules).
    - Use `import`/`export` and explain what npm and bundlers do.
    - Predict the value of `this` and control it with `call`, `apply` and `bind`.
    - Describe prototype-based inheritance and write ES6 classes with `extends` and `super`.

!!! question "Start with a problem"
    Your `app.js` has grown to 800 lines. Two different functions are both called `format`, every variable is global, and changing one feature breaks another.

    Modules, objects and classes give code clear boundaries.

---

## Modules

With plain `<script>` tags, every file shares one global scope. That causes three problems:

- **Name collisions:** two files that both define `format` overwrite each other.
- **Load order:** if `app.js` loads before `utils.js`, it breaks.
- **No privacy:** every helper is visible and changeable from anywhere.

A **module** is a file with its own scope. Nothing leaks out unless you `export` it, and nothing comes in unless you `import` it.

```javascript
// dates.js
const MONTHS = ["Jan", "Feb", "Mar"];          // private: not exported

export function format(d) {                     // named export
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
```

```javascript
// money.js
export function format(amount) {
  return "₹" + amount.toFixed(2);
}
```

```javascript
// app.js
import { format as formatDate } from "./dates.js";
import { format as formatMoney } from "./money.js";

formatDate(new Date(2026, 0, 5));   // "5 Jan"
formatMoney(42);                     // "₹42.00"
```

That answers the 800-line `app.js`: split it into files, each exporting a small public interface. The two `format` functions no longer collide, and each file lists exactly what it depends on.

### Named and default exports

```javascript
// math.js
export const PI = 3.14;                       // named
export function square(x) { return x * x; }   // named
export default class Calculator {}            // default: at most one per file
```

```javascript
import Calculator, { PI, square } from "./math.js";   // default first, then named in braces
import * as MathUtils from "./math.js";               // everything, as one object
MathUtils.square(4);                                  // 16
```

Every Vue single-file component you write later ends in `export default { ... }`, and you import it with `import CourseCard from './CourseCard.vue'`.

To use modules directly in a browser, load the entry file with `<script type="module" src="app.js">`.

??? info "Deep dive: how modules evolved"
    | Stage | Syntax | Where | Loading | Notes |
    |---|---|---|---|---|
    | Script tags | `<script src>` | Browser | In order, blocking | One global scope; still fine for tiny pages |
    | CommonJS | `require()` / `module.exports` | Node.js | Synchronous | Fine on a server reading local disk; still common in Node code |
    | AMD | `define([...], fn)` | Browser (RequireJS) | Asynchronous | Verbose; now obsolete |
    | ES modules | `import` / `export` | Browser and Node.js | Asynchronous | The standard since ES2015 |

    ```javascript
    // CommonJS, as you'll see in older Node.js code
    const { add } = require("./math.js");
    module.exports = { add };
    ```

    ES module imports are *static*: they must be at the top level with fixed paths, so tools can work out the whole dependency graph without running the code. That makes tree-shaking possible (see below).

## Node.js, npm and bundlers

**Node.js** runs JavaScript outside the browser. Frontend developers need it for the tools: the dev server, the build, tests, linters. Run a file with `node app.js`.

**npm** installs packages and runs project scripts. Each project has a `package.json`:

```json
{
  "name": "course-app",
  "scripts": {
    "serve": "vue-cli-service serve",
    "build": "vue-cli-service build",
    "test": "jest"
  },
  "dependencies": { "vue": "^2.7.16", "axios": "^1.7.0" },
  "devDependencies": { "@vue/cli-service": "^5.0.8", "jest": "^29.7.0" }
}
```

| Command | Does |
|---|---|
| `npm install` | Installs everything listed in `package.json` into `node_modules/` |
| `npm install axios` | Adds a runtime dependency |
| `npm install --save-dev jest` | Adds a tool needed only during development |
| `npm run build` | Runs the `build` script |

Commit `package.json` and `package-lock.json`; never commit `node_modules/`.

A **bundler** (webpack, which Vue CLI uses; Vite; Rollup; Parcel) follows your imports from the entry file and combines everything into a few optimised files for the browser. Along the way it does *tree-shaking*: exports nothing imports are left out of the bundle.

## Objects and `this`

An object literal groups data and the functions that work on it:

```javascript
const person = {
  name: "Alice",
  greet() {                       // shorthand for greet: function () {...}
    return "Hello, I'm " + this.name;
  },
};

person.name;        // "Alice"
person["name"];     // same, useful when the key is in a variable
person.greet();     // "Hello, I'm Alice"
```

Inside a function, `this` is the object the function was *called on*. It's decided by how the function is called, not by where it was written:

| Call | `this` is |
|---|---|
| `person.greet()` | `person` |
| `const f = person.greet; f()` | `undefined` in strict mode (the default in modules and classes) |
| `f.call(bob)` / `f.apply(bob, [...])` | `bob` |
| `const g = f.bind(bob); g()` | `bob`, permanently |
| `new Person()` | The new object |
| Inside an arrow function | Whatever `this` was in the surrounding code |

```javascript
function greet(greeting, mark) {
  return `${greeting}, ${this.name}${mark}`;
}
const alice = { name: "Alice" };

greet.call(alice, "Hello", "!");      // "Hello, Alice!"  (comma-separated arguments)
greet.apply(alice, ["Hello", "!"]);   // "Hello, Alice!"  (arguments as an array)
const hiAlice = greet.bind(alice, "Hi");
hiAlice("?");                         // "Hi, Alice?"     (a new function, called later)
```

Arrow functions don't have their own `this`, which makes them ideal for callbacks inside methods:

```javascript
const timer = {
  seconds: 0,
  start() {
    setInterval(() => { this.seconds++; }, 1000);   // `this` is still timer
  },
};
```

!!! mistake "Common mistake: arrow functions as Vue methods"
    In a Vue component, `this` inside a method is the component. That works only for normal methods:

    ```javascript
    methods: {
      save: () => { this.saving = true; },     // Wrong: `this` is not the component
      load() { this.loading = true; },         // Right
    }
    ```

    The rule is the reverse inside a method: for callbacks such as `setTimeout(...)` or `.then(...)`, use an arrow function so `this` stays the component.

## Prototypes and classes

JavaScript objects inherit from other objects. Each object has a hidden link to its *prototype*. When a property isn't found on the object, JavaScript looks at the prototype, then the prototype's prototype, until it reaches `null`:

```javascript
const animal = { breathe() { return "breathing"; } };
const dog = Object.create(animal);      // dog's prototype is animal
dog.bark = () => "Woof!";

dog.bark();       // found on dog
dog.breathe();    // not on dog, found on animal
dog.toString();   // found on Object.prototype
// chain: dog → animal → Object.prototype → null
```

Each object has exactly one prototype, so inheritance is single.

**Classes** are a friendlier syntax for the same mechanism. Methods end up on the class's prototype, shared by all instances.

```javascript
class Animal {
  static count = 0;                  // belongs to the class itself

  constructor(name) {
    this.name = name;                // belongs to each instance
    Animal.count++;
  }

  speak() {                          // shared, on Animal.prototype
    return `${this.name} makes a sound.`;
  }
}

class Dog extends Animal {
  constructor(name, breed) {
    super(name);                     // must come before using `this`
    this.breed = breed;
  }

  speak() {                          // overrides the parent's method
    return super.speak() + " Woof!"; // and can still call it
  }
}

const rex = new Dog("Rex", "Labrador");
rex.speak();       // "Rex makes a sound. Woof!"
Animal.count;      // 1
```

!!! mistake "Common mistake: using `this` before `super()`"
    In a subclass constructor, the parent creates the object. Until `super(...)` runs, `this` doesn't exist, and `this.breed = breed` throws a `ReferenceError`. Call `super(...)` first.

??? info "Deep dive: constructor functions and mixins"
    Before ES2015, classes were written as constructor functions with methods added to `.prototype`. You'll still see this in older code:

    ```javascript
    function Animal(name) { this.name = name; }
    Animal.prototype.speak = function () { return this.name + " makes a sound."; };
    ```

    A class can extend only one parent. To reuse behaviour from several sources, a *mixin* is a function that takes a class and returns a subclass with extra methods:

    ```javascript
    const Serializable = Base => class extends Base {
      serialize() { return JSON.stringify(this); }
    };

    class User { constructor(name) { this.name = name; } }
    class SavedUser extends Serializable(User) {}

    new SavedUser("Asha").serialize();   // '{"name":"Asha"}'
    ```

    Vue 2 has its own `mixins` option built on the same idea, though composing with plain functions is usually clearer.

## Summary

!!! takeaways "Remember"
    - ES modules (`import`/`export`) are the standard. CommonJS (`require`) is what older Node.js code uses.
    - `this` depends on *how* a function is called, not where it is written. The exception is arrow functions, which inherit `this`.
    - `bind` returns a new function with a fixed `this`. `call`/`apply` call the function immediately.
    - Classes are syntactic sugar over prototypes. A property lookup walks up the prototype chain.
    - Vue components and Vuex stores are configured with plain objects, while ES modules organise them into files.

??? abstract "Recap card"
    | Concept | Key idea | Syntax or tool |
    |---|---|---|
    | **Modules** | Own scope; explicit exports and imports | `import` / `export` |
    | **CommonJS** | Node's older module system | `require()` / `module.exports` |
    | **npm** | Install packages, run scripts | `npm install`, `package.json` |
    | **Bundlers** | Combine modules for the browser; drop unused code | webpack (Vue CLI), Vite |
    | **`this`** | Set by how a function is called | `obj.method()`, `call`, `apply`, `bind` |
    | **Arrow functions** | Inherit `this` from around them | `() => {}` |
    | **Prototypes** | Lookups walk up a chain of objects | `Object.create`, `Object.getPrototypeOf` |
    | **Classes** | Nicer syntax over prototypes | `class`, `extends`, `super` |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    What is printed, and why?

    ```javascript
    const user = {
      name: 'Asha',
      greet() { return 'Hi ' + this.name; }
    };
    const fn = user.greet;
    console.log(fn());
    ```

    ??? success "Show answer"
        `'Hi undefined'`, or a `TypeError` in strict mode. `fn()` is called without an object, so `this` is not `user`. Fix it with `user.greet.bind(user)`.

!!! quiz "Question 2"
    What is the difference between `export default` and a named export when importing?

    ??? success "Show answer"
        A default export is imported with any name and no braces: `import Card from './Card.js'`. A named export must use its exact name in braces: `import { formatDate } from './utils.js'`. A file has at most one default export.

!!! quiz "Question 3"
    In `class Admin extends User`, why must the constructor call `super(...)` before using `this`?

    ??? success "Show answer"
        The parent constructor creates and initialises the object. Until `super()` runs, `this` doesn't exist in a derived class, and using it throws a `ReferenceError`.

!!! quiz "Question 4"
    A Vue component has `methods: { refresh: () => { this.items = []; } }`. Clicking the button throws "Cannot set properties of undefined". Why?

    ??? success "Show answer"
        Arrow functions take `this` from the surrounding code, not from the component, so `this` isn't the Vue instance. Write it as a normal method: `refresh() { this.items = []; }`.
