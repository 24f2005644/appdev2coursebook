# Architectural implications

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Relate JavaScript's quirks to its original design goals.
    - Use strict mode and explain what it changes.
    - Recognise the pitfalls of automatic semicolon insertion and `{}` ambiguity.
    - Explain why JavaScript does I/O through host APIs and the event loop.

!!! question "Start with a problem"
    This function looks fine, runs without any error, and returns the wrong thing:

    ```javascript
    function getUser() {
      return
      {
        name: 'Asha'
      };
    }
    console.log(getUser());   // undefined
    ```

    Bugs like this come from JavaScript's original design choices: forgiving syntax, automatic semicolons and silent failures. Strict mode and a few habits protect you.

---

## Overview

JavaScript was designed in 10 days for non-professional programmers to write simple glue scripts. This origin story has **permanent consequences** baked into the language's architecture. Many of JavaScript's most confusing behaviors aren't bugs — they are deliberate (if sometimes regrettable) design decisions made under specific constraints.

Understanding these implications is not just academic trivia. It makes you a better JavaScript developer — you'll recognize patterns that look like bugs, understand why strict mode exists, and write safer, more predictable code.

---

## Design Trade-offs

### Trade-off 1: Ease-of-Use Prioritized Over Execution Speed

#### The Original Goal
JavaScript's target audience in 1995 was **web designers and non-programmers** — people who understood HTML and CSS but were not software engineers. The language had to be:
- Easy to learn (minimal syntax ceremony)
- Forgiving of mistakes (don't crash the whole browser tab over a typo)
- Quick to write (no build steps, no type declarations, no compilation)

#### The Consequence: An Interpreted, Dynamically Typed Language

To achieve ease-of-use, JavaScript made decisions that hurt initial performance:

| Decision | Ease Benefit | Performance Cost |
|---|---|---|
| **Dynamic typing** | No type declarations needed | Runtime type checks on every operation |
| **Interpreted execution** | No compile step | No compile-time optimizations |
| **Garbage collection** | No manual memory management | Unpredictable GC pauses |
| **Prototype chain lookups** | Flexible object system | Property lookup traverses the chain |

#### How JavaScript Recovered Performance: JIT Compilation

The performance gap closed dramatically with the **V8 engine (2008)**, which introduced **JIT (Just-In-Time) compilation**:

=== "Interpreting"

    ```mermaid
    flowchart TD
        A["Source code"] --> B["Run it line by line<br>(no optimisation)"]
    ```

=== "JIT compilation"

    ```mermaid
    flowchart TD
        A["Source code"] --> B["Parse into a syntax tree (AST)"]
        B --> C["Run, and spot 'hot' code that runs often"]
        C --> D["Compile hot code to machine code"]
        D --> E["Run it at near-native speed"]
    ```

> The V8 engine's JIT compilation was the key technical breakthrough that enabled **Node.js** and made JavaScript viable for server-side use. Today, JS performance is within 2–3x of C++ for many workloads.

---

### Trade-off 2: High Error Tolerance — Silent Failures vs. Fatal Crashes

#### The Design Intent
A JavaScript error on a web page should **not crash the entire browser tab**. In 1995, the web was mostly browsing documents — an error in an optional interactive widget shouldn't prevent the user from reading the page.

JavaScript was therefore designed to be **maximally permissive**:
- Operations that would throw exceptions in other languages silently return special values
- Type mismatches trigger coercion rather than errors
- Accessing non-existent properties returns `undefined` instead of crashing

#### Examples of Silent Permissiveness

```javascript
// Dividing by zero — Python throws ZeroDivisionError, JS silently returns Infinity
console.log(10 / 0);          // Infinity (not an error!)
console.log(-10 / 0);         // -Infinity
console.log(0 / 0);           // NaN (Not a Number — still not an error!)

// Accessing a property that doesn't exist — returns undefined, not an error
const user = { name: "Vinay" };
console.log(user.age);        // undefined (no crash)
console.log(user.foo.bar);    // TypeError: Cannot read property 'bar' of undefined
                              // (only crashes when you try to go TWO levels deep!)

// Adding incompatible types — coercion instead of error
console.log("5" + 3);         // "53"  (number coerced to string, then concatenated!)
console.log("5" - 3);         // 2     (string coerced to number, then subtracted)
console.log([] + []);         // ""    (two empty arrays added = empty string!)
console.log({} + []);         // "[object Object]" (object + array = ???)
```

#### The Problem This Creates
Silent failures are **catastrophic in complex applications**:
- A bug can propagate silently through many layers before causing an observable symptom
- The symptom is usually far removed from the actual bug — extremely hard to debug
- Code that "works" may be doing completely wrong things silently

```javascript
// Real-world silent failure example:
function calculateTotal(price, quantity) {
  return price * quantity;
}

// Bug: quantity comes from a form input as a string "5" instead of number 5
const total = calculateTotal(10, "5");
console.log(total);  // 50 — Works! JavaScript coerced "5" to 5 for multiplication
                     // But now try:
const discounted = calculateTotal(10, "5" - 1);  // "5" - 1 = 4 (coercion)
const broken = calculateTotal(10, "5" + 1);       // "5" + 1 = "51" (concatenation!)
                                                  // total = 1051 — WRONG! No error thrown.
```

---

### The Solution: `"use strict"` — Strict Mode

**Strict Mode** was introduced in **ES5 (2009)** as an opt-in mechanism to make JavaScript throw errors instead of silently tolerating common mistakes.

#### How to Enable Strict Mode
```javascript
// 1. File-level: Add as the FIRST statement in a .js file
"use strict";

// All code in this file now runs in strict mode

// 2. Function-level: Add as the first statement inside a function
function myFunction() {
  "use strict";
  // Only this function runs in strict mode
}

// 3. ES6 Modules: Automatically in strict mode (no directive needed!)
// import/export files are always strict
```

#### What Strict Mode Changes / Fixes

| Non-strict Behavior (Sloppy Mode) | Strict Mode Behavior |
|---|---|
| Using undeclared variables creates global variables | `ReferenceError: x is not defined` |
| Deleting non-deletable properties silently fails | `TypeError` thrown |
| Duplicate parameter names allowed | `SyntaxError` |
| `this` in functions without a caller = `window` (global) | `this` is `undefined` |
| `with` statement allowed | `SyntaxError` (banned entirely) |
| Writing to read-only properties silently fails | `TypeError` thrown |
| Octal literals (`0755`) allowed | `SyntaxError` |

```javascript
// WITHOUT strict mode:
x = 10;           // Creates a global variable silently — DANGEROUS
console.log(x);   // 10 — works, but x pollutes global scope

// WITH strict mode:
"use strict";
x = 10;           // ReferenceError: x is not defined
                  // Forces you to write: let x = 10; — CORRECT
```

> **Best practice**: Always use `"use strict"` in legacy JS files. In modern development, use ES6 modules — they're automatically in strict mode, so no directive is needed.

---

## Syntactic Ambiguities & Quirks

JavaScript's grammar has several points of **deliberate ambiguity** — places where the same syntax can be parsed in two different ways, and the parser must choose one. These are a direct result of the rushed 10-day design.

### Quirk 1: Automatic Semicolon Insertion (ASI)

#### The Mechanism
JavaScript allows you to **omit semicolons** at the end of statements. The parser will **automatically insert them** according to a set of rules — this is called **Automatic Semicolon Insertion (ASI)**.

This was a usability feature for beginners: "Don't worry about semicolons!" But it creates subtle, dangerous bugs.

#### The Core ASI Rule
A semicolon is automatically inserted before a newline when the parser determines that the newline **cannot be part of the current statement**.

#### ASI Working Correctly (Most Cases)
```javascript
// These are all valid without semicolons:
const a = 1
const b = 2
const c = a + b
console.log(c)    // 3 — works fine, ASI inserts semicolons at line ends
```

#### ASI Causing Dangerous Bugs

```javascript
// Bug 1: Return statement with value on next line
function getUser() {
  return        // ← ASI inserts semicolon HERE!
  {             // This object literal is now DEAD CODE — never reached
    name: "Vinay",
    age: 25
  }
}

console.log(getUser());  // undefined — NOT the object you expected!

// Fix: Keep the opening brace on the SAME line as return
function getUser() {
  return {      // ← No newline between return and {
    name: "Vinay",
    age: 25
  }
}
```

```javascript
// Bug 2: Lines starting with ( or [ can be misread
const a = 1
const b = 2

(a + b).toString()    // JavaScript reads this as: const b = 2(a + b).toString()
                      // → TypeError: 2 is not a function!

// Fix 1: Add a semicolon before the problematic line
;(a + b).toString()   // Defensive semicolons (used in minified code / libraries)

// Fix 2: Use semicolons consistently everywhere
const a = 1;
const b = 2;
(a + b).toString();   // Now unambiguous
```

#### ASI Hazard Characters
Lines beginning with these characters can combine with the previous line unexpectedly:
- `(` — looks like a function call
- `[` — looks like array subscript / property access
- `` ` `` — looks like a tagged template literal
- `/` — looks like a regex literal OR division (context-dependent)
- `+` — looks like addition continuation
- `-` — looks like subtraction continuation

> **Community split**: Some JS style guides (Standard JS, Prettier default) omit semicolons and rely on ASI. Others (Airbnb style guide) mandate explicit semicolons everywhere. Either is valid — **be consistent within a project**.

---

### Quirk 2: Grammar Collisions — `{}` as Object Literal vs. Block

The curly brace `{` is **overloaded in JavaScript** — it can mean two completely different things depending on context:

#### As a Code Block (Statement context)
```javascript
{
  let x = 10;
  console.log(x);
}
// Here, {} is a block statement — a scope for let/const
```

#### As an Object Literal (Expression context)
```javascript
const obj = {
  name: "Vinay",
  age: 25
};
// Here, {} is an object literal — creates a new object
```

#### The Collision: When `{}` is Ambiguous

```javascript
// Try evaluating this in the browser console:
{} + []

// What do you expect? An empty object + empty array?
// Actual result: 0

// Why? The parser sees {} as a BLOCK STATEMENT (empty block), not an object!
// It then evaluates: + []  (unary + on empty array)
// + [] coerces [] to a number → + "" → 0

// Compare:
({} + [])    // "[object Object]"  (now {} is forced into EXPRESSION context by the ()
             // so it IS an object literal, then + [] concatenates to string)
```

This collision causes real confusion in:
- **Destructuring** vs. **block** at the start of a statement
- **Arrow functions** returning objects (must wrap in parentheses)

```javascript
// Arrow function returning an object — WRONG:
const getUser = () => { name: "Vinay" };   // {} parsed as FUNCTION BODY, not object!
getUser();  // returns undefined

// Arrow function returning an object — CORRECT:
const getUser = () => ({ name: "Vinay" });  // () forces expression context
getUser();  // returns { name: "Vinay" }
```

---

### Quirk 3: Function Declarations vs. Function Expressions

Functions in JavaScript can be written in two fundamentally different ways that **look nearly identical** but behave very differently:

#### Function Declaration (Statement)
```javascript
// A function DECLARATION — this is a statement
function greet(name) {
  return `Hello, ${name}!`;
}
```

#### Function Expression
```javascript
// A function EXPRESSION — this is an expression assigned to a variable
const greet = function(name) {
  return `Hello, ${name}!`;
};
```

#### The Critical Difference: Hoisting

**Hoisting** is JavaScript's behavior of moving declarations to the top of their scope before execution. The two function forms hoist very differently:

```javascript
// Function DECLARATION: Fully hoisted — can be called BEFORE it's defined
sayHello();         // "Hello!" — Works! The declaration is hoisted

function sayHello() {
  console.log("Hello!");
}

// ─────────────────────────────────────────────

// Function EXPRESSION: Not hoisted — cannot be called before assignment
sayGoodbye();       // ReferenceError: Cannot access 'sayGoodbye' before initialization

const sayGoodbye = function() {
  console.log("Goodbye!");
};
```

#### Why This Matters
The parser needs to know which form it's dealing with **before reading the full statement** — leading to the context-dependence described above (a `{` at the start of a statement is a block, not an object).

!!! mistake "Common mistake: adding numbers read from inputs"
    Input values are always strings, and `+` with a string joins instead of adding:

    ```javascript
    const qty = document.querySelector("#qty").value;   // "2"
    qty + 1;                                             // "21", not 3
    Number(qty) + 1;                                     // 3
    ```

    JavaScript doesn't complain; it quietly converts. Convert explicitly with `Number()`, or use `v-model.number` in Vue.

---

## Execution Model & I/O

### Restricted Native I/O

Unlike Python (`input()`, `print()`), C (`scanf()`, `printf()`), or Java (`Scanner`, `System.out`), JavaScript was designed to run **inside a browser sandbox** — a security boundary that prevents arbitrary access to the system.

#### Why the Restriction?
If any website's JavaScript could read your files, send arbitrary network requests, or access your OS — the web would be catastrophically insecure.

JavaScript intentionally has **no built-in I/O primitives for**:
- Reading/writing files from the file system
- Accessing hardware directly (camera, microphone, GPS — only via explicit browser APIs)
- Creating arbitrary network sockets
- Accessing the OS or other processes

#### The Primary Output: `console.log`

The closest equivalent to `print()` is `console.log()`:

```javascript
console.log("Hello, World!");          // Basic output
console.log("User:", user.name);       // Multiple values (comma-separated)
console.log({ name: "Vinay", age: 25 }); // Objects are pretty-printed
console.warn("This is a warning");     // Yellow warning in browser console
console.error("Something went wrong"); // Red error in browser console
console.table([{name: "A"}, {name: "B"}]); // Tabular display
```

**Limitation**: `console.log` outputs to the **browser DevTools console** — not visible to regular users. It's a debugging tool, not a user-facing output mechanism.

---

### The DOM: The Real I/O Layer

The actual way JavaScript interacts with users is through the **DOM (Document Object Model)** — a browser-provided API that represents the HTML page as a live, manipulable tree of objects.

```
HTML Source:                    DOM Tree in Memory:
<html>                          Document
  <body>                           └── html
    <h1>Hello</h1>                      └── body
    <p>World</p>                              ├── h1 ("Hello")
  </body>                                     └── p ("World")
</html>

JavaScript can read and modify this tree at any time.
Changes to the tree are instantly reflected in what the user sees.
```

The DOM is the **tight coupling** between JavaScript and the browser's presentation layer — manipulating the DOM is how JavaScript produces visual output and reads user input.

---

### Concurrency model: a preview

JavaScript runs your code on **one thread**. If a piece of code waits for something slow, such as a network response, nothing else (not even clicks or repainting) can happen until it finishes.

So slow operations are **non-blocking**: you start them, hand over a callback (or a Promise), and carry on. The browser does the waiting, and the **event loop** runs your callback once the current code has finished.

```javascript
console.log('1');
setTimeout(() => console.log('3'), 0);
console.log('2');
// prints 1, 2, 3
```

!!! info "Covered properly in Week 2"
    The call stack, task and microtask queues and the event loop are explained step by step in [Asynchrony and the JavaScript runtime](../week2/03_asynchrony_and_runtime.md). For now, remember: **one thread, never block it**.

## Summary

!!! takeaways "Remember"
    - JavaScript chose ease of use and error tolerance, so many mistakes fail *silently* instead of crashing.
    - `"use strict"` turns some silent failures into errors. ES modules and classes are strict automatically.
    - Automatic semicolon insertion: `return` followed by a newline returns `undefined`.
    - JavaScript itself has no I/O. The browser (DOM, `fetch`) or Node.js provides it, and results come back through the event loop.

??? abstract "Recap card"
    | Trait | What it means | What to do |
    |---|---|---|
    | **Easy before fast** | Dynamic types, no compile step, garbage collection | V8's JIT (2008) closed most of the speed gap |
    | **Silent failures** | `10/0` is `Infinity`; `"5" + 3` is `"53"` | Use `"use strict"` or ES modules, which are strict automatically |
    | **ASI** | Semicolons are inserted at line ends; `return` followed by a newline returns `undefined` | Keep the value on the `return` line; watch lines starting with `(`, `[` or `` ` `` |
    | **`{}` ambiguity** | At the start of a statement `{}` is a block; elsewhere it's an object | Wrap object returns: `() => ({ key: val })` |
    | **Declarations vs expressions** | Function declarations are hoisted; function expressions aren't | Define expressions before calling them |
    | **Sandboxed I/O** | No files, OS or raw sockets in the browser | Output through the DOM; `console.log` is only for developers |
    | **One thread** | One call stack; async work runs elsewhere and queues callbacks | The event loop runs the next callback when the stack is empty |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    What does this function return, and why?

    ```javascript
    function getUser() {
      return
      {
        name: 'Asha'
      };
    }
    ```

    ??? success "Show answer"
        It returns `undefined`. Automatic semicolon insertion puts a `;` right after `return`, so the object literal below is never reached. Keep the `{` on the same line as `return`.

!!! quiz "Question 2"
    Give one thing strict mode turns from a silent failure into an error.

    ??? success "Show answer"
        Assigning to an undeclared variable (`x = 5` without `let`) throws a `ReferenceError` instead of quietly creating a global. Other examples: assigning to a read-only property, or duplicate parameter names.

!!! quiz "Question 3"
    If JavaScript is single-threaded, how can a page stay responsive while a `fetch` is in progress?

    ??? success "Show answer"
        The browser does the network request outside the JavaScript thread. When it finishes, the callback or promise continuation is queued, and the event loop runs it once the current code is done.
