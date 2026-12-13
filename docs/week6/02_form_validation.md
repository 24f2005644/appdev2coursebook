# Form validation

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain why validation is needed on both client and server.
    - Bind form fields with `v-model` and its modifiers.
    - Show errors with `computed` properties and `v-if`.
    - Handle submission with `@submit.prevent` and `novalidate`.

!!! question "Start with a problem"
    A student types `asha@` as their email and a 3-character password, presses Register, waits for the server, gets an error, and finds the form has been cleared.

    Validation in the browser gives instant, helpful feedback. Validation on the server keeps the data safe. You need both.

---

## What validation checks

Validation checks that submitted data meets your rules before you use or store it. It keeps bad data out of the database, helps users fix mistakes, and blocks malformed or malicious input.

| Kind of rule | Example |
|---|---|
| Required | The email can't be empty |
| Type | A number, an email, a date |
| Length or range | At least 8 characters; age between 16 and 100 |
| Pattern | A 10-digit Indian mobile number: `/^[6-9]\d{9}$/` |
| Across fields | The password and "confirm password" match |
| Business rule | Must be an `@iitm.ac.in` address; the email isn't already registered |

## Validate in both places

| | In the browser | On the server |
|---|---|---|
| **Speed** | Instant, as the user types | A round trip per submit |
| **Can be skipped** | **Yes**: by turning off JavaScript, editing it in DevTools, or sending the request with curl | No |
| **Purpose** | A better experience | Real protection |
| **Can check** | Format, length, matching fields | All of that, plus anything needing the database ("email already taken") |

Browser validation is a convenience for honest users. The server must check everything again, because it can't know whether the request came from your form at all.

## Binding a form in Vue

`v-model` keeps an input and a data property in sync both ways. It's shorthand for binding the value and listening for input:

```html
<input v-model="email">
<!-- is the same as -->
<input :value="email" @input="email = $event.target.value">
```

Modifiers clean the value as it's bound:

| Modifier | Does | Example |
|---|---|---|
| `.trim` | Strips spaces from both ends | `v-model.trim="email"` |
| `.number` | Converts to a number | `v-model.number="age"` |
| `.lazy` | Updates on `change` (when the field loses focus), not on every keystroke | `v-model.lazy="bio"` |

A form's default action is a real submission that reloads the page and wipes your Vue state. `@submit.prevent` stops that and calls your method instead. (`.prevent` calls `event.preventDefault()`; there are also `.stop`, `.once` and `.self`.)

Browsers also show their own validation popups for `type="email"`, `required` and so on. Add `novalidate` to the form to turn them off, so only your messages appear and look consistent.

## Errors as computed properties

Write each field's error as a `computed` property that returns a message, or `null` when the field is fine. Vue recalculates it whenever the field changes, so errors appear and disappear as the user types:

```javascript
computed: {
  emailError() {
    if (!this.email) return "Email is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) return "Enter a valid email address.";
    return null;
  },
  passwordError() {
    if (!this.password) return "Password is required.";
    if (this.password.length < 8) return "Password must be at least 8 characters.";
    return null;
  },
  confirmError() {
    return this.confirm && this.confirm !== this.password ? "Passwords don't match." : null;
  },
  isFormValid() {
    return !this.emailError && !this.passwordError && !this.confirmError;
  },
}
```

Show each message with `v-if`. It removes the element entirely when there's no error; `v-show` would keep it in the page, hidden with CSS, which suits things toggled very often.

Don't show "Email is required" before the user has even started. Track which fields have been *touched* (focused and left) and show a field's error only after that, or after a submit attempt.

**Try it: a registration form.** Leave a field, or press Register, to see its error:

``` { .html .runnable title="register-form.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <style>
    body { font-family: sans-serif; padding: 1rem; }
    label { display: block; margin-top: .5rem; }
    .error { color: #c62828; font-size: .85rem; margin: 2px 0; }
    .ok { color: #2e7d32; }
  </style>
</head>
<body>
  <div id="app">
    <form @submit.prevent="handleSubmit" novalidate>
      <label>Email</label>
      <input v-model.trim="email" @blur="touched.email = true" type="text" placeholder="you@example.com">
      <p v-if="(touched.email || submitted) && emailError" class="error">{{ emailError }}</p>

      <label>Password</label>
      <input v-model="password" @blur="touched.password = true" type="password">
      <p v-if="(touched.password || submitted) && passwordError" class="error">{{ passwordError }}</p>

      <p><button type="submit">Register</button></p>
      <p v-if="done" class="ok">Valid! In a real app you'd now POST this to your Flask API.</p>
    </form>
  </div>
  <script>
    new Vue({
      el: '#app',
      data: { email: '', password: '', submitted: false, done: false,
              touched: { email: false, password: false } },
      computed: {
        emailError() {
          if (!this.email) return 'Email is required.';
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) return 'Invalid email format.';
          return null;
        },
        passwordError() {
          if (!this.password) return 'Password is required.';
          if (this.password.length < 8) return 'Password must be at least 8 characters.';
          return null;
        },
        isFormValid() { return !this.emailError && !this.passwordError; }
      },
      methods: {
        handleSubmit() {
          this.submitted = true;
          this.done = this.isFormValid;
        }
      }
    });
  </script>
</body>
</html>
```

## The server's side

The Flask route checks the same rules again, plus anything only the server can know, and returns errors per field with status `400`:

```python
import re
from flask import Flask, jsonify, request

app = Flask(__name__)
EMAIL = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")

@app.post("/api/register")
def register():
    data = request.get_json(silent=True) or {}     # bad JSON → empty dict, not a crash
    email = str(data.get("email", "")).strip()
    password = str(data.get("password", ""))

    errors = {}
    if not EMAIL.match(email):
        errors["email"] = "Enter a valid email address."
    if len(password) < 8:
        errors["password"] = "Password must be at least 8 characters."
    if not errors and User.query.filter_by(email=email).first():
        errors["email"] = "An account with this email already exists."
    if errors:
        return jsonify(errors=errors), 400

    # hash the password, save the user...
    return jsonify(message="Registered"), 201
```

The Vue form shows those errors next to the same fields, and keeps what the user typed:

```javascript
methods: {
  async handleSubmit() {
    this.submitted = true;
    this.serverErrors = {};
    if (!this.isFormValid) return;                    // don't send what we know is wrong

    try {
      await axios.post("/api/register", { email: this.email, password: this.password });
      this.$router.push("/welcome");
    } catch (err) {
      if (err.response && err.response.status === 400) {
        this.serverErrors = err.response.data.errors; // e.g. { email: "already exists" }
      } else {
        this.serverErrors = { form: "Something went wrong. Please try again." };
      }
    }
  },
},
```

```html
<p v-if="emailError || serverErrors.email" class="error">
  {{ emailError || serverErrors.email }}
</p>
```

That fixes every part of the opening problem: the format and length errors show instantly, before any request; the server still protects the data; and nothing clears the inputs.

!!! mistake "Common mistake: validating only in the browser"
    Client-side validation is for **user experience**. Anyone can skip it by sending the request with `curl` or Postman, so your Flask route must check every field again before saving it.

!!! mistake "Common mistake: clearing the form when the server says no"
    Resetting `email` and `password` after a failed request makes users retype everything to fix one mistake. Clear the form only after success. On failure, keep the values and point to the field that needs changing.

??? info "Deep dive: validation libraries"
    Hand-written computed properties are fine for a few fields. Larger forms often use a library. For Vue 2 the common ones are **Vuelidate** (rules declared next to your data) and **VeeValidate** (rules attached to the inputs). On the Flask side, **marshmallow** and **pydantic** describe the expected fields and types once and produce per-field error messages. The ideas are the same as on this page: rules per field, messages per field, and the server as the final judge.

## Summary

!!! takeaways "Remember"
    - Client-side validation = fast feedback. Server-side validation = actual protection. You need both.
    - `v-model.trim`, `.number` and `.lazy` clean input as it's bound.
    - Derive errors in `computed`, so they update automatically as the user types.
    - Show an error only after the field is touched or the form is submitted, so users aren't scolded before they start.
    - `novalidate` turns off the browser's own popups so your Vue messages are the only ones shown.

??? abstract "Recap card"
    | Topic | Key point |
    |---|---|
    | **Why** | Clean data, a better experience, security |
    | **Client vs server** | Client for speed; server for safety; always both |
    | **`v-model`** | Two-way binding; `.trim`, `.number`, `.lazy` |
    | **Errors** | Computed properties returning a message or `null`; shown with `v-if` after a field is touched |
    | **Submitting** | `@submit.prevent`; `novalidate` to replace the browser's popups |
    | **Server errors** | `400` with `{ errors: { field: message } }`, shown beside the same fields |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    An age input bound with `v-model="age"` gives `"20"`, not `20`. Fix it without writing a conversion function.

    ??? success "Show answer"
        Use the modifier: `v-model.number="age"`.

!!! quiz "Question 2"
    Why is `@submit.prevent` needed on a Vue form?

    ??? success "Show answer"
        Without it, the browser does a real form submission and reloads the page, wiping your Vue state before your handler's `fetch` can finish.

!!! quiz "Question 3"
    Your Vue form validates email format. Does the Flask endpoint still need to validate it? Why?

    ??? success "Show answer"
        Yes. The browser checks can be skipped completely by sending the request directly (curl, Postman, a modified script). The server is the last line of defence.

!!! quiz "Question 4"
    Which check can *only* be done on the server: "the email has an @", "the password is 8+ characters", or "the email isn't already registered"? How should the form show it?

    ??? success "Show answer"
        "Not already registered" needs the database. The server returns `400` with `{"errors": {"email": "An account with this email already exists."}}`, and the form shows that message under the email field, keeping what the user typed.
