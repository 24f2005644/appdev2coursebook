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

## Why network calls must be asynchronous

How long a request takes depends on things neither your code nor the server controls: the distance to the server, a weak mobile signal, how busy the server is, the DNS lookup and the TLS handshake. The same request can take 50 ms or 5 seconds.

Meanwhile, the browser's **main thread** does everything else as well: it runs all your JavaScript, handles clicks, keys and scrolling, works out the layout, and paints the screen, ideally 60 times a second (a frame every 16 ms or so). If that thread sat waiting for a response, the page would freeze exactly as in the opening problem, until the browser offered to kill the script.

So JavaScript never waits. It:

1. **starts** the request, handing it to the browser;
2. **returns** at once, so the thread keeps handling clicks and painting;
3. **runs a callback** when the response arrives, to update the page.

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

## Recap: call stack and event loop

You met these in [Week 2](../week2/03_asynchrony_and_runtime.md#the-event-loop). Here is the short version, because everything in this week builds on it.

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

!!! mistake "Common mistake: thinking `async` makes slow code non-blocking"
    Marking a function `async` doesn't move its work off the main thread. This still freezes the page for as long as the loop runs:

    ```javascript
    async function crunch(rows) {
      return rows.map(expensiveCalculation);   // runs entirely on the main thread
    }
    ```

    `async`/`await` only helps when you're *waiting* for something the browser does elsewhere, such as a network response or a timer. Heavy computation needs a Web Worker, smaller chunks of work, or the server.

## Concurrency and parallelism

These sound alike but mean different things:

| | Concurrency | Parallelism |
|---|---|---|
| **Means** | Several tasks *in progress* at once, taking turns | Several tasks *running at the same instant* |
| **Needs** | One worker is enough | Several workers (CPU cores, threads, machines) |
| **Café analogy** | One barista making two coffees: grind for A, pour for B, froth for A… | Two baristas, each making one coffee |

All parallel work is concurrent, but concurrent work needn't be parallel.

JavaScript code on the main thread is concurrent, not parallel: many requests can be in flight, but only one callback runs at a time. The *browser*, though, is parallel. Its network, timer and rendering work happens on other threads alongside your script:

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

| Mechanism | Concurrent or parallel? |
|---|---|
| Event loop, `fetch`, timers | Concurrent: callbacks take turns on the main thread |
| Web Workers | Parallel: separate JavaScript threads on other cores |
| Several Flask worker processes or servers | Parallel (Week 9) |

??? info "Deep dive: a Web Worker"
    A Web Worker runs a separate script on its own thread. It can't touch the DOM; it exchanges messages with the page instead.

    ```javascript
    // main.js
    const worker = new Worker("worker.js");
    worker.postMessage([1, 2, 3, 4, 5]);
    worker.onmessage = (event) => console.log("Sum:", event.data);   // Sum: 15
    ```

    ```javascript
    // worker.js
    self.onmessage = (event) => {
      const sum = event.data.reduce((a, b) => a + b, 0);   // heavy work goes here
      self.postMessage(sum);
    };
    ```

    The page stays responsive while the worker computes, because the two run in parallel.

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

!!! quiz "Question 3"
    A developer wraps a 4-second image-filtering loop in an `async` function and `await`s it, but the page still freezes. Why, and what would help?

    ??? success "Show answer"
        `async` doesn't move work to another thread; the loop still runs on the main thread, blocking clicks and painting. Move the computation into a Web Worker, split it into small chunks with breaks between them, or do it on the server.
