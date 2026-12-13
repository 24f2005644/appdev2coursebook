# Programming paradigms

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Contrast imperative and declarative programming with frontend examples.
    - Explain the formula `UI = f(state)` and why it simplifies UIs.
    - Recognise why frameworks such as Vue and React are declarative.

!!! question "Start with a problem"
    Show only the courses a student hasn't finished. One version says: make an empty list, loop, check each course, push, then update the DOM. The other says `courses.filter(c => !c.done)` and lets the template display it.

    The first is imperative (*how*), the second declarative (*what*). Vue is built on the second.

---

## Overview

When building a frontend, developers can approach the problem from two fundamentally different **mental models** — **Imperative** and **Declarative**. Understanding the distinction is essential because modern frameworks (React, Vue, Flutter, etc.) are all built on the declarative paradigm.

| | Imperative | Declarative |
|---|---|---|
| **Focus** | *How* to do it | *What* the result should be |
| **Control** | Developer controls every step | Runtime/compiler handles the steps |
| **DOM** | Manual DOM manipulation | Automated DOM reconciliation |
| **Mental model** | Sequence of instructions | Description of desired UI |

---

## Imperative Programming

### Core Idea
> **"Tell the computer *how* to do it, step by step."**

In the imperative style, you explicitly describe every action needed to produce the desired output. The developer is fully in control of the *procedure*.

### How it Works in Frontend
You interact directly with the **DOM (Document Object Model)** — the browser's live representation of the page:

1. **Draw boxes** → Create HTML elements (`document.createElement(...)`)
2. **Insert text** → Set `innerText` or `innerHTML`
3. **Bind click listeners** → `element.addEventListener('click', handler)`
4. **Update on change** → Manually find the element and mutate it

### Example
Suppose you want to display a counter that increments on a button click:

```javascript
// Imperative approach (Vanilla JS)
let count = 0;

const countDisplay = document.createElement('p');
countDisplay.innerText = `Count: ${count}`;
document.body.appendChild(countDisplay);

const button = document.createElement('button');
button.innerText = 'Increment';
button.addEventListener('click', () => {
  count++;
  countDisplay.innerText = `Count: ${count}`; // manually update DOM
});
document.body.appendChild(button);
```

Every step is spelled out — create the element, append it, listen for events, and **manually update the DOM** when state changes.

### Composition
- Code is structured as **discrete procedural functions** — `createHeader()`, `renderList()`, `updateCart()` — each responsible for a specific DOM task.
- Functions are composed together to build the full page.

### Drawbacks
- **Verbose**: A lot of boilerplate for even simple UI.
- **Error-prone**: Easy to forget to update one element when state changes, leading to UI inconsistencies.
- **Hard to scale**: As the app grows, manually tracking which DOM nodes need updating becomes unmanageable.

---

## Declarative Programming

### Core Idea
> **"Tell the computer *what* the result should look like — let it figure out *how*."**

In the declarative style, you describe the **desired end state** of the UI. The runtime (framework/compiler) is responsible for comparing the current state to the desired state and making the necessary changes to the DOM.

### How it Works in Frontend
You define a **template or component** that describes what the UI should look like *given the current state*. When state changes:
- The framework detects the change.
- It computes the **diff** (difference between old and new UI) via a process called **reconciliation**.
- It applies the **minimal set of DOM updates** automatically.

You never touch the DOM directly.

### Example
The same counter, written declaratively in React:

```jsx
// Declarative approach (React)
import { useState } from 'react';

function Counter() {
  const [count, setCount] = useState(0);

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>Increment</button>
    </div>
  );
}
```

Notice: there is **no** `document.createElement`, no manual DOM update. You simply describe *what* the UI should render for a given `count`, and React handles the rest.

### Automation
- **Automated function integration**: The framework wires together rendering logic and state bindings automatically.
- **Automated DOM updates**: Reconciliation engine (e.g., React's Virtual DOM) diffs and patches the real DOM efficiently.
- **Predictable**: The UI is always a pure function of the current state — no hidden mutations.

### Advantages over Imperative
- **Less code**: Focus on *what*, not *how*.
- **Predictable UI**: The rendered output is always determined by state — no stale DOM nodes.
- **Scalable**: Adding more components doesn't increase coordination complexity.
- **Testable**: Components are easier to unit test since they are functions of state.

---

## The Declarative Paradigm: `UI = f(state)`

This is the **foundational equation** of modern frontend development, formalized by frameworks like **React** and **Flutter**.

```
UI = f(state)
```

### What Each Part Means

| Symbol | Represents | In Practice |
|---|---|---|
| **`UI`** | The visual output rendered on screen | The actual pixels, layout, and interactive elements the user sees |
| **`f`** | The rendering/build function | Component functions, `render()` methods, `build()` methods in Flutter |
| **`state`** | The current data / application state | All variables, props, and data that describe the current condition of the app |

### Breaking it Down

#### `state` — The Input
- State is the **single source of truth**.
- It includes everything the UI needs to know: is the user logged in? what items are in the cart? is a modal open?
- When state changes, **the entire equation is re-evaluated**.

#### `f` — The Rendering Function
- A pure function (ideally): given the same state, it always produces the same UI.
- In React: a function component.
- In Flutter: the `build()` method.
- In Vue: the template + script logic.

#### `UI` — The Output
- The visual representation resulting from applying `f` to the current `state`.
- The framework then **reconciles** this new UI with the previously rendered UI and patches only what changed.

### Why This Matters

Before this paradigm, developers had to manually keep the UI in sync with data — a major source of bugs. `UI = f(state)` makes the relationship **explicit and automatic**:

- Change the state → `f` runs again → UI updates automatically.
- No manual DOM calls needed.
- The UI is always **consistent** with the state.

### Concept Origin
This idea was popularized by:
- **React** (Facebook, 2013) — component-based rendering, Virtual DOM
- **Flutter** (Google, 2018) — widget tree rebuilt on state change via `build()`
- **Vue, Svelte, SolidJS** — various implementations of the same core idea

---

## Summary

!!! takeaways "Remember"
    - Imperative: *how* (step-by-step DOM edits). Declarative: *what* (describe the result and let the framework do the steps).
    - In imperative UI code, every new feature multiplies the DOM updates you have to keep in sync, which causes bugs.
    - `UI = f(state)`: the screen is a pure function of the data. Change the state, and the UI follows.
    - SQL, HTML and Vue templates are all declarative.

```
Imperative  →  "Do this, then this, then update that element..."
Declarative →  "This is what the UI should look like. Now figure it out."
```

- The **imperative** approach gives full control but is fragile and hard to scale.
- The **declarative** approach is the foundation of all modern frontend frameworks.
- `UI = f(state)` is the elegant mathematical expression of the declarative paradigm: the UI is always a **deterministic function** of the current state.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Is `document.querySelector('#count').textContent = count` imperative or declarative? What would the declarative version look like in Vue?

    ??? success "Show answer"
        Imperative: you tell the DOM exactly what to change. Declarative Vue: `<span>{{ count }}</span>`, where you only change `this.count`.

!!! quiz "Question 2"
    In `UI = f(state)`, what does it mean that `f` should be *pure*?

    ??? success "Show answer"
        Given the same state, it always produces the same UI, with no hidden side effects. That makes the UI predictable and easy to test.
