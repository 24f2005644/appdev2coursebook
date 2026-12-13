# Callbacks, events, and promises

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Write callback-style asynchronous code and recognise callback hell.
    - Explain event-driven programming with DOM events.
    - Create, chain and handle errors in promises, and use `async`/`await`.
    - Choose between `Promise.all`, `race` and `allSettled`.

!!! prereq "Before you start"
    [Asynchronous JavaScript fundamentals](02_asynchronous_javascript_fundamentals.md).

!!! question "Start with a problem"
    Log in, then load the student's courses, then load grades for each course, with error handling at every step. Written with callbacks, the code drifts right into a "pyramid" that is hard to read and easy to break.

    Promises and `async`/`await` express the same steps as flat, readable code.

---

## Callbacks

An asynchronous function can't *return* its result, because the result doesn't exist yet when it returns:

```javascript
let result = loadCourses();   // starts a request, returns immediately
console.log(result);          // undefined: the data hasn't arrived
```

The oldest fix is to pass in a function, a **callback**, for it to call when it's done. Often there are two, one for success and one for failure:

```javascript
function loadCourses(userId, onSuccess, onError) {
  setTimeout(() => {                         // stands in for a network request
    if (Math.random() < 0.2) onError(new Error("Network error"));
    else onSuccess([{ id: 10, title: "MAD2" }]);
  }, 1000);
}

loadCourses(1,
  courses => console.log("Courses:", courses),
  err => console.error(err.message),
);
console.log("Request sent");   // prints first
```

A function that takes other functions as arguments, like `loadCourses`, is a *higher-order function*.

### Callback hell

Now the opening problem: log in, then load courses, then load grades. Each step needs the previous result, so each callback nests inside the last, with an error handler at every level:

```javascript
login("asha", user => {
  loadCourses(user.id, courses => {
    loadGrades(courses[0].id, grades => {
      show(grades);
    }, err => showError(err));
  }, err => showError(err));
}, err => showError(err));
```

Beyond the shape, there's a deeper problem: *inversion of control*. You hand your callback to someone else's code and trust it to call it exactly once, never twice or not at all. Nothing guarantees that.

## Events

Event handlers are callbacks too, but for things that can happen any number of times. You register a function, and the browser calls it whenever the event fires:

```javascript
document.querySelector("#search").addEventListener("keydown", (event) => {
  if (event.key === "Enter") search(event.target.value);
});

document.querySelector("#signup").addEventListener("submit", (event) => {
  event.preventDefault();                       // stop the page reloading
  const data = Object.fromEntries(new FormData(event.target));
  console.log(data);
});
```

| | Callback | Event handler |
|---|---|---|
| **Called** | Once, when one operation finishes | Every time the event happens: zero, one or many times |
| **Example** | `loadCourses(id, onSuccess)` | `addEventListener("click", fn)` |

Vue uses the same idea: `@click="save"` registers a handler, and a child component's `this.$emit("saved", course)` fires a custom event that the parent handles with `@saved="onSaved"`.

## Promises

A **promise** is an object that stands for a result that will arrive later.

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Fulfilled: resolve(value)
    Pending --> Rejected: reject(error)
    Fulfilled --> [*]
    Rejected --> [*]
```

Once a promise is *settled* (fulfilled or rejected), it never changes again. Here is `loadCourses` returning a promise instead of taking callbacks:

```javascript
function loadCourses(userId) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (Math.random() < 0.2) reject(new Error("Network error"));
      else resolve([{ id: 10, title: "MAD2" }]);
    }, 1000);
  });
}

loadCourses(1)
  .then(courses => console.log("Courses:", courses))
  .catch(err => console.error(err.message))
  .finally(() => console.log("Done either way"));
```

In practice you rarely write `new Promise` yourself; `fetch`, Axios and most libraries already return promises.

Promises are more than nicer syntax. They fix the trust problem:

| Guarantee | Means |
|---|---|
| **Settles once** | Calling `resolve` or `reject` again does nothing |
| **Handlers run once** | Each `.then` handler is called exactly once, never twice or never |
| **Always asynchronous** | Handlers run as microtasks, even if the promise has already settled |
| **You stay in control** | You attach the handlers; the code that made the promise can't call them wrongly |
| **Errors flow down** | A `throw` or rejection anywhere in a chain skips to the next `.catch` |

### Flat chains

`.then` returns a *new* promise for whatever its handler returns. Return the next promise, and the steps line up instead of nesting:

```javascript
login("asha")
  .then(user => loadCourses(user.id))           // return the next promise
  .then(courses => loadGrades(courses[0].id))
  .then(grades => show(grades))
  .catch(err => showError(err));                // one handler for every step
```

### async/await

`async`/`await` is the same promise code written as ordinary lines (it was added in ES2017). Here is the opening problem, solved, including grades for *every* course:

```javascript
async function loadDashboard(name) {
  try {
    const user = await login(name);
    const courses = await loadCourses(user.id);
    const grades = await Promise.all(courses.map(c => loadGrades(c.id)));
    show(grades);
  } catch (err) {
    showError(err);                             // any failure above lands here
  } finally {
    hideSpinner();
  }
}
```

`await` pauses only this function; the rest of the page keeps running.

!!! mistake "Common mistake: `await` inside `forEach`"
    `forEach` doesn't wait for `async` callbacks. This logs `0`, because the loop finishes before any grade arrives:

    ```javascript
    const grades = [];
    courses.forEach(async c => grades.push(await loadGrades(c.id)));
    console.log(grades.length);   // 0
    ```

    Use `for...of` to go one at a time, or `await Promise.all(courses.map(...))` to run them together, as above.

### When does a promise start?

A promise's work starts when the promise is *created*, not when you `await` it. `await` only waits:

```javascript
const p1 = new Promise(resolve => setTimeout(() => resolve("p1"), 5000));
const p2 = new Promise(resolve => setTimeout(() => resolve("p2"), 3000));

async function run() {
  console.log(await p1);   // after 5 s
  console.log(await p2);   // immediately: p2 finished at 3 s
}
run();
```

```mermaid
%%{init: {"themeVariables": {"titleColor": "#8a8a8a", "sectionBkgColor": "transparent", "altSectionBkgColor": "transparent", "sectionBkgColor2": "transparent", "gridColor": "#8a8a8a55"}}}%%
gantt
    title Two promises started together, awaited one after the other
    dateFormat HH:mm:ss
    axisFormat %S s
    section Timers
    p1 (5 s)              :t1, 00:00:00, 5s
    p2 (3 s)              :t2, 00:00:00, 3s
    section run()
    await p1              :t3, 00:00:00, 5s
    await p2 (already done) :milestone, t4, 00:00:05, 0s
```

Both timers start at once, so the total is 5 seconds, not 8. If instead you wrote `await new Promise(...)` twice in a row, the second wouldn't be created until the first finished, and it would take 8.

## Running promises together

| Method | Settles when | Fails when | Gives you | Use it for |
|---|---|---|---|---|
| `Promise.all` | All fulfil | The first one rejects | Values, in input order | Independent requests that are all needed |
| `Promise.allSettled` | All settle | Never | `{status, value}` or `{status, reason}` for each | Dashboards where some widgets may fail |
| `Promise.race` | The first settles | The first to settle rejects | That one result | Timeouts |
| `Promise.any` | The first *fulfils* | All reject | The first success | Trying several mirrors |

```javascript
// all: three requests at once; the time is the slowest one, not the sum
const [user, courses, notices] = await Promise.all([
  fetch("/api/me").then(r => r.json()),
  fetch("/api/courses").then(r => r.json()),
  fetch("/api/notices").then(r => r.json()),
]);

// allSettled: show what loaded, report what didn't
const results = await Promise.allSettled(widgets.map(w => loadWidget(w)));
results.forEach(r => r.status === "fulfilled" ? render(r.value) : warn(r.reason));

// race: give up after 3 seconds
const timeout = new Promise((_, reject) =>
  setTimeout(() => reject(new Error("Timed out")), 3000));
const response = await Promise.race([fetch("/api/report"), timeout]);
```

`race` stops *waiting* but doesn't cancel the slow request. To actually cancel a `fetch`, pass it a signal: `fetch(url, { signal: AbortSignal.timeout(3000) })` (see [Fetch and Axios](04_fetch_api_and_axios.md)).

## Summary

!!! takeaways "Remember"
    - Callbacks work, but nesting them (the "pyramid of doom") makes error handling and ordering hard.
    - A promise settles once (fulfilled or rejected) and its callbacks always run asynchronously.
    - `.then` returns a new promise, which is what makes flat chains possible. Return values inside `.then` to pass them along.
    - Independent requests: `await Promise.all([a(), b()])` runs them in parallel. Sequential `await`s are slower.
    - `Promise.all` fails fast on the first rejection. `allSettled` waits for everything and reports each result.

??? abstract "Recap card"
    | Pattern | Key points |
    |---|---|
    | **Callbacks** | Pass a function that's called when the work finishes; nesting leads to "callback hell" with no central error handling |
    | **Events** | Register a listener; the browser calls it whenever the event fires |
    | **Promises** | Pending, then fulfilled or rejected, exactly once; `.then`, `.catch`, `.finally`; chains stay flat with one `.catch` |
    | **async/await** | Nicer syntax for promises; `await` pauses the function, not the thread; a promise starts when created, not when awaited |
    | **`Promise.all`** | All must succeed; the first rejection fails the whole thing |
    | **`Promise.race`** | The first to settle wins; good for timeouts |
    | **`Promise.allSettled`** | Always resolves with every outcome |
    | **`Promise.any`** | The first to succeed wins; fails only if all fail |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Two independent API calls take 1 s each. How long do these take: (a) `const a = await getA(); const b = await getB();` (b) `const [a, b] = await Promise.all([getA(), getB()]);`

    ??? success "Show answer"
        (a) About 2 s, because the calls run one after the other. (b) About 1 s, because they run concurrently.

!!! quiz "Question 2"
    A dashboard loads 5 widgets. If one API fails, the other 4 should still show. Which combinator do you use?

    ??? success "Show answer"
        `Promise.allSettled`. It never rejects and gives each result as `{status: 'fulfilled', value}` or `{status: 'rejected', reason}`. `Promise.all` would reject as soon as one widget failed.

!!! quiz "Question 3"
    What's the bug?

    ```javascript
    fetchUser()
      .then(user => { fetchPosts(user.id) })
      .then(posts => render(posts));
    ```

    ??? success "Show answer"
        The first `.then` uses braces and doesn't `return` anything, so `posts` is `undefined` and `render` runs before the posts arrive. Write `.then(user => fetchPosts(user.id))`.

!!! quiz "Question 4"
    Why does `courses.forEach(async c => { await save(c); }); alert("All saved");` show the alert before anything is saved?

    ??? success "Show answer"
        `forEach` calls each async callback and moves on without waiting for the promises they return, so the alert runs at once. Use `for (const c of courses) await save(c);` or `await Promise.all(courses.map(save));`, then alert.
