# Introduction to frontend development

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Define the frontend's role in a web application.
    - Explain why a frontend shouldn't hold complex business logic or be the source of truth for data.
    - Describe how the frontend copes with stateless HTTP.
    - List the qualities of a good frontend: pleasing, responsive, adaptive.

!!! question "Start with a problem"
    Two apps use the same Flask API and the same data. Students love one and abandon the other.

    The difference is the frontend: what users see, how it responds, and how it feels.

---

## What is Frontend?

The **frontend** is the user-facing layer of a web application — everything the user **sees**, **touches**, and **interacts with** directly in their browser.

It is composed of two interrelated disciplines:

| Concept | Full Form | What it Covers |
|---|---|---|
| **UI** | User Interface | The visual elements — layout, colors, buttons, text, icons |
| **UX** | User Experience | The overall feel — ease of use, flow, responsiveness, satisfaction |

> Think of UI as *what* the user sees, and UX as *how* they feel using it.

A well-built frontend bridges the gap between raw backend data and a human-readable, intuitive experience.

---

## Core Architectural Requirements

The frontend operates under a set of design constraints that define its role in the broader system:

### ① No Complex Logic
- Application logic and business rules belong in the **backend**.
- The frontend should only handle **presentation and user interaction**.
- Example: Calculating a discount, validating a payment, or querying a database → these happen server-side, not in the browser.

> **Why?** Security (exposing logic in JS is dangerous), maintainability (single source of truth), and separation of concerns.

### ② No Persistent Data Storage
- Browsers are **not** designed to be databases.
- The frontend does not store permanent data — it fetches what it needs from the server.
- Temporary storage (like `localStorage`, `sessionStorage`, cookies) exists but is limited and not a substitute for a real database.

> **Why?** Any data stored on the client can be tampered with or lost. Persistent data lives on the server.

### ③ Work With the Stateless Nature of HTTP
- HTTP is **stateless** by design — every request is independent; the server has no memory of previous requests.
- The frontend must be built to **adapt to and manage** this limitation.
- Techniques like cookies, tokens (JWT), and sessions are used to simulate continuity across requests.

> This is one of the fundamental tensions in frontend development: users expect a **stateful experience** (e.g., staying logged in, maintaining a cart) on top of a **stateless protocol**.

---

## Desirable Frontend Qualities

Beyond the hard requirements, a good frontend strives for these qualities:

### ① Aesthetically Pleasing
- The interface should be visually appealing — consistent design, good typography, appropriate use of color and spacing.
- First impressions matter: users judge an application within milliseconds.
- Ugly or cluttered UIs reduce trust and engagement.

### ② Responsive (Minimal Lag and Latency)
- Actions should feel **instant** or near-instant.
- Slow UIs frustrate users — even a 100ms delay can be perceptible.
- Techniques: optimistic UI updates, lazy loading, caching, efficient rendering.

> **Responsiveness ≠ Responsive Design.** Here it means *fast and reactive to input*, not screen-size adaptation (that's adaptability below).

### ③ Adaptive (Compatible with Varying Screen Sizes and Devices)
- Users access the web from phones, tablets, laptops, desktops, and more.
- A good frontend **adapts its layout** to different screen sizes and orientations.
- Achieved via responsive CSS (media queries, flexbox, grid) and mobile-first design thinking.

---

## Summary

!!! takeaways "Remember"
    - The frontend presents data and captures user intent. The backend decides and stores.
    - Anything in the browser can be read and modified by the user, so never rely on it for security or persistence.
    - Responsive = fast feedback (low latency). Adaptive = works on any screen size or device.
    - Good frontends hide network delays with loading states and optimistic updates.

| Requirement | Core Idea |
|---|---|
| No complex logic | Frontend = presentation layer only |
| No persistent storage | Data lives on the server |
| Stateless HTTP adaptation | Manage state continuity manually |
| Aesthetically pleasing | Visual appeal builds trust |
| Responsive | Fast, reactive to user input |
| Adaptive | Works on all screen sizes/devices |

The frontend is not just "making things look pretty" — it's a carefully constrained engineering layer that must be **fast**, **secure** (by deferring logic), **flexible** (across devices), and **pleasant** (for the user).

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Why should discount calculation for a checkout happen on the server even if the frontend also shows it?

    ??? success "Show answer"
        The user controls the browser and could change the JavaScript or the request to pay any price. The server must compute and check the final amount, while the frontend only *displays* it.

!!! quiz "Question 2"
    What is the difference between a *responsive* and an *adaptive* frontend as used on this page?

    ??? success "Show answer"
        **Responsive**: reacts quickly to input, with minimal lag. **Adaptive**: adjusts its layout and behaviour to different screen sizes and devices.
