# Asynchrony and the JavaScript runtime

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain why JavaScript needs asynchrony on a single thread.
    - Trace code through the call stack, the task queue and the event loop.
    - Recognise blocking code and callback hell.
    - Follow the evolution from callbacks to promises to `async`/`await`.

!!! question "Start with a problem"
    Why does this log `undefined`?

    ```javascript
    let data;
    fetch('/api/courses').then(r => r.json()).then(d => { data = d; });
    console.log(data);   // undefined
    ```

    The `console.log` runs before the response arrives. Understanding *why* means understanding the JavaScript runtime.

---

## Why asynchrony

Many operations take an unpredictable time: a network request, reading a file, waiting for a click or a timer. If the program simply waited (*blocked*), the whole page would freeze until each one finished.

**Asynchrony** means starting the slow operation, carrying on with other work, and handling the result when it's ready. JavaScript has three ways to write this, from oldest to newest: callbacks, promises, and `async`/`await`. All three run on the same machinery: the call stack, the queues and the event loop.

## The call stack

Each function call gets an *execution context*: its local variables, its `this`, and where to return to. The **call stack** holds these contexts. A call pushes one on; a return pops it off. Whatever is on top is running.

```javascript
function h() { return 1 + 1; }
function g() { return h(); }
function f() { return g(); }
f();
```

| Step | What happens | Stack (top first) |
|---|---|---|
| 1 | `f()` is called | `f` |
| 2 | `f` calls `g()` | `g`, `f` |
| 3 | `g` calls `h()` | `h`, `g`, `f` |
| 4 | `h` returns 2 | `g`, `f` |
| 5 | `g` returns, then `f` returns | empty |

The stack has a size limit. A function that calls itself forever fails with `RangeError: Maximum call stack size exceeded`.

To watch this happen, paste code into [Loupe](http://latentflip.com/loupe), a visual simulator of the stack, queue and event loop.

## The event loop

There is only one stack, so only one piece of JavaScript runs at a time. Slow work is therefore handed to the browser (or Node.js), which does it outside JavaScript and queues your callback when it's done:

```mermaid
flowchart LR
    S[Call stack] -- "fetch, setTimeout,<br/>addEventListener" --> W[Web APIs<br/>run outside JS]
    W -- "timer fires,<br/>click happens" --> T[Task queue]
    W -- "Promise settles" --> M[Microtask queue]
    M -- "1 · all of them,<br/>when the stack is empty" --> S
    T -- "2 · then one task" --> S
```

- **Task queue:** callbacks from timers, events and I/O.
- **Microtask queue:** promise callbacks (`.then`, and the code after an `await`).
- **Event loop:** whenever the stack is empty, it runs every waiting microtask, then takes one task, and repeats.

```javascript
console.log('A');
setTimeout(() => console.log('B'), 0);           // task queue
Promise.resolve().then(() => console.log('C'));  // microtask queue
console.log('D');
```

**Output:** `A`, `D`, `C`, `B`. `A` and `D` are synchronous. When the stack empties, the microtask `C` runs before the task `B`, even though the timer was 0 ms.

!!! mistake "Common mistake: \"`setTimeout(fn, 0)` runs immediately\""
    It runs *after* the current code finishes **and** after every pending Promise callback. Use it to defer work, never to order things relative to Promises.

### Back to the `undefined`

`fetch` starts the request and returns at once. The `.then` callbacks are queued for later, so `console.log(data)` runs while `data` is still unset. Use the data *inside* the callback, or `await` it:

```javascript
async function loadCourses() {
  const r = await fetch('/api/courses');
  const data = await r.json();
  console.log(data);              // the courses
}
```

In a Vue component the same idea looks like this: assign the result to reactive data, and the template updates when it arrives.

```javascript
data() { return { courses: [] }; },
async created() {
  const r = await fetch('/api/courses');
  this.courses = await r.json();
}
```

## Blocking

A function always *runs to completion*: the event loop never interrupts it. So a long-running piece of code holds the only thread, and while it runs the page can't repaint, respond to clicks, or run any other callback.

```javascript
setTimeout(() => console.log("callback"), 0);
for (let i = 0; i < 1_000_000_000; i++) {}   // takes a second or more
console.log("loop done");
// "loop done" first; the callback waited for the whole loop
```

| To avoid blocking | How | For |
|---|---|---|
| Async APIs | `fetch`, timers, `fs.promises`, never synchronous XHR | Network and file I/O |
| Split the work | Process a chunk, then schedule the next with `setTimeout` | Long loops over data |
| Web Workers | Run code on a separate thread | Heavy computation such as image processing |
| `requestAnimationFrame` | Run work just before the next repaint | Animations |

## From callbacks to async/await

### Callbacks

The original approach: pass a function to call when the work is done. Node.js uses the *error-first* convention, where the first argument is the error (or `null`):

```javascript
const fs = require("fs");

console.log("Before read");
fs.readFile("notes.txt", "utf8", (err, data) => {
  if (err) return console.error("Error:", err.message);
  console.log(data);
});
console.log("After read");
// Before read, After read, then the file contents
```

When each step depends on the previous one, callbacks nest deeper and deeper, with error handling repeated at each level. This is *callback hell*:

```javascript
fs.readFile("a.txt", "utf8", (err, a) => {
  if (err) return handle(err);
  fs.readFile("b.txt", "utf8", (err, b) => {
    if (err) return handle(err);
    fs.writeFile("out.txt", a + b, (err) => {
      if (err) return handle(err);
      // and deeper...
    });
  });
});
```

### Promises

A **promise** is an object standing for a value that will arrive later. It starts *pending*, then becomes either *fulfilled* with a value or *rejected* with an error, exactly once. `.then` returns a new promise, so steps chain flat, and one `.catch` handles an error from any step:

```javascript
const fsp = require("fs/promises");

fsp.readFile("a.txt", "utf8")
  .then(a => fsp.readFile("b.txt", "utf8").then(b => a + b))
  .then(text => fsp.writeFile("out.txt", text))
  .catch(err => console.error("Error:", err.message))
  .finally(() => console.log("Done either way"));
```

### async/await

`async`/`await` is promise code written top to bottom. An `async` function always returns a promise. `await` pauses *that function* until the promise settles, while the thread carries on with other work. Errors are caught with an ordinary `try/catch`:

```javascript
async function combine() {
  try {
    const a = await fsp.readFile("a.txt", "utf8");
    const b = await fsp.readFile("b.txt", "utf8");
    await fsp.writeFile("out.txt", a + b);
  } catch (err) {
    console.error("Error:", err.message);
  }
}
```

The two reads don't depend on each other, so they can run at the same time:

```javascript
const [a, b] = await Promise.all([
  fsp.readFile("a.txt", "utf8"),
  fsp.readFile("b.txt", "utf8"),
]);
```

| | Callbacks | Promises (ES2015) | async/await (ES2017) |
|---|---|---|---|
| **Sequencing** | Nesting | `.then` chains | Plain lines |
| **Errors** | Checked at every level | One `.catch` | `try/catch` |
| **Today** | Old Node APIs, event listeners | Libraries, `Promise.all` | The default for new code |

!!! mistake "Common mistake: forgetting `await`"
    `const r = fetch(url); r.json()` fails with "r.json is not a function", because `r` is a promise, not a response. Likewise, an `async` function called without `await` returns immediately, and its errors become unhandled rejections. If a value comes from a promise, `await` it, or use `.then`.

??? info "Deep dive: how one thread serves many users"
    A Node.js server spends most of its time waiting for databases, files and other services. With non-blocking I/O, one thread starts a request's database query, then serves other requests while it waits, and returns to the first request when its result is queued.

    Thread-per-request servers instead give each request a thread that sits idle while it waits. For I/O-heavy work, the event-driven model handles many more connections with less memory. For CPU-heavy work it doesn't help, since a long computation still blocks the one thread; that is what worker threads, or task queues like Celery in Week 9, are for.

## Summary

!!! takeaways "Remember"
    - One thread, one call stack: only one piece of JavaScript runs at a time (run-to-completion).
    - Slow work (timers, network, file I/O) is handed to the host. Its callback waits in a queue until the stack is empty.
    - `setTimeout(fn, 0)` means "run after the current code finishes", not "run now".
    - Promise callbacks (microtasks) run before timer callbacks (macrotasks).
    - `async`/`await` is promise code that reads top-to-bottom. Errors are handled with `try/catch`.

??? abstract "Recap card"
    | Concept | Key idea |
    |---|---|
    | **Call stack** | Last in, first out; the function on top is running |
    | **Run to completion** | A function is never interrupted; long code blocks everything |
    | **Web / Node APIs** | Do timers, network and file I/O outside JavaScript |
    | **Task queue** | Timer, event and I/O callbacks |
    | **Microtask queue** | Promise callbacks; all run before the next task |
    | **Event loop** | When the stack is empty: microtasks, then one task, repeat |
    | **Callbacks** | Error-first `(err, data)`; nest into callback hell |
    | **Promises** | Pending, then fulfilled or rejected; chain with `.then`, one `.catch` |
    | **async/await** | Promise code that reads top to bottom; `try/catch` for errors |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    In what order are the letters printed?

    ```javascript
    console.log('A');
    setTimeout(() => console.log('B'), 0);
    Promise.resolve().then(() => console.log('C'));
    console.log('D');
    ```

    ??? success "Show answer"
        `A D C B`. The synchronous code runs first (A, D). Then microtasks (the promise, C), then the timer task (B).

!!! quiz "Question 2"
    A button handler runs a loop that takes 3 seconds. What does the user experience, and why?

    ??? success "Show answer"
        The page freezes: no clicks, scrolling or repaints for 3 seconds. Rendering and event handling share the single thread, and the loop holds it the whole time.

!!! quiz "Question 3"
    Rewrite with `async`/`await`: `fetch(url).then(r => r.json()).then(data => show(data)).catch(err => log(err))`

    ??? success "Show answer"
        ```javascript
        async function load() {
          try {
            const r = await fetch(url);
            const data = await r.json();
            show(data);
          } catch (err) {
            log(err);
          }
        }
        ```

!!! quiz "Question 4"
    `const user = getUser(1); console.log(user.name);` prints `undefined`, where `getUser` is an `async` function. What is `user`, and how do you fix it?

    ??? success "Show answer"
        `user` is a pending promise; an `async` function always returns one, and a promise has no `name` property. Write `const user = await getUser(1);` inside an `async` function, or `getUser(1).then(user => console.log(user.name))`.
