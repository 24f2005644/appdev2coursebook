# Week 2: JavaScript Collections, Modularity, Asynchrony, and JSON

This week develops core JavaScript programming skills: working with collections, organizing code into modules, understanding the runtime, and exchanging data with JSON.

!!! info "Why this week matters"
    Collections, modules, `this` and async are what every Vue component and API call is made of.

- **Builds on:** [Week 1: JavaScript Foundations](../week1/index.md)
- **Leads to:** [Week 3: Frontend Architecture and State](../week3/index.md)

## How the topics fit together

```mermaid
flowchart LR
    A[Arrays, Map, Set, map/filter/reduce] --> D[Data you render in Vue]
    B[Modules, objects, this, classes] --> E[How Vue code is organised]
    C[Call stack, event loop, promises] --> F[Fetching data without freezing the UI]
    G[JSON] --> F
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [JavaScript collections](01_javascript_collections.md) | ~15 min |
| 2 | [Modularity and object-oriented JavaScript](02_modularity_and_oop.md) | ~17 min |
| 3 | [Asynchrony and the JavaScript runtime](03_asynchrony_and_runtime.md) | ~17 min |
| 4 | [JSON](04_json.md) | ~12 min |

**Total: about 61 minutes** of core reading, plus time to try the examples.


## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. JavaScript collections

- `map` → same length, transformed. `filter` → subset. `reduce` → one value. None of them change the original array.
- `for...of` loops over *values* of an iterable. `for...in` loops over *keys* of an object, so avoid it for arrays.
- Use `Map` for real dictionaries (any key type, preserves order, has `.size`) and `Set` for unique values (`[...new Set(arr)]` removes duplicates).
- Destructuring: `const { name, ...rest } = user` and `const [first, second] = list`.
- These methods are exactly what you'll use in Vue `computed` properties to filter and sort lists.

### 2. Modularity and object-oriented JavaScript

- ES modules (`import`/`export`) are the standard. CommonJS (`require`) is what older Node.js code uses.
- `this` depends on *how* a function is called, not where it is written. The exception is arrow functions, which inherit `this`.
- `bind` returns a new function with a fixed `this`. `call`/`apply` call the function immediately.
- Classes are syntactic sugar over prototypes. A property lookup walks up the prototype chain.
- Vue components and Vuex stores are configured with plain objects, while ES modules organise them into files.

### 3. Asynchrony and the JavaScript runtime

- One thread, one call stack: only one piece of JavaScript runs at a time (run-to-completion).
- Slow work (timers, network, file I/O) is handed to the host. Its callback waits in a queue until the stack is empty.
- `setTimeout(fn, 0)` means "run after the current code finishes", not "run now".
- Promise callbacks (microtasks) run before timer callbacks (macrotasks).
- `async`/`await` is promise code that reads top-to-bottom. Errors are handled with `try/catch`.

### 4. JSON

- JSON requires double quotes around keys and strings, and doesn't allow trailing commas, comments, `undefined` or functions.
- `JSON.stringify` drops `undefined` and functions, turns `Date` objects into strings, and fails on circular references.
- `JSON.parse` throws on invalid input, so wrap untrusted input in `try/catch`.
- JSON is the common language between your Flask API (`jsonify`) and your Vue frontend (`response.json()`).
