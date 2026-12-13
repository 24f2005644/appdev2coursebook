# Understanding state

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Define *state* and its key properties.
    - Classify state into system, application and UI (ephemeral) levels.
    - Decide where a given piece of state should live.

!!! question "Start with a problem"
    A user ticks "remember me", opens a modal, types half a message, then refreshes the page. Which of these should survive the refresh, and which shouldn't?

    Answering that means knowing what state is, and at which level each piece lives.

---

## What state is

**State** is the data a system is holding in memory at a given moment: everything that affects what the user sees or what happens next. If you froze the app and wrote down every variable, flag and list, that snapshot would be its state.

Two properties matter:

- **Reproducible.** The same state plus the same input should always give the same result. This is `UI = f(state)` from [Programming paradigms](02_programming_paradigms.md): recreate the state and you recreate the screen, which is what makes bugs reproducible and tests reliable.
- **Necessary, but costly.** Without state an app is a static page: no login, no cart, no form that remembers what you typed. But every extra piece of state multiplies the combinations the UI must handle, and badly managed state shows up as stale or inconsistent screens.

So the job is to keep as little state as you need, at the right level.

## Three levels of state

```mermaid
flowchart TB
    subgraph sys ["System state: the whole database, shared by everyone"]
        subgraph app ["Application state: one user's session, such as who is logged in or the cart"]
            ui["UI state: one component, short-lived, such as an open menu"]
        end
    end
```

| | System state | Application state | UI state |
|---|---|---|---|
| **Is** | All the data in the system, for every user | The part that matters to one user's session | How one component looks right now |
| **Lives in** | The backend database | The frontend's memory (and sometimes `localStorage` or a server session) | One component's memory |
| **Owned by** | The server | The app, with the server as the source of truth | The component |
| **Lasts** | Permanently | For the session, sometimes longer | Seconds; reset on navigation or reload, which is fine |
| **Examples** | All courses, students and grades; all user accounts | The logged-in user and role; their cart; dark mode; their enrolled courses | A modal or dropdown open; the active tab; a loading spinner; text in a search box |
| **In this course** | Flask + SQLAlchemy | Vuex (Week 7) | A component's `data` |

The frontend never owns system state. It fetches the slices it needs, and changes it only by asking the backend.

### An example: course registration

| Level | In a course registration app |
|---|---|
| System | Every course offered, every student, every grade |
| Application | This student's profile, enrolled courses and history |
| UI | Whether the "Register" confirmation is open, the selected semester tab, whether the list is loading |

### Back to the refresh

| Piece | Level | Survives a refresh? |
|---|---|---|
| "Remember me" | Application state, saved deliberately (as a long-lived login cookie) | Yes, that's the point of it |
| The open modal | UI state | No, and it shouldn't |
| The half-typed message | UI state | Not by default; if losing it would hurt, save a draft to `localStorage` (Week 6) |

Deciding what must survive, and saving only that, is the design decision.

!!! mistake "Common mistake: copying system state and letting it go stale"
    Fetching the course list once at login and keeping it in Vuex all day means students see seat counts from hours ago. Application state is a *copy* of part of the system state. Refetch it when it matters, such as when the page opens or before enrolling, and let the server's answer win.

## Summary

!!! takeaways "Remember"
    - State = the data that determines what the app shows and how it behaves *right now*.
    - **System state**: permanent, shared, server-owned (the database).
    - **Application state**: shared across the frontend during a session (logged-in user, cart).
    - **UI state**: local and short-lived (dropdown open, current input text).
    - This maps directly to Vue later: UI state lives in a component's `data`, application state in Vuex, and system state in Flask + the database.

??? abstract "Recap card"
    | Level | Scope | Lifetime | Stored in | Example |
    |---|---|---|---|---|
    | **System** | Everyone | Permanent | Backend database | All courses |
    | **Application** | One user's session | The session | Frontend memory, Vuex | The cart, the logged-in user |
    | **UI** | One component | Moments | Component `data` | A modal open, a spinner |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Classify each item: (a) whether a modal is open, (b) the list of courses in the database, (c) the logged-in user's name shown in the navbar.

    ??? success "Show answer"
        (a) UI state, (b) system state, (c) application state.

!!! quiz "Question 2"
    Why shouldn't UI state such as "dropdown open" be stored on the server?

    ??? success "Show answer"
        It's temporary and only matters to one view. Sending it to the server adds latency and load for no benefit, and it should reset when the page reloads anyway.

!!! quiz "Question 3"
    A student enrols in a course and the dashboard still says "Not enrolled" until they log out and in again. Which level of state is out of date, and what's the fix?

    ??? success "Show answer"
        The application state: the frontend's copy of the student's enrolments. The database (system state) was updated, but the copy wasn't. After a successful enrol request, update the copy from the server's response or refetch it.
