# Asynchronous JavaScript fundamentals

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain why network and timer operations must be asynchronous.
    - Name the four parts of the runtime: call stack, Web APIs, callback queue, event loop.
    - Trace a program through those parts.
    - Distinguish concurrency from parallelism.

!!! prereq "Before you start"
    [Asynchrony and the JavaScript runtime](../week2/03_asynchrony_and_runtime.md). This page goes deeper into the same model.

!!! question "Start with a problem"
    You click "Load results". For three seconds the page freezes: you can't scroll, buttons don't respond, and the browser offers to stop the script.

    The code waited for the network on JavaScript's only thread. This page explains the model that avoids that.

---

## The Need for Asynchronous Operations

### The Core Problem: Factors Outside Our Control

When a web app fetches data from a server, the duration of that operation is determined by factors **completely outside the control** of both the client and the server code:

- **Network latency** — physical distance data must travel, routing hops, undersea cables
- **Network disruptions** — packet loss, mobile handoffs, intermittent connectivity
- **Server load** — the remote server may be handling thousands of simultaneous requests, causing queuing delays
- **DNS resolution delays** — converting a domain name to an IP address takes time
- **TLS/SSL handshake** — establishing a secure encrypted connection adds round-trips

There is **no way to predict or guarantee** how long any given HTTP request will take — it could be 50ms or 5 seconds.

---

### The Single-Threaded Constraint

JavaScript in the browser runs on a **single main thread**. This one thread is responsible for:
- Executing all JavaScript code
- Responding to user interactions (clicks, keyboard, scroll)
- Running CSS layout calculations
- Painting frames to the screen (ideally 60 fps = 1 frame every ~16ms)

There is no second thread to offload work to (within the main JS runtime itself).

#### What Happens If We Block This Thread?

Imagine JavaScript had a hypothetical `fetchSync()` that waited for the response before returning:

```js
// Careful: Hypothetical blocking example — this is NOT how real fetch() works
const data = fetchSync('https://api.example.com/data');  // Takes 2 seconds
console.log(data);  // Only runs after the 2-second wait
```

During those 2 seconds:
- The single thread is **stuck** waiting
- The browser **cannot process click events** — buttons don't respond
- The browser **cannot scroll** the page
- The browser **cannot repaint** — animations freeze
- The user sees a completely unresponsive, frozen page
- In severe cases, the browser shows a **"Page Unresponsive"** dialog

This is completely unacceptable for user experience.

---

### The Solution: The Non-Blocking Execution Model

Instead of waiting, JavaScript uses a **non-blocking** approach:

1. **Start the operation** — hand the request off to the browser's background APIs
2. **Return immediately** — the main thread is freed to keep running other code
3. **Register a callback** — a function to call when the operation eventually completes
4. **Continue executing** — the main thread processes other events, renders frames, handles clicks
5. **Handle the result** — when the data arrives, the registered callback is executed to update the UI

```mermaid
%%{init: {"themeVariables": {"titleColor": "#8a8a8a", "sectionBkgColor": "transparent", "altSectionBkgColor": "transparent", "sectionBkgColor2": "transparent", "gridColor": "#8a8a8a55"}}}%%
gantt
    title The same 2-second request, blocking and non-blocking
    dateFormat HH:mm:ss
    axisFormat %S s
    section Blocking
    Wait for the response (page frozen) :crit, t1, 00:00:00, 2s
    Process data                         :t2, 00:00:02, 1s
    section Non-blocking
    Start request                        :t3, 00:00:00, 1s
    Handle clicks, render UI             :t4, 00:00:01, 1s
    Process data when it arrives         :t5, 00:00:02, 1s
```

With a blocking call, the page ignores clicks until the response arrives. With a non-blocking one, the network waits in the background while the page stays usable.

---

## Recap: call stack and event loop

You met these in [Week 2](../week2/03_asynchrony_and_runtime.md#event-loop-and-task-queue). Here is the short version, because everything in this week builds on it.

| Piece | What it does | Example |
|---|---|---|
| **Call stack** | Runs your JavaScript, one function at a time | `greet()` inside `main()` |
| **Web APIs** | The browser does the slow waiting outside JavaScript | `fetch()`, `setTimeout()`, event listeners |
| **Microtask queue** | Holds Promise callbacks (`.then`, code after `await`) | `res.json().then(...)` |
| **Task queue** | Holds timer, event and I/O callbacks | the `setTimeout` callback |
| **Event loop** | When the stack is empty: run *all* microtasks, then *one* task, repeat | |

!!! quiz "Quick check: predict the output"
    ```javascript
    console.log('A');
    setTimeout(() => console.log('B'), 0);
    Promise.resolve().then(() => console.log('C'));
    console.log('D');
    ```

    ??? success "Show answer"
        `A D C B`. Synchronous code first; then, with the stack empty, the microtask (`C`) before the task (`B`).

**Why this matters for Vue:** when `mounted()` calls `fetch()`, the request is handed to the browser and `mounted()` returns at once. Vue renders the page with your empty or loading state, and the data arrives later through the microtask queue. That is why every component that loads data needs a loading state.

---

## Concurrency vs. Parallelism

These two terms are frequently confused but describe fundamentally different concepts.

---

### Definitions

**Concurrency** — *dealing with multiple things at once*
> Multiple tasks are **in progress** simultaneously, but they may not be executing at the exact same physical instant. They make progress by taking turns on a shared resource (time-multiplexing / interleaving).

**Parallelism** — *doing multiple things at once*
> Multiple tasks are **physically executing** at the exact same instant on separate processing units (different CPU cores or processors).

---

### Visual Analogy

```
CONCURRENCY — a single barista making multiple coffees:
  [Coffee A: grind beans] → [Coffee B: pour water] → [Coffee A: froth milk] → [Coffee B: finish]
  One person, multiple tasks interleaved over time.

PARALLELISM — multiple baristas each making their own coffee:
  Barista 1: [═══════════ Coffee A ═══════════]
  Barista 2: [═══════════ Coffee B ═══════════]
  Multiple people, each task running simultaneously.
```

---

### The Fundamental Relationship

> **Parallelism implies concurrency, but concurrency does NOT require parallelism.**

- If tasks are running in parallel (on different cores), they are by definition also concurrent
- But tasks can be concurrent (interleaved, time-multiplexed) on a single core without any parallelism

---

### How JavaScript Implements Concurrency

JavaScript is **single-threaded** — it achieves concurrency through **interleaving** via the Event Loop, not through parallelism:

```mermaid
sequenceDiagram
    participant M as JavaScript main thread
    participant N as Browser network code
    M->>N: start fetch
    Note over M: runs code B, handles a click, runs code C
    Note over N: does the actual HTTP work in parallel
    N-->>M: queues the callback when the response arrives
    Note over M: runs the callback when it's free
```

The JavaScript code itself runs one piece at a time (no parallelism within JS code), but the **browser as a whole is multithreaded** — the network thread, timer thread, and rendering thread all run in parallel with the JS thread. Only the callbacks registered with those APIs get queued back onto the single JS thread.

---

### Concurrency in JavaScript Runtimes

| Environment | Mechanism | Concurrency or Parallelism? |
|---|---|---|
| **Single JS main thread** | Event Loop + Callback Queue | **Concurrency** (interleaved on one thread) |
| **`setTimeout` / `setInterval`** | Browser timer thread queues callbacks | **Concurrency** (callback runs on main thread when due) |
| **`fetch()` / network requests** | Browser network thread; callback queued on completion | **Concurrency** (callback runs on main thread when response arrives) |
| **Web Workers** | Separate JS execution thread per worker | **Parallelism** (truly simultaneous JS execution on different CPU cores) |

```js
// Web Workers: genuine parallelism in the browser
// main.js (runs on main thread)
const worker = new Worker('worker.js');    // spawns a new parallel thread

worker.postMessage({ task: 'heavyCalc', data: [1,2,3,4,5] });

worker.onmessage = function(event) {
    // Runs on main thread after worker finishes
    console.log('Result:', event.data.result);
};

// worker.js (runs on a SEPARATE parallel thread — does not block the UI)
self.onmessage = function(event) {
    const result = event.data.data.reduce((a, b) => a + b, 0);
    self.postMessage({ result });
};
```

---

## Summary

!!! takeaways "Remember"
    - Network speed, the server and the user are outside your control, so you can't block while waiting for them.
    - Web APIs (timers, `fetch`, DOM events) run outside the JavaScript thread and queue a callback when done.
    - The event loop moves a queued callback onto the stack **only when the stack is empty**.
    - **Concurrency** = juggling many tasks over time (JavaScript does this). **Parallelism** = running at the same instant on several cores (Web Workers, or several servers).

??? abstract "Recap card"
    | Idea | Key points |
    |---|---|
    | **Why async** | Networks are slow and unpredictable; blocking the one JS thread freezes the page |
    | **Call stack** | Runs the current synchronous code, one frame at a time |
    | **Web APIs** | The browser runs timers, network requests and events outside the JS thread |
    | **Queues** | Finished callbacks wait in the task queue; promise callbacks in the microtask queue |
    | **Event loop** | When the stack is empty, run all microtasks, then the next task, and repeat |
    | **Concurrency vs parallelism** | Concurrency interleaves tasks (one core is enough); parallelism runs them at the same time. The event loop is concurrent; Web Workers are parallel |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Is JavaScript in the browser concurrent, parallel, or both? Explain.

    ??? success "Show answer"
        Concurrent: one thread interleaves many pending tasks through the event loop. The *browser* does work in parallel (network, rendering), and Web Workers add real parallel JavaScript threads, but your main script is not parallel.

!!! quiz "Question 2"
    `setTimeout(cb, 1000)` is called, and then a loop runs for 3 seconds. When does `cb` run?

    ??? success "Show answer"
        After about 3 seconds, not 1. The timer expires at 1 second and queues `cb`, but the event loop can't run it until the loop finishes and the stack is empty. The delay is a *minimum*, not a guarantee.
