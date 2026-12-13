# Week 1: JavaScript Foundations

This week introduces the JavaScript language, its execution model, browser integration, and the tools used throughout the course.

!!! info "Why this week matters"
    Vue, Flask APIs and everything after are built on JavaScript. Most of the bugs you'll meet later (`this`, coercion, scope, async timing) are explained here.

- **Leads to:** [Week 2: JavaScript Collections, Modularity, Asynchrony, and JSON](../week2/index.md)

## How the topics fit together

```mermaid
flowchart TD
    A[MAD1 recap: client–server, MVC, REST] --> B[Why JavaScript and how it evolved]
    B --> C[Language core: types, operators, scope, control flow, functions]
    C --> D[The DOM and events]
    D --> E[Tooling: DevTools, Node, Babel]
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [Review: MAD1 web fundamentals](01_review_mad1_web_fundamentals.md) | ~8 min |
| 2 | [Web application development model](02_web_app_development_model.md) | ~13 min |
| 3 | [Course trajectory](03_course_trajectory.md) *(optional background)* | ~14 min |
| 4 | [JavaScript origins and standardization](04_javascript_origins_standardization.md) *(optional background)* | ~16 min |
| 5 | [Architectural implications](05_architectural_implications.md) | ~15 min |
| 6 | [Program structure and execution](06_program_structure_execution.md) | ~13 min |
| 7 | [Identifiers, statements, and expressions](07_identifiers_statements_expressions.md) | ~14 min |
| 8 | [Data types, strings, and non-values](08_data_types_strings_nonvalues.md) | ~20 min |
| 9 | [Operators, comparisons, and coercion](09_operators_comparisons_coercion.md) | ~22 min |
| 10 | [Variables, declarations, and scoping](10_variables_declarations_scoping.md) | ~18 min |
| 11 | [Control-flow constructs](11_control_flow_constructs.md) | ~17 min |
| 12 | [Functions and execution patterns](12_functions_execution_patterns.md) | ~16 min |
| 13 | [The DOM and interactivity](13_dom_and_interactivity.md) | ~19 min |
| 14 | [References, tooling, and ecosystem](14_references_tooling_ecosystem.md) *(optional background)* | ~11 min |

**Total: about 175 minutes** of core reading (not counting optional pages), plus time to try the examples.

## Suggested reading plan

This is the longest week, so split it into two sittings:

| Part | Pages | What it gives you | Time |
|---|---|---|---|
| **A. The web and JavaScript's design** | 1, 2, 5 | How web apps are built, and why JavaScript behaves the way it does | ~36 min |
| **B. The language core** | 6 to 13 | Types, operators, scope, control flow, functions and the DOM | ~2 h 20 min |

Pages 3, 4 and 14 are optional background; read them whenever you like.

!!! tip "Already comfortable with JavaScript?"
    Take the fast track: for each page in part B, answer the **Check yourself** questions at the bottom first. Read the page only if you get one wrong. Most students who know another language still find something new in pages 9 (coercion) and 10 (scope).

## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. Review: MAD1 web fundamentals

- An app = a user-facing program that stores and manipulates data to solve a task.
- Backend: data storage and business logic. Frontend: presentation and user interaction.
- The browser (client) sends an HTTP request, and the server returns a response. Every interaction in MAD1 followed this loop.
- The web wins on reach (any device with a browser), low cost to start, and flexibility.

### 2. Web application development model

- MVC: the **Model** holds data and rules, the **View** displays it, and the **Controller** handles input and coordinates the two.
- An API returns data (JSON) instead of pages, so many frontends (web, mobile) can share one backend.
- Real-world APIs are usually *pragmatically* RESTful rather than strictly REST.
- Authentication = *who are you?* Authorization = *what are you allowed to do?*
- Always validate input on the server. Client-side checks only improve the user experience.

### 3. Course trajectory

- MAD2 = JavaScript in depth → Vue (Vue 2 in this course) → connecting Vue to Flask APIs → background jobs, messaging, performance and security.
- The JAMstack idea (JavaScript + APIs + Markup) underpins the move from Jinja2 pages to API-driven frontends.
- Background tasks (Celery + Redis) keep slow work such as emails and reports out of the request–response cycle.

### 4. JavaScript origins and standardization

- JavaScript was built in 1995 in about 10 days, to add small bits of interactivity to pages. Many of its quirks come from that.
- Ajax (about 2005) let pages fetch data in the background, which made apps like Gmail and Google Maps possible.
- ECMAScript is the standard and JavaScript is an implementation of it. TC39 evolves it, with yearly releases since ES2015 (ES6).
- **Polyfill**: adds a missing *API* (for example `Promise`). **Transpiler** (Babel): rewrites new *syntax* (for example `=>`) into older syntax.

### 5. Architectural implications

- JavaScript chose ease of use and error tolerance, so many mistakes fail *silently* instead of crashing.
- `"use strict"` turns some silent failures into errors. ES modules and classes are strict automatically.
- Automatic semicolon insertion: `return` followed by a newline returns `undefined`.
- JavaScript itself has no I/O. The browser (DOM, `fetch`) or Node.js provides it, and results come back through the event loop.

### 6. Program structure and execution

- The same language runs in two hosts: the browser (with `window` and `document`) and Node.js (with `process` and the file system).
- A script runs from top to bottom when it loads. There is no `main()` function.
- A script in `<head>` runs before the body exists. Use `defer` or put scripts at the end of `<body>` when they touch the DOM.

### 7. Identifiers, statements, and expressions

- Identifiers may contain letters, digits, `_` and `$`, can't start with a digit, and are case-sensitive.
- Conventions: `camelCase` for variables and functions, `PascalCase` for classes and components, `UPPER_SNAKE` for constants.
- An **expression** produces a value (`a + b`, `x ? 1 : 2`). A **statement** performs an action (`if`, `for`, `let`).
- Where only expressions are allowed (Vue `{{ }}`, arrow function bodies without braces, template literals), you can't use `if` or `for`.

### 8. Data types, strings, and non-values

- Primitives: `string`, `number`, `bigint`, `boolean`, `undefined`, `symbol`, `null`. Everything else is an object.
- `typeof null === 'object'` is a historic bug. Check `x === null` directly.
- `undefined` means "not set" (the system's default). `null` means "intentionally empty" (set by you).
- `??` falls back only for `null`/`undefined`, unlike `||`, which also replaces `0`, `''` and `false`.
- `a?.b?.c` returns `undefined` instead of throwing when part of the chain is missing.

### 9. Operators, comparisons, and coercion

- `+` concatenates if *either* side is a string. `-`, `*` and `/` always convert to numbers.
- Falsy values: `false`, `0`, `-0`, `0n`, `''`, `null`, `undefined`, `NaN`. Everything else is truthy, including `'0'`, `[]` and `{}`.
- Use `===` and `!==`. The one accepted use of `==` is `x == null`, which checks for both `null` and `undefined`.
- `a || b` returns the first truthy operand. `a && b` returns the first falsy one, or the last operand.

### 10. Variables, declarations, and scoping

- Default to `const`. Use `let` when you must reassign. Avoid `var`.
- `var` is function-scoped and hoisted as `undefined`. `let`/`const` are block-scoped and in the TDZ until their line runs.
- `const` stops *reassignment*, not mutation: `const arr = []; arr.push(1)` is fine.
- Scope is **lexical**: a function sees variables from where it was *written*, not where it is called.
- Each ES module has its own scope, which stops accidental globals.

### 11. Control-flow constructs

- Guard clauses (return early) flatten nested `if`s.
- `switch` compares with `===`, and cases fall through unless you `break`.
- An object lookup table (`const map = { a: fn1, b: fn2 }`) is often cleaner than a long `switch`.
- JavaScript runs on the UI thread. A heavy loop blocks rendering and clicks until it finishes.

### 12. Functions and execution patterns

- Functions are first-class: store them, pass them, return them. This is the basis of callbacks and event handlers.
- Declarations are hoisted completely. Expressions and arrow functions are not usable before their line.
- Arrow functions have no `this` of their own: they use the `this` of the surrounding code.
- In Vue's Options API, write `methods`, `computed` and lifecycle hooks as normal functions (`name() {}`), not arrows, so `this` is the component.

### 13. The DOM and interactivity

- The DOM is a browser API, not part of the JavaScript language.
- Use `textContent` for user data. `innerHTML` parses HTML and opens the door to XSS.
- `classList.add/remove/toggle` beats editing `style` directly.
- Events bubble up, so one listener on a parent can handle clicks on many children (event delegation).
- Doing all this by hand gets complicated fast. That's the problem Vue's declarative rendering (Week 4) solves.

### 14. References, tooling, and ecosystem

- MDN is the first place to look for any web API or JavaScript feature.
- The DevTools Console, Elements, Network and Sources tabs are your main debugging tools. The Network tab will matter a lot once you call APIs.
- Node.js runs JavaScript outside the browser and powers tools such as npm, Babel, Webpack and Vue CLI.
- A build pipeline turns modern source code (modules, `.vue` files) into files any browser can load.
