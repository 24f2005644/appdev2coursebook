# Week 3: Frontend Architecture and State

This week introduces frontend development, imperative and declarative programming, application state, UI state, and state management through a Tic-Tac-Toe case study.

!!! info "Why this week matters"
    This week gives you the mental model, `UI = f(state)`, that Vue automates. If you understand state here, Vuex in Week 7 will make sense.

- **Builds on:** [Week 2: JavaScript Collections, Modularity, Asynchrony, and JSON](../week2/index.md)
- **Leads to:** [Week 4: Vue.js Fundamentals](../week4/index.md)

## How the topics fit together

```mermaid
flowchart TD
    A[What a frontend is for] --> B[Imperative vs declarative]
    B --> C["UI = f(state)"]
    C --> D[Levels of state: system, application, UI]
    D --> E[Stateless HTTP and where state lives]
    E --> F[Case study: Tic-Tac-Toe]
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [Introduction to frontend development](01_introduction_to_frontend.md) | ~4 min |
| 2 | [Programming paradigms](02_programming_paradigms.md) | ~7 min |
| 3 | [Understanding state](03_understanding_state.md) | ~8 min |
| 4 | [State management](04_state_management.md) | ~9 min |
| 5 | [Tic-Tac-Toe case study](05_case_study_tictactoe.md) | ~10 min |

**Total: about 38 minutes** of core reading, plus time to try the examples.


## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. Introduction to frontend development

- The frontend presents data and captures user intent. The backend decides and stores.
- Anything in the browser can be read and modified by the user, so never rely on it for security or persistence.
- Responsive = fast feedback (low latency). Adaptive = works on any screen size or device.
- Good frontends hide network delays with loading states and optimistic updates.

### 2. Programming paradigms

- Imperative: *how* (step-by-step DOM edits). Declarative: *what* (describe the result and let the framework do the steps).
- In imperative UI code, every new feature multiplies the DOM updates you have to keep in sync, which causes bugs.
- `UI = f(state)`: the screen is a pure function of the data. Change the state, and the UI follows.
- SQL, HTML and Vue templates are all declarative.

### 3. Understanding state

- State = the data that determines what the app shows and how it behaves *right now*.
- **System state**: permanent, shared, server-owned (the database).
- **Application state**: shared across the frontend during a session (logged-in user, cart).
- **UI state**: local and short-lived (dropdown open, current input text).
- This maps directly to Vue later: UI state lives in a component's `data`, application state in Vuex, and system state in Flask + the database.

### 4. State management

- Each HTTP request is independent, and the server remembers nothing between requests by itself.
- Statelessness makes servers simple and easy to scale: any server can answer any request.
- Client-held state (JWT, URL parameters) scales well but can be tampered with unless it is signed. Server sessions are easy to revoke but must be stored and shared between servers.
- Typical setup: the server keeps the truth in a database, the client keeps a token and some cached data.

### 5. Tic-Tac-Toe case study

- The board's look is derived entirely from state (a 9-cell array plus whose turn it is), which is `UI = f(state)` in miniature.
- Validate input before acting: is the cell empty, and is the game still running?
- Game logic (detecting a win) should be separate from rendering.
- This is exactly the pattern Vue automates: you write the state update, and Vue re-renders.
