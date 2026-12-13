# Review: MAD1 web fundamentals

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Define what makes a program an *application* rather than just code.
    - Name the frontend and backend components of a web app and what each is responsible for.
    - Describe the client–server, request–response cycle.
    - Explain why the web is the default platform for most new applications.

!!! question "Start with a problem"
    You type a URL, press Enter, and a page with your grades appears. Between those two moments, programs on at least two computers worked together. Could you name them and say what each one did?

    This page recaps the MAD1 model the whole course builds on: client, server, request and response.

---

## What is an App?

### Definition
An **application (app)** is a program that interacts with a computing system to perform useful tasks for a user.

This deceptively simple definition has three key components:
| Component | Meaning |
|---|---|
| **Program** | A set of instructions executed by a computer |
| **Interacts with a computing system** | Uses underlying OS/hardware services (files, network, memory, display) |
| **Useful tasks for a user** | Has purpose beyond just running — it serves a human need |

### What Makes an "App" vs. Just Code?
- **Not every script is an app.** A `hello_world.py` script technically runs, but doesn't meaningfully interact with a system in a user-serving way.
- An app typically involves:
  - **Input** from a user (keyboard, mouse, touch, API calls)
  - **Processing** (applying business logic, transforming data)
  - **Output** back to the user (screens, files, network responses)

### Types of Applications (Contextual Examples)
- **Desktop apps**: Microsoft Word, VS Code — interact with the OS and file system
- **Mobile apps**: WhatsApp, Google Maps — interact with GPS, camera, network
- **Web apps**: Gmail, YouTube — interact via browser over a network with remote servers

> In the context of this course, "app" primarily means a web application — a program accessed through a browser that communicates with a remote server.

---

## Core Components of an App

A web application is typically divided into two major parts:

### Backend
The **backend** is the "brains" of the application — the part that runs on a server, invisible to the end user. It handles:

#### Data Storage
- **Databases**: Structured storage of all application data
  - Relational (SQL): PostgreSQL, MySQL, SQLite — data in tables with defined schemas
  - Non-relational (NoSQL): MongoDB, Redis — flexible, document/key-value based
- **File Systems**: Storing media, uploads, and generated content
- **Caches**: Temporary fast-access storage (e.g., Redis, Memcached) for reducing database load

#### Business Logic
- The rules that govern how data is processed and transformed
- Examples:
  - "A user can only post if their account is verified"
  - "Calculate the total price including applicable taxes"
  - "Send an email notification when a new comment is posted"
- Implemented in a programming language (Python, Node.js, Java, etc.)

#### Relations Between Data Elements
- Defining how different pieces of data connect to each other
- Example:
  - A `User` has many `Posts`; a `Post` belongs to one `User`
  - A `Student` can be enrolled in many `Courses`; a `Course` has many `Students` (Many-to-Many)
- These relationships are managed through foreign keys in SQL or references in NoSQL

### Frontend
The **frontend** is what the user actually sees and interacts with — it runs in the browser. It is responsible for:

#### User-Facing Views
- Rendering information in a visually meaningful way
- Organizing and presenting data (lists, forms, charts, dashboards)
- Technologies: **HTML** (structure), **CSS** (styling), **JavaScript** (interactivity)

#### Abstraction Layer for Human-Machine Interaction
- The frontend translates complex machine data into human-readable interfaces
- Instead of raw JSON, users see a formatted table or card
- Instead of API endpoints, users click buttons
- **Hides implementation details** — the user doesn't need to know about databases or server logic

### Client-Server / Request-Response Paradigm

This is the fundamental architectural model of web applications:

```mermaid
sequenceDiagram
    actor U as User
    participant B as Browser (client)
    participant S as Web server
    participant D as Database
    U->>B: 1. Click, submit a form or type a URL
    B->>S: 2. HTTP request
    S->>S: 3. Process the request
    S->>D: 4. Query
    D-->>S: rows
    S->>S: 5–6. Apply business logic, build the response
    S-->>B: 7. HTTP response
    B-->>U: Renders the updated page
```

Key Points:
- **Client (Browser)**: Makes requests, renders responses
- **Server**: Processes requests, returns responses
- **HTTP**: The protocol (language) they use to communicate
- **Stateless by default**: Each HTTP request is independent — servers don't inherently remember previous requests (this is solved through sessions/cookies)

!!! mistake "Common mistake: trusting what the browser sends"
    Everything the frontend sends can be changed by the user: form fields, hidden inputs, a price in a JSON body, even the request itself (with DevTools or curl). The backend must check every request as if it came from a stranger, and look up things like prices itself.

---

## Why the Web Platform?

There are many possible platforms for building apps (desktop, mobile, embedded systems). The web is chosen for very compelling reasons:

### Universal Platform with Standardized Client-Server Model

- **Every modern device has a browser** — laptops, phones, tablets, smart TVs
- No platform-specific code needed:
  - No separate iOS app + Android app + Windows app
  - One codebase, universally accessible
- **Standardized protocols**: HTTP, HTTPS, HTML, CSS, JavaScript are universally supported
- **W3C & IETF** govern these standards ensuring cross-browser, cross-platform consistency

> "Build once, run anywhere" is the implicit promise of the web platform.

### Low Barrier to Entry: Rapid Prototyping

- **Minimal setup**: A simple HTML file opened in a browser is already a web "page"
- No compilation step needed for basic pages (unlike C++, Java)
- **Rapid iteration**: Edit a file, refresh the browser — see results instantly
- Rich ecosystem of tools, frameworks, and libraries reduces boilerplate
- **Free hosting options**: GitHub Pages, Netlify, Vercel — a prototype can be live in minutes
- Great for MVPs (Minimum Viable Products) and early-stage ideas

### High Degree of Flexibility: Complex, Rich Systems

- The web platform can scale from simple static pages → complex enterprise applications:
  - Static blog (HTML + CSS)
  - Dynamic web app (HTML + CSS + JS + Backend)
  - Real-time collaboration tools (Google Docs style — WebSockets + complex state management)
  - Social media platforms (user auth, media uploads, feeds, notifications)
  - E-commerce platforms (payments, inventory, logistics)
- Mature ecosystem of frameworks for every layer:
  - Frontend: React, Vue.js, Angular, Svelte
  - Backend: Flask, Django, Express, FastAPI, Spring Boot
  - Databases: PostgreSQL, MongoDB, Redis
- **APIs** allow web apps to integrate with virtually any external service (maps, payments, AI, SMS)

### Why Not Desktop or Native Mobile?

| Criterion | Web App | Desktop App | Native Mobile App |
|---|---|---|---|
| **Reach** | Any device with browser | Platform-specific | iOS or Android |
| **Installation** | None required | Download & install | App store download |
| **Updates** | Instant (server-side) | User must update | User must update |
| **Development effort** | Single codebase | Platform-specific code | Two codebases (iOS+Android) |
| **Performance** | Near-native (modern JS engines) | Native | Native |
| **Offline support** | Limited (PWAs help) | Full | Full |
| **Hardware access** | Limited | Full | Full |

> For most business applications, the web platform offers the best balance of reach, development speed, and maintainability.

---

## Summary

!!! takeaways "Remember"
    - An app = a user-facing program that stores and manipulates data to solve a task.
    - Backend: data storage and business logic. Frontend: presentation and user interaction.
    - The browser (client) sends an HTTP request, and the server returns a response. Every interaction in MAD1 followed this loop.
    - The web wins on reach (any device with a browser), low cost to start, and flexibility.

??? abstract "Recap card"
    | Part | What it covers |
    |---|---|
    | **App** | A program that works with a computer system to do useful tasks for users |
    | **Backend** (server) | Data storage (SQL, NoSQL, files, cache), business rules, data relations (foreign keys, joins) |
    | **Frontend** (browser) | The views users see (HTML, CSS, JS), hiding the machine behind a human interface |
    | **Communication** | Client and server, request and response, over HTTP |
    | **Why the web** | Runs on every device, easy to start, scales from simple pages to complex systems |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    In a Flask + Jinja2 app from MAD1, where does the HTML that the user sees get generated: on the client or the server?

    ??? success "Show answer"
        On the server. Flask runs the Jinja2 template and sends finished HTML to the browser. In MAD2 you'll move much of this work to the client with Vue.

!!! quiz "Question 2"
    Name one advantage and one disadvantage of a web app compared with a native mobile app.

    ??? success "Show answer"
        Advantage: one codebase that works everywhere with no install, and updates instantly. Disadvantage: less access to device features (sensors, background work, offline storage) and usually lower performance than native code.

!!! quiz "Question 3"
    Which component would you change to switch the database from SQLite to PostgreSQL: frontend or backend?

    ??? success "Show answer"
        The backend. The frontend talks to the backend only through requests and responses, so it shouldn't notice the change.
