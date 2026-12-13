# JSON

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Write valid JSON and spot the differences from JavaScript object literals.
    - Serialise and parse with `JSON.stringify` and `JSON.parse`.
    - Explain what is lost in a JSON round trip.
    - Fetch and use JSON from an API.

!!! question "Start with a problem"
    You save this object and load it back, and it has changed:

    ```javascript
    JSON.stringify({ name: 'Asha', joined: new Date(), greet() {} })
    // '{"name":"Asha","joined":"2026-12-13T10:00:00.000Z"}'
    ```

    The method has gone, and the date is now a string.

    JSON is the format your Flask API and Vue app use to talk, so its rules matter.

---

## What JSON is

**JSON** (JavaScript Object Notation) is a text format for structured data. It borrowed its syntax from JavaScript object literals, but every language can read and write it: Python's `json` module, Flask's `jsonify`, and so on. It's how your Vue app and Flask API exchange data, and it's used for config files such as `package.json`.

JSON is only data. It has no variables, functions or logic, and deliberately strict rules, so every parser agrees on what a document means.

### Six value types

| Type | Example | Notes |
|---|---|---|
| String | `"hello"` | Double quotes only |
| Number | `42`, `3.14`, `-7`, `1e5` | No separate integer type; no `NaN` or `Infinity` |
| Boolean | `true`, `false` | Lowercase |
| Null | `null` | Lowercase |
| Array | `[1, "two", true]` | Any JSON values, in order |
| Object | `{"key": "value"}` | Keys are double-quoted strings |

Nothing else exists in JSON: no `undefined`, functions, `Date`, `Symbol`, `BigInt`, `Map` or `Set`.

### Valid and invalid

```json
{
  "name": "Alice",
  "age": 30,
  "isStudent": false,
  "scores": [95, 87, 92],
  "address": { "city": "Delhi", "pin": "110001" },
  "nickname": null
}
```

| Invalid | Why |
|---|---|
| `{ name: "Alice" }` | Keys must be quoted |
| `{ 'name': 'Alice' }` | Single quotes aren't allowed |
| `{ "a": 1, "b": 2, }` | No trailing commas |
| `{ // comment` | JSON has no comments (JSON5 and JSONC are non-standard extensions that do) |
| `{ "v": undefined }` | `undefined` isn't a JSON value |
| `{ "x": NaN }` | Neither are `NaN` and `Infinity` |

Valid JSON is always a valid JavaScript expression, but most JavaScript object literals are not valid JSON.

## Converting: stringify and parse

The global `JSON` object has two methods, available in every browser and in Node.js:

| Method | Converts | Called |
|---|---|---|
| `JSON.stringify(value)` | A JavaScript value → a JSON string | Serialising |
| `JSON.parse(text)` | A JSON string → a JavaScript value | Parsing (deserialising) |

```javascript
const user = { name: "Alice", scores: [95, 87] };

const text = JSON.stringify(user);       // '{"name":"Alice","scores":[95,87]}'
const copy = JSON.parse(text);           // a new, independent object
copy.name = "Bob";
user.name;                               // still "Alice"

JSON.stringify(user, null, 2);           // pretty-printed with 2-space indents
```

### What a round trip loses

`JSON.stringify` doesn't throw on types JSON lacks. It quietly drops or converts them:

| JavaScript value | In JSON |
|---|---|
| A function, `undefined`, a `Symbol` | Dropped from objects (become `null` in arrays) |
| `NaN`, `Infinity` | `null` |
| A `Date` | An ISO string such as `"2026-12-13T10:00:00.000Z"`; parsing gives back a string, not a `Date` |
| A `Map` or `Set` | `{}` |
| An object that refers to itself | Throws `TypeError: Converting circular structure to JSON` |

That's the problem at the top of the page. The method can't be sent at all, which is fine: JSON carries data, not behaviour. The date has to be turned back into a `Date` yourself, using a *reviver*, a function `JSON.parse` calls for each value:

```javascript
const user = JSON.parse(text, (key, value) =>
  key === "joined" ? new Date(value) : value
);
user.joined instanceof Date;   // true
```

!!! mistake "Common mistake: parsing without `try/catch`"
    `JSON.parse` throws a `SyntaxError` on invalid input, such as an HTML error page returned instead of JSON, or a half-written `localStorage` value. One bad value can crash your whole component. Wrap untrusted input:

    ```javascript
    function safeParse(text, fallback = null) {
      try { return JSON.parse(text); }
      catch { return fallback; }
    }

    safeParse('{"name":"Alice"}');   // { name: "Alice" }
    safeParse("{name: 'Alice'}");    // null
    ```

??? info "Deep dive: replacers, and deep copies"
    The second argument of `JSON.stringify` controls what's included. An array lists the keys to keep; a function can change each value:

    ```javascript
    JSON.stringify(user, ["name"]);                      // '{"name":"Alice"}'
    JSON.stringify(user, (key, value) =>
      key === "password" ? undefined : value);           // drop a field
    ```

    A class can also define `toJSON()`, which `stringify` calls to decide its JSON form; that is how `Date` becomes an ISO string.

    `JSON.parse(JSON.stringify(obj))` is an old trick for a deep copy, but it inherits all the losses in the table above. Use `structuredClone(obj)`, built into modern browsers and Node.js 17+, which keeps `Date`, `Map`, `Set` and circular references.

## JSON between Vue and Flask

Flask turns Python dictionaries and lists into JSON with `jsonify` (or by returning a `dict`), and reads a JSON request body with `request.get_json()`:

```python
from flask import Flask, jsonify, request

app = Flask(__name__)

@app.post("/api/students")
def create_student():
    data = request.get_json()               # the parsed JSON body, as a dict
    return jsonify({"id": 7, "name": data["name"]}), 201
```

In the browser, `response.json()` parses a response body, and `JSON.stringify` builds a request body:

```javascript
async function createStudent(name) {
  const response = await fetch("/api/students", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  return response.json();                  // { id: 7, name: "Asha" }
}
```

Axios does both steps for you: pass an object as the body, and read the parsed result from `response.data`.

!!! mistake "Common mistake: leaving out the `Content-Type` header"
    Without `Content-Type: application/json`, `fetch` sends the body as plain text, and Flask's `request.get_json()` rejects the request with **415 Unsupported Media Type** (Flask 2.3 and later). Always set the header when you send JSON with `fetch`.

## Summary

!!! takeaways "Remember"
    - JSON requires double quotes around keys and strings, and doesn't allow trailing commas, comments, `undefined` or functions.
    - `JSON.stringify` drops `undefined` and functions, turns `Date` objects into strings, and fails on circular references.
    - `JSON.parse` throws on invalid input, so wrap untrusted input in `try/catch`.
    - JSON is the common language between your Flask API (`jsonify`) and your Vue frontend (`response.json()`).

??? abstract "Recap card"
    | Concept | Key rule |
    |---|---|
    | **Types** | string, number, boolean, null, array, object; nothing else |
    | **Syntax** | Double quotes on keys and strings; no trailing commas; no comments |
    | **`JSON.stringify`** | Value → string; drops functions and `undefined`; dates become strings; throws on cycles |
    | **`JSON.parse`** | String → value; throws `SyntaxError` on bad input; a reviver can rebuild dates |
    | **Copies** | Prefer `structuredClone` over `JSON.parse(JSON.stringify(...))` |
    | **Flask** | `jsonify(...)` out, `request.get_json()` in |
    | **Browser** | `response.json()` in, `JSON.stringify` + `Content-Type: application/json` out |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Which of these are valid JSON?

    1. `{"a": 1}`
    2. `{'a': 1}`
    3. `{a: 1}`
    4. `[1, 2, 3,]`
    5. `"hello"`

    ??? success "Show answer"
        Only **1** and **5**. 2 uses single quotes, 3 has an unquoted key, and 4 has a trailing comma. A bare string, number or `null` is valid JSON.

!!! quiz "Question 2"
    What does `JSON.stringify({ a: undefined, b: () => 1, c: new Date(0) })` produce?

    ??? success "Show answer"
        `'{"c":"1970-01-01T00:00:00.000Z"}'`. `undefined` and the function are dropped, and the date becomes an ISO string, which `JSON.parse` won't turn back into a `Date`.

!!! quiz "Question 3"
    Why is `JSON.parse(JSON.stringify(obj))` a risky way to deep-clone?

    ??? success "Show answer"
        It loses functions, `undefined`, `Date` objects, `Map`/`Set` and class instances, and it throws on circular references. Modern browsers offer `structuredClone(obj)` instead.

!!! quiz "Question 4"
    A `fetch` POST to your Flask route returns 415. The body is `JSON.stringify(form)`. What's missing?

    ??? success "Show answer"
        The `headers: { "Content-Type": "application/json" }` option. Without it, Flask doesn't treat the body as JSON, and `request.get_json()` responds with 415 Unsupported Media Type.
