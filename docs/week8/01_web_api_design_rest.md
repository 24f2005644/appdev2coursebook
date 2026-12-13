# Web API design with REST

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Design APIs for the developers who will use them.
    - Name resources with nouns and act on them with HTTP verbs.
    - Choose between path segments and query parameters.
    - Use the right verb and status code, and explain idempotency.
    - Describe HATEOAS links and token, OAuth2 and JWT authentication.

!!! prereq "Before you start"
    [Web application development model](../week1/02_web_app_development_model.md) (REST basics from MAD1).

!!! question "Start with a problem"
    Two students build the same feature. One API has `/getAllCourses`, `/addCourseNew` and `/deleteCourse?id=4`, and returns 200 even on errors. The other has `GET /courses`, `POST /courses` and `DELETE /courses/4`, with proper status codes. Only one of them can be used without reading the source code.

    Good API design is about the developer who calls it, usually your own Vue frontend.

---

## An API is a user interface for developers

A **web API** is a set of URLs that other programs call over HTTP to read and change your data. Your Vue frontend calls it; so might a mobile app, another service, or another team's code.

```mermaid
flowchart LR
    V[Vue frontend] --> API[Your REST API]
    M[Mobile app] --> API
    T[Other services] --> API
    API --> DB[(Database and business logic)]
```

The "users" of an API are developers writing code, so good design means:

- **Predictable:** a developer can guess the URL for something new from the ones they've seen.
- **Consistent:** every endpoint follows the same rules for names, formats and errors.
- **Clear when things go wrong:** an error says, in a way code can check, what went wrong and how to fix it.

A good test: can someone tell what a request does from its method and URL alone?

---

## Resources, not functions

The older style, **remote procedure call (RPC)**, treats the API as a list of functions to call on the server:

```text
/getListOfStudents
/getStudentById?id=42
/createNewStudent
/updateStudentEmail
/createStudentAndAddToCourse
/getStudentsByDepartment
```

Every new need adds another name, different people name things differently (`getStudent`, `fetchStudent`, `retrieveStudent`), every endpoint needs its own documentation, and because they are usually all `POST`, nothing can be cached.

**REST** treats the API as a set of **resources** (nouns: students, courses, enrolments), each with a URL, and acts on them with a small, fixed set of **HTTP methods** (the verbs):

| RPC style | REST style |
|---|---|
| `GET /getListOfStudents` | `GET /students` |
| `POST /createNewStudent` | `POST /students` |
| `GET /getStudentById?id=42` | `GET /students/42` |
| `POST /updateStudentEmail` | `PATCH /students/42` |
| `POST /deleteStudent?id=42` | `DELETE /students/42` |
| `POST /createStudentAndAddToCourse` | `POST /courses/101/students` |

You no longer memorise function names: you learn the resources, and the methods work the same way on all of them.

### Start from the data

Before writing routes, list the things in your app and what can be done to each. For a course portal:

1. **The resources:** students, courses, enrolments, assignments.
2. **The basic operations on each:** create, read one, read many, update, delete.
3. **Summaries people will need:** a course's average grade (`GET /courses/101/stats`), the top students (`GET /students?sort=-gpa&limit=10`).
4. **Searches across several fields:** "students in CS101 with GPA above 3.5 who haven't submitted assignment 3". These go in the query string: `GET /students?course=CS101&min_gpa=3.5&missing_assignment=3`.

---

## Designing URLs

### Collections and items

| URL | Means |
|---|---|
| `/students` | The collection of all students |
| `/students/42` | One student |
| `/students/42/courses` | The courses student 42 is enrolled in |
| `/courses/101/students` | The students enrolled in course 101 |

Use plural nouns, lowercase, and no verbs: the HTTP method is the verb. A few action-like URLs are fine where no resource fits naturally, such as `/login`, `/logout` and `/search`.

### Path or query string?

- Use the **path** for things that identify a resource or a fixed relationship: `/courses/101/assignments/3`.
- Use the **query string** to filter, sort, search or page through a collection: `/students?department=cs&sort=gpa&page=2`.

Avoid baking a filter into a new URL, such as `/students-in-cs101`; that creates a new endpoint for every filter. Write `/courses/cs101/students` or `/students?course=cs101` instead.

### Stable IDs

Each resource needs a URL that never changes, so it can be bookmarked, cached and linked to:

| ID | Example | Trade-offs |
|---|---|---|
| Number | `/students/42` | Simple and fast, but easy to guess the next one; always check permissions |
| UUID | `/students/3f2a…` | Impossible to guess, but long |
| Slug | `/courses/mad2` | Readable, but changes if the name changes |

---

## HTTP methods

| Method | Use it to | Safe? | Idempotent? |
|---|---|---|---|
| `GET` | Read a resource or collection | Yes | Yes |
| `POST` | Create a resource in a collection | No | No |
| `PUT` | Replace a resource completely | No | Yes |
| `PATCH` | Change some fields of a resource | No | Not necessarily |
| `DELETE` | Remove a resource | No | Yes |

**Safe** means the request changes nothing on the server, so browsers, crawlers and caches can send it freely. That's why a `GET` must never delete or change data.

**Idempotent** means sending the same request twice has the same effect as sending it once. This matters because requests get retried: a phone loses signal and resends, or a proxy times out and tries again.

- `DELETE /students/42` twice: the student is gone either way.
- `PUT /students/42` with the full record twice: the record ends up the same.
- `POST /students` twice: **two** students are created. Clients must not blindly retry a `POST`.

`PUT` replaces the whole resource, so any field you leave out is lost. `PATCH` changes only the fields you send, which is usually what an edit form needs:

```http
PATCH /students/42
Content-Type: application/json

{ "email": "new@uni.edu" }
```

REST is a style, not a strict standard. Some APIs use `POST` for every change, and that's workable. What matters most is being consistent across your API.

---

## Status codes

Every response carries a status code that tells the client, in a way its code can check, what happened. Returning `200` with `{"error": "..."}` forces every client to read the body to find out a request failed.

| Code | Meaning | Typical use |
|---|---|---|
| **200** OK | It worked | A successful `GET` or `PATCH` |
| **201** Created | A new resource was made | A successful `POST`; include the new resource, and its URL in a `Location` header |
| **204** No Content | It worked, nothing to return | A successful `DELETE` |
| **400** Bad Request | The request is malformed or invalid | A missing field, the wrong type |
| **401** Unauthorized | Not logged in, or the token is invalid | A missing or expired token |
| **403** Forbidden | Logged in, but not allowed | A student calling an admin endpoint |
| **404** Not Found | No such resource | `GET /students/999` |
| **409** Conflict | Clashes with the current state | Registering an email that's already used |
| **422** Unprocessable Content | Well-formed, but fails validation | Used by some APIs instead of 400 for validation errors |
| **500** Internal Server Error | A bug on the server | An unhandled exception |

Codes starting with 4 mean the **client** should change something; codes starting with 5 mean the **server** has a problem.

### Worked example: a small Flask API

``` { .python title="courses_api.py" }
from flask import Flask, jsonify, request

app = Flask(__name__)
courses = {1: {"id": 1, "title": "MAD2"}}

@app.get("/courses/<int:cid>")
def get_course(cid):
    course = courses.get(cid)
    if course is None:
        return jsonify(error="Course not found"), 404
    return jsonify(course)                                  # 200 OK

@app.post("/courses")
def create_course():
    data = request.get_json(silent=True) or {}
    if not data.get("title"):
        return jsonify(error="title is required"), 400
    cid = max(courses) + 1
    courses[cid] = {"id": cid, "title": data["title"]}
    return jsonify(courses[cid]), 201, {"Location": f"/courses/{cid}"}

@app.delete("/courses/<int:cid>")
def delete_course(cid):
    courses.pop(cid, None)          # deleting twice is fine: idempotent
    return "", 204

c = app.test_client()
for method, url, body in [("GET", "/courses/1", None), ("GET", "/courses/9", None),
                          ("POST", "/courses", {}), ("POST", "/courses", {"title": "MAD1"}),
                          ("DELETE", "/courses/2", None), ("DELETE", "/courses/2", None)]:
    r = c.open(url, method=method, json=body)
    print(f"{method:6} {url:11} -> {r.status_code} {r.get_data(as_text=True).strip()}")
```

The loop at the end uses Flask's **test client** to send requests without starting a server, so you can run `python courses_api.py` and see:

**Output:**

```text
GET    /courses/1  -> 200 {"id":1,"title":"MAD2"}
GET    /courses/9  -> 404 {"error":"Course not found"}
POST   /courses    -> 400 {"error":"title is required"}
POST   /courses    -> 201 {"id":2,"title":"MAD1"}
DELETE /courses/2  -> 204
DELETE /courses/2  -> 204
```

!!! tip "What to notice"
    - Every error has the right code **and** a JSON body explaining it, so the Vue side can check `response.status` and show `error` to the user.
    - The `POST` returns 201 with the new course and its URL.
    - The second `DELETE` also returns 204: deleting is idempotent, so a retried request does no harm.

---

## Response format: JSON

Almost all web APIs today send **JSON** (`Content-Type: application/json`). It is compact, easy to read, and every language can parse it; in JavaScript it is built in.

JSON only has strings, numbers, booleans, `null`, arrays and objects, so a few things need a convention:

- **Dates:** ISO 8601 strings, such as `"2026-01-15T09:00:00Z"`.
- **Whole numbers and decimals:** both are just "number". Send money as whole paise or as a string, to avoid rounding errors.
- **Binary data** (files): upload it separately, or encode it as Base64 text.

Older and enterprise APIs often use **XML**, which is more verbose but supports schemas and document structure. [Markup and text representations](03_markup_text_representations.md) compares the formats in more detail.

---

## Links in responses (HATEOAS)

A plain response gives you data, but not where to go next:

```json
{ "id": 42, "name": "Asha", "department_id": 5 }
```

To fetch the department, a developer has to know from the documentation that the URL is `/departments/5`. **HATEOAS** (hypermedia as the engine of application state) is the REST principle that responses should include **links** to related resources and actions, so a client can find its way around the API as a person browses the web:

```json
{
  "id": 42,
  "name": "Asha",
  "_links": {
    "self":       { "href": "/students/42" },
    "department": { "href": "/departments/5" },
    "courses":    { "href": "/students/42/courses" }
  }
}
```

The GitHub API does a simple version of this: a repository response includes URLs such as `forks_url` and `issues_url`. In practice most APIs include links where they help and skip them on simple resources. A root endpoint (`GET /`) that lists the top-level collections is a cheap, useful start.

---

## Authentication

Use an established scheme rather than inventing one: home-made authentication is one of the most common sources of serious security bugs.

### Tokens

```mermaid
sequenceDiagram
    participant V as Vue app
    participant F as Flask API
    V->>F: POST /login {email, password}
    F-->>V: 200 {token: "eyJhbGc..."}
    V->>F: GET /students<br/>Authorization: Bearer eyJhbGc...
    F-->>V: 200 [students]
```

The client logs in once, receives a **token**, and sends it in the `Authorization` header of every request. The server checks the token each time, so it doesn't have to keep a session for each user.

### JWT

A **JSON Web Token (JWT)** is a token that carries its own data, as `header.payload.signature`. The payload might be:

```json
{ "sub": "42", "role": "student", "exp": 1767225600 }
```

The server **signs** the token with a secret key, so it can check that nobody has changed the payload, and read the user's ID and role without a database lookup. `exp` sets when the token expires.

!!! mistake "Common mistake: putting secrets in a JWT"
    A JWT is signed, not encrypted. Anyone holding it can decode the payload (try pasting one into jwt.io). Never put passwords or private data in it.

### OAuth 2.0

**OAuth 2.0** lets a user give your app access to their data on another service **without giving you their password**. It's what happens behind "Sign in with Google":

```mermaid
sequenceDiagram
    actor U as User
    participant A as Your app
    participant G as Google auth server
    participant R as Google API
    U->>A: "Sign in with Google"
    A->>G: redirect the user to log in
    G-->>A: authorization code
    A->>G: exchange the code for an access token
    G-->>A: access token
    A->>R: request with the access token
    R-->>A: the user's data
```

The user types their password only on Google's site. Your app receives a token limited to what the user agreed to share. [Authentication](06_authentication.md) shows how to put login into your Flask and Vue project.

---

## Rules or judgement?

REST principles are guidelines. Use them where they make the API clearer, and bend them where they don't:

| Strict rule | Sensible exception |
|---|---|
| No verbs in URLs | `/login`, `/logout`, `/search` are clearer than forcing them into nouns |
| Use `GET` for every read | A search with a very large set of filters can be a `POST` (GraphQL sends every query this way) |
| Links in every response | Add them where they help a client navigate |

The aim is an API that is **consistent, predictable and pleasant to use**.

---

## Summary

!!! takeaways "Remember"
    - Nouns in URLs, verbs in methods: `GET /courses/5`, not `/getCourse?id=5`.
    - Paths identify a resource (`/courses/5/students`). Query strings filter, sort or page (`?level=beginner&page=2`).
    - `GET` reads (safe). `POST` creates. `PUT` replaces. `PATCH` updates part. `DELETE` removes. `GET`, `PUT` and `DELETE` are idempotent.
    - Status codes matter: 200 OK, 201 Created, 204 No Content, 400 Bad Request, 401 Unauthenticated, 403 Forbidden, 404 Not Found, 409 Conflict, 500 Server Error.
    - Use standard auth (tokens/JWT, OAuth2) instead of inventing your own.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Redesign these as REST endpoints: `/getAllCourses`, `/createCourse`, `/deleteCourse?id=5`, `/getStudentsOfCourse?id=5`.

    ??? success "Show answer"
        `GET /courses`, `POST /courses`, `DELETE /courses/5`, `GET /courses/5/students`.

!!! quiz "Question 2"
    Why should a successful `POST /courses` return 201 rather than 200?

    ??? success "Show answer"
        201 Created tells the client that a new resource was made. Usually the response also includes it, or its URL in a `Location` header.

!!! quiz "Question 3"
    Is `PATCH /courses/5 { "enrolled": "+1" }` idempotent? Why does it matter?

    ??? success "Show answer"
        No. Each retry adds another 1. It matters because clients and proxies may retry a request after a timeout. Idempotent operations (`PUT` with a full value, `DELETE`) are safe to retry.

!!! quiz "Question 4"
    A logged-in student calls `DELETE /courses/5`, which only admins may do. Which status code should the API return: 401 or 403?

    ??? success "Show answer"
        **403 Forbidden**. The API knows who the student is (so not 401), but they aren't allowed to do this.
