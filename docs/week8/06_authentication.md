# Authentication for Vue and Flask

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Compare session cookies with token (JWT) authentication for a Vue + Flask app.
    - Implement login with Flask-JWT-Extended and send the token from Axios.
    - Protect pages with Vue Router guards and data with `@jwt_required()`.
    - Explain why the server, not the frontend, enforces access.

!!! prereq "Before you start"
    [Vue and Flask integration](05_vue_flask_integration.md) and [Vue Router](../week7/03_vue_router.md).

!!! question "Start with a problem"
    The Vue app runs on `localhost:8080` and the API on `localhost:5000`. After the user logs in, how does the *next* request prove who they are?

    This page compares session cookies with tokens, and builds JWT login for a Vue + Flask app.

---

## Authentication & Session Handling

Authentication in a decoupled Vue + Flask app requires careful design because the browser and server are on different origins in development, and even in production when using separate services.

### Token-Based Auth (JWT) vs. Session Cookies

=== "Option 1: JWT in localStorage (Vue side)"

    ```
    Login Flow:
      Vue sends POST /api/auth/login { email, password }
      Flask verifies → returns { token: "eyJhbGci..." }
      Vue stores token in localStorage

    Subsequent Requests:
      Vue reads token from localStorage
      Vue adds Authorization: Bearer <token> header to every request
      Flask verifies token signature → allows/denies
    ```

    ```javascript
    // src/api/auth.js
    export async function login(email, password) {
      const { data } = await apiClient.post('/auth/login', { email, password })
      localStorage.setItem('token', data.token)
      return data
    }

    export function logout() {
      localStorage.removeItem('token')
    }

    export function getToken() {
      return localStorage.getItem('token')
    }
    ```

=== "Option 2: HttpOnly session cookie (Flask side)"

    ```
    Login Flow:
      Vue sends POST /api/auth/login { email, password }
      Flask verifies → sets HttpOnly session cookie in response headers
      Browser stores cookie automatically

    Subsequent Requests:
      Browser automatically sends cookie with every request to the same domain
      Flask reads session cookie → validates session
    ```

    ```python
    # Flask session cookie approach
    from flask import session

    @app.route('/api/auth/login', methods=['POST'])
    def login():
        data = request.get_json()
        user = User.query.filter_by(email=data['email']).first()
        if user and user.check_password(data['password']):
            session['user_id'] = user.id      # Flask session (server-side or signed cookie)
            return jsonify({"success": True, "user": user.to_dict()})
        return jsonify({"error": "Invalid credentials"}), 401
    ```

**JWT vs. Cookies Comparison:**

| Aspect | JWT in localStorage | HttpOnly Session Cookie |
|---|---|---|
| **XSS Vulnerability** | JS can read localStorage → token theft if XSS | HttpOnly = JS cannot read cookie |
| **CSRF Vulnerability** | Not sent automatically → no CSRF risk | Auto-sent → needs CSRF token protection |
| **Cross-origin (CORS)** | Works easily with Authorization header | Requires `credentials: 'include'` + CORS config |
| **Stateless** | Flask doesn't need to store anything | Flask needs session storage (DB or Redis) |
| **Token expiry / revocation** | Hard to revoke early (need a blocklist) | Easy (delete server-side session) |
| **Mobile app support** | Easy | Cookie handling varies |

> **Recommendation**: For a Vue + Flask SPA, **JWT with short expiry + refresh tokens** is the most common and practical approach. Use HttpOnly cookies to store the refresh token for extra security.

---

### Adding Auth Headers via Axios Interceptors

The cleanest pattern: configure Axios to **automatically attach the Authorization header** to every request — no need to add it manually in every component.

```javascript
// src/api/client.js
import axios from 'axios'
import { getToken, refreshToken, logout } from './auth'
import router from '@/router'

const apiClient = axios.create({
  baseURL: '/api',
  timeout: 10000,
})

// ─── Request Interceptor: Attach token to every outgoing request ─────────
apiClient.interceptors.request.use(
  (config) => {
    const token = getToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// ─── Response Interceptor: Handle expired tokens globally ────────────────
apiClient.interceptors.response.use(
  (response) => response,   // Pass through successful responses
  async (error) => {
    const originalRequest = error.config

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true   // Prevent infinite retry loop
      try {
        await refreshToken()          // Try to get a new access token
        return apiClient(originalRequest)  // Retry the original request
      } catch (refreshError) {
        logout()
        router.push('/login')         // Redirect to login if refresh fails
        return Promise.reject(refreshError)
      }
    }
    return Promise.reject(error)
  }
)

export default apiClient
```

With this in place, every component just calls `apiClient.get(...)` — auth is handled transparently.

---

### Securing Flask Endpoints

**Flask-JWT-Extended** is the standard library for JWT auth in Flask:

```bash
pip install flask-jwt-extended
```

```python
from flask import Flask, jsonify, request
from flask_jwt_extended import (
    JWTManager, create_access_token, create_refresh_token,
    jwt_required, get_jwt_identity, get_jwt
)
from datetime import timedelta

app = Flask(__name__)
app.config['JWT_SECRET_KEY'] = 'your-secret-key-here'      # Use env var in production!
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(minutes=15)
app.config['JWT_REFRESH_TOKEN_EXPIRES'] = timedelta(days=30)
jwt = JWTManager(app)

# ─── Login: Issue tokens ────────────────────────────────────────────────
@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    user = User.query.filter_by(email=data.get('email')).first()

    if not user or not user.check_password(data.get('password')):
        return jsonify({"error": "Invalid email or password"}), 401

    access_token = create_access_token(identity=str(user.id))
    refresh_token = create_refresh_token(identity=str(user.id))
    return jsonify(access_token=access_token, refresh_token=refresh_token)

# ─── Refresh: Issue new access token using refresh token ────────────────
@app.route('/api/auth/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    identity = get_jwt_identity()
    access_token = create_access_token(identity=identity)
    return jsonify(access_token=access_token)

# ─── Protected route: Require valid JWT ────────────────────────────────
@app.route('/api/students', methods=['GET'])
@jwt_required()
def get_students():
    current_user_id = get_jwt_identity()  # ID from the token's 'sub' claim
    students = Student.query.all()
    return jsonify([s.to_dict() for s in students])

# ─── Role-based access: Require specific claims ────────────────────────
@app.route('/api/admin/students', methods=['DELETE'])
@jwt_required()
def admin_delete_student():
    claims = get_jwt()                     # Get full JWT payload
    if claims.get('role') != 'admin':
        return jsonify({"error": "Admin access required"}), 403
    # ... delete logic
```

---

### Vue Route Guards

Protect client-side routes using **Vue Router navigation guards** — redirect unauthenticated users to the login page before they can access protected views.

```javascript
// src/router/index.js
import Vue from 'vue'
import VueRouter from 'vue-router'
import { getToken } from '@/api/auth'

Vue.use(VueRouter)

const routes = [
  { path: '/login', component: () => import('@/views/LoginView.vue') },
  {
    path: '/dashboard',
    component: () => import('@/views/DashboardView.vue'),
    meta: { requiresAuth: true }     // Mark this route as protected
  },
  {
    path: '/students',
    component: () => import('@/views/StudentsView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/admin',
    component: () => import('@/views/AdminView.vue'),
    meta: { requiresAuth: true, requiresRole: 'admin' }
  },
]

const router = new VueRouter({
  mode: 'history',
  routes
})

// ─── Global Navigation Guard ────────────────────────────────────────────
router.beforeEach((to, from, next) => {
  const token = getToken()
  const isAuthenticated = !!token

  if (to.meta.requiresAuth && !isAuthenticated) {
    // Redirect to login, remembering where they wanted to go
    next({ path: '/login', query: { redirect: to.fullPath } })
    return
  }

  if (to.meta.requiresRole) {
    // Decode JWT to check role claim (without verifying signature — just for UI routing)
    const payload = JSON.parse(atob(token.split('.')[1]))
    if (payload.role !== to.meta.requiresRole) {
      next({ path: '/dashboard' })   // Redirect — server will enforce it too
      return
    }
  }

  next()  // Allow navigation
})

export default router
```

??? vue3 "Vue 3 equivalent: Vue Router 4"
    The routes array and the `beforeEach` guard are the same. Only router creation changes. Vue Router 4 also lets a guard `return` a location instead of calling `next()`.

    ```javascript
    import { createRouter, createWebHistory } from 'vue-router'

    const router = createRouter({
      history: createWebHistory(),     // was: mode: 'history'
      routes
    })

    router.beforeEach((to) => {
      if (to.meta.requiresAuth && !getToken()) {
        return { path: '/login', query: { redirect: to.fullPath } }   // no next() needed
      }
    })
    ```

> **Important**: Client-side route guards are a **UX convenience** — they prevent the user from loading the wrong page in the browser. They are **not a security measure**. All actual authorization must be enforced on the **Flask API side** using `@jwt_required()` and role checks.

!!! mistake "Common mistake: sending your token to other sites"
    An interceptor added to the global `axios` attaches the `Authorization` header to *every* request, including calls to third-party APIs such as GitHub's. That hands your user's token to someone else. Attach it only on an instance created for your own backend: `const api = axios.create({ baseURL: "/api" })`, then `api.interceptors.request.use(...)`.

---

### Complete Auth Flow: Vue + Flask Together

```mermaid
sequenceDiagram
    actor U as User
    participant V as Vue app<br/>(Router + Axios)
    participant F as Flask API
    Note over U,F: 1 · Not logged in
    U->>V: visits /dashboard
    V-->>U: beforeEach guard: no token → /login
    Note over U,F: 2 · Log in
    U->>V: submits the login form
    V->>F: POST /api/auth/login {email, password}
    F-->>V: {access_token, refresh_token}
    V-->>U: stores the tokens, goes to /dashboard
    Note over U,F: 3 · Use the API
    V->>F: GET /api/students + Authorization: Bearer token
    F-->>V: @jwt_required() passes → student data
    Note over U,F: 4 · Access token expires (e.g. after 15 min)
    V->>F: GET /api/students
    F-->>V: 401 Unauthorized
    V->>F: POST /api/auth/refresh (refresh token)
    F-->>V: new access token
    V->>F: retries the original request
    F-->>V: data (the user never notices)
    Note over U,F: 5 · Log out
    U->>V: clicks Logout
    V-->>U: deletes the tokens, goes to /login
```

*On logout the server does nothing: old tokens simply expire, unless you keep a blocklist of revoked tokens.*

## Summary

!!! takeaways "Remember"
    - Login flow: POST credentials → Flask returns a JWT → Vue stores it → an Axios interceptor sends `Authorization: Bearer ...`.
    - Route guards hide pages. Only `@jwt_required()` and role checks on Flask actually protect data.
    - A token in `localStorage` survives reloads but is readable by any script on the page, so XSS protection matters.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A route guard blocks non-admins from `/admin` in Vue. Is the admin API now safe?

    ??? success "Show answer"
        No. Anyone can call `/api/admin/...` directly with curl or Postman. The Flask endpoint must check the JWT and the role itself.

!!! quiz "Question 2"
    The API returns `401` after the user has been idle for an hour. What should the Vue app do?

    ??? success "Show answer"
        The token has expired. An Axios response interceptor should clear the stored token and user from the store and redirect to `/login` (optionally remembering the page to return to), rather than leaving the user on a broken page.
