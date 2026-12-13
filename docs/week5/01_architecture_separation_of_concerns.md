# Architecture and separation of concerns

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain separation of concerns between frontend and backend.
    - State the rules a UI-agnostic backend follows (neutral JSON output, clear input mechanisms).
    - Compare server-side rendering (SSR) with client-side rendering (CSR).

!!! question "Start with a problem"
    Your Flask app returns finished HTML pages. Now the college wants a mobile app with the same data. Every route is tied to a Jinja template, so nothing can be reused.

    Separating the frontend from the backend, with an API between them, solves this.

---

## Separation of concerns

**Separation of concerns** means dividing a system into parts that each have one clear job and don't do each other's. In a web app the line falls between two tiers:

| Tier | Owns |
|---|---|
| **Backend** | The data and the rules: models, validation, database queries, authentication |
| **Frontend** | The interface: layout, presentation, user interaction, moving between views |

They meet only at an **API**: HTTP requests in, JSON out.

```mermaid
flowchart LR
    F["Frontend<br>Vue, React or a mobile app<br>owns the UI, layout and views"] -->|"HTTP requests to the API"| B["Backend<br>Flask, Node or Django<br>owns the data, logic and database"]
    B -->|"JSON data"| F
```

When the two are mixed, as in a Flask app that renders Jinja pages, every change to the look or the logic touches the same code. Separating them gives you:

- **Many clients, one backend.** The web app, a mobile app and other services all use the same API. That solves the opening problem.
- **Independent teams.** Frontend and backend developers work in parallel against an agreed API.
- **Independent releases.** Ship a UI fix without restarting the server, and the reverse.
- **Freedom to change technology.** Rewrite the backend in another language, and the frontend never notices as long as the API stays the same.

## Rules for a UI-agnostic backend

### 1. Return data, never HTML

The backend shouldn't know what the UI looks like: no templates, no CSS class names, no decisions about whether an error appears as a popup or a banner.

=== "Coupled: returns a page"

    ```python
    @app.get("/courses/<int:course_id>")
    def course_page(course_id):
        course = db.get_or_404(Course, course_id)
        return render_template("course.html", course=course)   # only a browser can use this
    ```

=== "Separated: returns data"

    ```python
    @app.get("/api/courses/<int:course_id>")
    def get_course(course_id):
        course = db.get_or_404(Course, course_id)
        return jsonify(course.to_dict())                        # any client can use this
    ```

### 2. Use a neutral format: JSON

JSON is plain text that every language can read and write, and browsers parse it natively ([Week 2: JSON](../week2/04_json.md)). The response contains just the data:

```json
{ "id": 2, "title": "Modern Application Development II", "level": "diploma" }
```

### 3. Take input in standard places

| Input | Where | Use it for | Example | In Flask |
|---|---|---|---|---|
| **Path parameter** | The URL path | Which resource | `GET /api/courses/2` | `<int:course_id>` in the route |
| **Query string** | After `?` | Filtering, sorting, paging | `GET /api/courses?level=diploma` | `request.args.get("level")` |
| **JSON body** | Body of POST, PUT, PATCH | Creating or updating | `{"title": "MAD2"}` | `request.get_json()` |
| **Form data** | Body, `multipart/form-data` | File uploads | An image upload | `request.files["photo"]` |
| **Header** | HTTP headers | Authentication, content type | `Authorization: Bearer …` | `request.headers.get("Authorization")` |

Here they are together in one small API:

```python
from flask import Flask, jsonify, request
from flask_sqlalchemy import SQLAlchemy

app = Flask(__name__)
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///courses.db"
db = SQLAlchemy(app)

class Course(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String, nullable=False)
    level = db.Column(db.String, nullable=False)

    def to_dict(self):
        return {"id": self.id, "title": self.title, "level": self.level}

@app.get("/api/courses")
def list_courses():
    level = request.args.get("level")                  # query string
    query = db.select(Course)
    if level:
        query = query.filter_by(level=level)
    return jsonify([c.to_dict() for c in db.session.scalars(query)])

@app.get("/api/courses/<int:course_id>")               # path parameter
def get_course(course_id):
    return jsonify(db.get_or_404(Course, course_id).to_dict())

@app.post("/api/courses")
def create_course():
    if request.headers.get("Authorization") != "Bearer demo-token":   # header (real auth: Week 8)
        return jsonify(error="Not logged in"), 401
    data = request.get_json()                          # JSON body
    course = Course(title=data["title"], level=data["level"])
    db.session.add(course)
    db.session.commit()
    return jsonify(course.to_dict()), 201
```

!!! mistake "Common mistake: passing model objects straight to `jsonify`"
    `jsonify(Course.query.all())` fails with `TypeError: Object of type Course is not JSON serializable`. JSON knows nothing about SQLAlchemy objects. Convert each one to a dictionary first, as `to_dict()` does above. That also lets you choose which fields to expose, so a password hash never leaves the server by accident.

## Two ways to render: SSR and CSR

=== "Server-side rendering (SSR)"

    ```mermaid
    sequenceDiagram
        participant B as Browser
        participant S as Flask server
        B->>S: GET /products/42
        Note over S: queries the database, fills a Jinja template
        S-->>B: the complete HTML page
    ```

    The server builds each page and sends finished HTML. Every action that needs new data is a new request and a full page reload. This is how your MAD1 app worked.

=== "Client-side rendering (CSR)"

    ```mermaid
    sequenceDiagram
        participant B as Browser (Vue)
        participant S as Flask API
        B->>S: GET / (first visit)
        S-->>B: HTML shell + the Vue bundle
        B->>S: fetch('/api/products/42')
        Note over S: queries the database
        S-->>B: {"id": 42, "name": "…"}
        Note over B: Vue updates the page, with no reload
    ```

    The browser downloads the Vue app once. After that it fetches JSON and updates only the parts of the page that change. This is where MAD2 is heading.

| | SSR | CSR |
|---|---|---|
| **Rendering happens** | On the server | In the browser |
| **First load** | Fast: HTML arrives ready to show | Slower: JavaScript must download and run first |
| **Later interactions** | Slow: a full page each time | Fast: small JSON requests, partial updates |
| **Data per interaction** | A whole page of HTML | Just the JSON |
| **Server work** | Renders HTML for every request | Only produces JSON |
| **Search engines** | See complete HTML | Need extra work (prerendering or SSR) |
| **Offline** | No | Possible with a service worker |
| **Reusable by other clients** | Hard: data is inside HTML | Natural: it's an API |

Many real sites combine them: frameworks such as Nuxt (for Vue) render the first page on the server for speed and search engines, then let the browser take over.

## Summary

!!! takeaways "Remember"
    - Backend = data and rules, exposed through an API. Frontend = presentation. They meet only at the API contract.
    - A UI-agnostic backend returns JSON, not HTML, so web, mobile and other services can all use it.
    - **SSR**: the server sends finished HTML. Fast first paint and good for SEO, but every interaction is a round trip.
    - **CSR**: the server sends JavaScript, and the browser fetches JSON and renders. Rich interaction, but a slower first load and harder SEO.
    - MAD1 was mostly SSR (Jinja2). MAD2 moves toward CSR (Vue + a Flask API).

??? abstract "Recap card"
    | Idea | Key points |
    |---|---|
    | **Separation of concerns** | The backend owns data, logic, the database and auth; the frontend owns the UI; a REST API connects them |
    | **UI-agnostic backend** | Return JSON, not HTML, so any client can use it |
    | **Ways to send input** | Path parameters, query strings, a JSON body, form data, headers |
    | **Server-side rendering** | The server builds the full HTML; every navigation reloads the page |
    | **Client-side rendering** | The browser loads a JS app once, fetches JSON and updates the DOM |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A Flask route returns `render_template('students.html', students=s)`. To serve a Vue frontend *and* a mobile app, what should it return instead?

    ??? success "Show answer"
        JSON, for example `return jsonify([s.to_dict() for s in students])`. Then any client can render the data its own way.

!!! quiz "Question 2"
    Give one reason a public blog might prefer SSR over CSR.

    ??? success "Show answer"
        Search engines and link previews get complete HTML immediately, and the first paint is faster on slow devices, with no wait for the JavaScript to download and run.

!!! quiz "Question 3"
    For each request, say where the input goes: (a) show page 3 of courses, sorted by title; (b) delete course 7; (c) create a course with a title and level; (d) prove who the user is.

    ??? success "Show answer"
        (a) Query string: `GET /api/courses?page=3&sort=title`. (b) Path parameter: `DELETE /api/courses/7`. (c) JSON body of `POST /api/courses`. (d) A header: `Authorization: Bearer <token>`.
