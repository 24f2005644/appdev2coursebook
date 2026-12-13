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

## Two ways to build a UI

| | Imperative | Declarative |
|---|---|---|
| **You write** | *How*: each step, in order | *What*: the result you want |
| **The DOM** | You create and change elements yourself | The framework updates it for you |
| **When data changes** | You find every affected element and update it | You change the data; the view follows |
| **Examples** | Plain DOM code, jQuery | Vue templates, React, HTML, SQL |

## Imperative: tell it how

A counter in plain JavaScript. You create each element, add it to the page, listen for clicks, and update the text yourself:

```javascript
let count = 0;

const display = document.createElement("p");
display.textContent = `Count: ${count}`;
document.body.appendChild(display);

const button = document.createElement("button");
button.textContent = "Increment";
button.addEventListener("click", () => {
  count++;
  display.textContent = `Count: ${count}`;   // you must remember this line
});
document.body.appendChild(button);
```

This is fine for one counter. Now show the count in the page title, a badge and a progress bar too: every place that displays `count` needs its own update line in every handler that changes it. Forget one and the screen shows stale data. As an app grows, keeping the DOM in step with the data by hand becomes the main source of bugs.

## Declarative: describe what

The same counter in Vue 2. The template describes what the page looks like for any value of `count`; the click handler only changes the data:

```html
<div id="app">
  <p>Count: {{ count }}</p>
  <button @click="count++">Increment</button>
</div>

<script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
<script>
  new Vue({
    el: "#app",
    data: { count: 0 },
  });
</script>
```

There is no `createElement` and no `textContent`. When `count` changes, Vue works out which parts of the page depend on it and updates only those. Showing the count in three more places means writing `{{ count }}` three more times, with no extra update code.

And the problem at the top of the page:

```html
<li v-for="course in courses.filter(c => !c.done)" :key="course.id">
  {{ course.title }}
</li>
```

Mark a course done, and it disappears from the list on its own.

??? example "The same counter in React"
    React is declarative too; only the syntax differs:

    ```jsx
    import { useState } from "react";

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

## UI = f(state)

Declarative frameworks share one idea:

> **UI = f(state)**: what's on screen is a function of the current data.

| Part | Is | In Vue |
|---|---|---|
| **state** | All the data that describes the app right now: the user, the cart, whether a menu is open | `data`, `props`, Vuex state |
| **f** | The code that turns state into a view | The template, plus `computed` properties |
| **UI** | The result on screen | The rendered DOM |

When the state changes, the framework re-runs `f` and patches the real DOM to match, changing only what differs (*reconciliation*, done with a virtual DOM in Vue and React).

`f` should be *pure*: the same state always gives the same UI, with no side effects such as fetching data or changing other variables. Then the screen can never drift out of step with the data, and every screen can be reproduced by setting up its state.

!!! mistake "Common mistake: changing the DOM by hand inside a Vue app"
    `document.querySelector("#count").textContent = 5` inside a Vue component works until Vue next re-renders, which silently overwrites your change. Inside a Vue app, change the data and let the template follow. Direct DOM access is for things outside Vue's control, such as giving focus to an input or starting a chart library, done through `this.$refs` in `mounted`.

??? info "Deep dive: where the idea came from"
    React (2013) popularised rendering components as a function of state, with a virtual DOM to apply the changes efficiently. Flutter (2018) applied the same model to mobile apps, rebuilding its widget tree in `build()` when state changes. Vue (2014), Svelte and SolidJS implement the same idea in different ways: Vue tracks exactly which data each part of the template uses, while Svelte compiles templates into direct DOM updates at build time.

## Summary

!!! takeaways "Remember"
    - Imperative: *how* (step-by-step DOM edits). Declarative: *what* (describe the result and let the framework do the steps).
    - In imperative UI code, every new feature multiplies the DOM updates you have to keep in sync, which causes bugs.
    - `UI = f(state)`: the screen is a pure function of the data. Change the state, and the UI follows.
    - SQL, HTML and Vue templates are all declarative.

??? abstract "Recap card"
    | | Imperative | Declarative |
    |---|---|---|
    | **Says** | "Do this, then this, then update that element" | "This is what the UI should look like" |
    | **Strength** | Full control | Less code; the screen always matches the data |
    | **Weakness** | Fragile as the app grows | You work through the framework's rules |
    | **In this course** | Week 1 DOM code | Vue from Week 4 onwards |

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

!!! quiz "Question 3"
    You add a "courses left" badge to a page built with plain DOM code, and it shows the wrong number after a student finishes a course. Why is this bug less likely in Vue?

    ??? success "Show answer"
        In plain DOM code, every handler that changes the course list must also remember to update the badge. In Vue, the badge is `{{ courses.filter(c => !c.done).length }}`; it depends on the data, so it updates whenever the data changes, with nothing to forget.
