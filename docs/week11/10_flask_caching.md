# Caching in Flask

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Cache Flask views with `@cache.cached` and functions with `@cache.memoize`.
    - Build cache keys that are unique per user and per query.
    - Pick a backend (Simple, FileSystem, Redis) for development and production.
    - Invalidate cached data after writes.

!!! prereq "Before you start"
    [Caching](09_caching.md): cache layers and HTTP caching headers.

!!! question "Start with a problem"
    `GET /api/courses` is slow and changes rarely. You want to cache it inside Flask, keep some responses per user, and clear the cache when an admin edits a course.

    Flask-Caching does all three with a few decorators and Redis.

---

## Flask Caching

Flask provides a caching extension — **Flask-Caching** — that integrates cleanly with the application and supports multiple backends.

### Module Integration

**Install:**
```bash
pip install Flask-Caching
```

**Basic Setup:**
```python
from flask import Flask
from flask_caching import Cache

app = Flask(__name__)

# Configuration
app.config.from_mapping({
    'CACHE_TYPE': 'RedisCache',           # Backend type
    'CACHE_REDIS_URL': 'redis://localhost:6379/0',
    'CACHE_DEFAULT_TIMEOUT': 300,         # Default TTL: 5 minutes
})

cache = Cache(app)
```

**Alternatively, with `init_app` pattern (for large apps):**
```python
cache = Cache()

def create_app():
    app = Flask(__name__)
    app.config['CACHE_TYPE'] = 'RedisCache'
    cache.init_app(app)
    return app
```

---

### Caching View Functions (`@cache.cached`)

The simplest use case: cache the entire response of a route for a given TTL.

```python
@app.route('/api/products')
@cache.cached(timeout=60)  # Cache for 60 seconds
def get_products():
    # This function body is only executed on cache MISS
    products = db.session.query(Product).all()
    return jsonify([p.to_dict() for p in products])
```

**How it works internally:**
1. On first request: Flask executes the view, stores the response in cache with a key derived from the URL.
2. On subsequent requests (within 60s): Flask returns the cached response immediately — the view function never runs.

**Custom timeout per route:**
```python
@app.route('/api/homepage-stats')
@cache.cached(timeout=3600)  # 1 hour — data doesn't change often
def homepage_stats():
    ...

@app.route('/api/live-scores')
@cache.cached(timeout=10)  # 10 seconds — changes frequently
def live_scores():
    ...
```

---

### Cache Key Mapping

The **cache key** is the identifier used to store and retrieve a cached value. Flask-Caching generates a default key from the request URL, but this can be customized.

**Default cache key (for view functions):**
```
view/{view_function_name}/{request.path}
e.g.: view/get_products//api/products
```

**Problem with default key:**
```python
@app.route('/api/products')
@cache.cached(timeout=60)
def get_products():
    category = request.args.get('category')  # ?category=shoes
    return products_for_category(category)

# Cache key: view/get_products//api/products
# Same key regardless of ?category=shoes or ?category=bags!
# First request caches shoes, next user asking for bags gets shoes (wrong!)
```

**Solution: Custom cache key function:**
```python
def make_cache_key(*args, **kwargs):
    # Include query string in key
    return f"products:{request.query_string.decode()}"
    # → "products:category=shoes"
    # → "products:category=bags" (different key!)

@app.route('/api/products')
@cache.cached(timeout=60, key_prefix=make_cache_key)
def get_products():
    category = request.args.get('category')
    return products_for_category(category)
```

**Key prefix as string (simple customization):**
```python
@app.route('/api/featured')
@cache.cached(timeout=300, key_prefix='featured_products')
def featured_products():
    ...
```

**Per-user caching (include user ID in key):**
```python
def user_cache_key():
    user_id = get_current_user_id()
    return f"user_dashboard:{user_id}"

@app.route('/dashboard')
@cache.cached(timeout=120, key_prefix=user_cache_key)
def dashboard():
    ...
```

**Manual cache operations:**
```python
# Manually get/set/delete cache entries
cache.set('my_key', my_value, timeout=300)
value = cache.get('my_key')   # Returns None if expired or not set
cache.delete('my_key')        # Invalidate a specific entry
cache.clear()                 # Clear ALL cache entries (use carefully!)
```

---

### Caching Non-View Functions (`@cache.memoize`)

`@cache.cached` is for view functions (it caches based on request URL).
`@cache.memoize` is for any function — it caches based on the function's arguments.

```python
@cache.memoize(timeout=600)
def get_user_profile(user_id):
    # Slow DB query — only runs on cache miss
    user = db.session.query(User).get(user_id)
    return user.to_dict()

# Usage:
profile = get_user_profile(4521)  # Cache MISS — queries DB
profile = get_user_profile(4521)  # Cache HIT  — returned from cache instantly
profile = get_user_profile(9876)  # Cache MISS — different user_id = different cache key
```

**Invalidating memoized functions:**
```python
# Delete cache for a specific set of arguments
cache.delete_memoized(get_user_profile, 4521)

# Delete cache for all argument combinations of the function
cache.delete_memoized(get_user_profile)
```

**Practical pattern — invalidate on update:**
```python
@cache.memoize(timeout=600)
def get_user_profile(user_id):
    return db.session.query(User).get(user_id).to_dict()

def update_user_profile(user_id, new_data):
    db.session.query(User).filter_by(id=user_id).update(new_data)
    db.session.commit()
    cache.delete_memoized(get_user_profile, user_id)  # Invalidate stale cache
```

---

## Memoization

**Memoization** is a specific caching technique where the return value of a function is cached based on its input arguments. It's a form of function-level caching.

### What is Memoization?

```
Traditional function call:
  fibonacci(35) → [computes recursively] → 9227465  (takes seconds)
  fibonacci(35) → [computes recursively] → 9227465  (takes seconds again)

Memoized function call:
  fibonacci(35) → [computes, stores result] → 9227465  (slow, first time)
  fibonacci(35) → [cache HIT] → 9227465               (instant, subsequent times)
```

**Core properties:**
- The function must be **pure** (or at least deterministic): same inputs must always produce the same output.
- Each unique combination of arguments gets its own cache entry.
- Cached in memory (or Redis for Flask-Caching) rather than a database.

### Memoizing with Function Arguments

**Simple Python memoization with `functools.lru_cache`:**
```python
from functools import lru_cache

@lru_cache(maxsize=128)  # Cache up to 128 unique argument combinations
def compute_tax(amount, tax_rate):
    # Expensive calculation
    return amount * tax_rate

compute_tax(1000, 0.18)  # Computed and cached → 180.0
compute_tax(1000, 0.18)  # Cache hit → 180.0 (instant)
compute_tax(2000, 0.18)  # Different args → computed → 360.0
compute_tax(1000, 0.28)  # Different args → computed → 280.0
```

**`lru_cache` — Least Recently Used:**
- When the cache is full (`maxsize=128`), the least recently used entry is evicted to make room.
- `maxsize=None` → unlimited cache (use cautiously — can grow to fill RAM).
- All arguments must be **hashable** (no lists or dicts as arguments — use tuples instead).

```python
# Wrong: a list is not hashable, so it fails
@lru_cache(maxsize=128)
def process(items: list):  # Error!
    ...

# Right: convert it to a tuple
@lru_cache(maxsize=128)
def process(items: tuple):
    ...

# Call with: process(tuple([1, 2, 3]))
```

**`functools.cache` (Python 3.9+) — Unlimited LRU:**
```python
from functools import cache

@cache  # Equivalent to lru_cache(maxsize=None)
def fibonacci(n):
    if n < 2:
        return n
    return fibonacci(n - 1) + fibonacci(n - 2)

fibonacci(100)  # Without cache: exponential time. With cache: linear time.
```

**Flask-Caching `@cache.memoize` with arguments:**
```python
@cache.memoize(timeout=300)
def get_products_by_category(category, page, per_page):
    # Cache key automatically includes all arguments:
    # "get_products_by_category:shoes:1:20"
    return db.session.query(Product)\
        .filter_by(category=category)\
        .paginate(page=page, per_page=per_page)\
        .items

# Each unique (category, page, per_page) combination cached separately
get_products_by_category('shoes', 1, 20)   # Miss → DB → Cached
get_products_by_category('shoes', 1, 20)   # Hit → instant
get_products_by_category('shoes', 2, 20)   # Miss → DB → Cached (different page)
get_products_by_category('bags', 1, 20)    # Miss → DB → Cached (different category)
```

**Memoization with time-based invalidation vs event-based:**
```python
# Time-based: cache expires after N seconds regardless of data changes
@cache.memoize(timeout=300)
def get_category_count(category):
    return db.session.query(Product).filter_by(category=category).count()

# Event-based: cache invalidated when data changes
@cache.memoize(timeout=0)  # Never auto-expire
def get_category_count(category):
    return db.session.query(Product).filter_by(category=category).count()

def add_product(category, product_data):
    db.session.add(Product(**product_data))
    db.session.commit()
    cache.delete_memoized(get_category_count, category)  # Invalidate on write
```

---

## Jinja Caching (Template Caching)

**Jinja2** is Flask's templating engine. Rendering Jinja templates involves:
1. Loading the template file from disk.
2. Parsing the template syntax.
3. Executing the template with context variables.
4. Producing an HTML string.

Steps 1 and 2 can be cached by Jinja itself. Step 3 and 4 can be cached at the Flask level.

### Jinja's Built-in Template Compilation Cache

Jinja2 automatically compiles templates to Python bytecode and caches them in memory. This means repeated rendering of the same template skips the parsing step.

```python
# Flask sets this up by default — Jinja caches compiled templates in memory
app = Flask(__name__)
# Jinja2 auto_reload is True in debug mode, False in production
# In production: template compilation is cached; no re-parsing on each render
```

**Filesystem bytecode cache (optional):**
```python
from jinja2 import FileSystemBytecodeCache

bcc = FileSystemBytecodeCache('/tmp/jinja_cache')
app.jinja_env.bytecode_cache = bcc
# Compiled templates persisted to disk — survives server restarts
```

### Caching Rendered Template Fragments

For expensive template sections (e.g., a sidebar with complex DB data), cache the **rendered HTML fragment**:

```python
# Using Flask-Caching to cache the entire rendered template
@app.route('/products')
@cache.cached(timeout=60)
def products_page():
    products = get_products()  # expensive DB call
    categories = get_categories()  # another DB call
    return render_template('products.html',
                           products=products,
                           categories=categories)
    # The returned HTML is cached — render_template runs only on cache miss
```

**Jinja `{% cache %}` block (with `flask-caching` Jinja extension):**

For partial template caching (only specific blocks):
```python
# Register the Jinja extension
app.config['CACHE_TYPE'] = 'RedisCache'
cache = Cache(app)
cache.init_app(app, config={'JINJA2_CACHE_TYPE': 'redis'})
```

```html
<!-- In template: cache just the sidebar, not the whole page -->
{% cache 300, "sidebar" %}
  <aside class="sidebar">
    {% for category in categories %}
      <a href="/category/{{ category.slug }}">{{ category.name }}</a>
    {% endfor %}
  </aside>
{% endcache %}

<!-- The main content is dynamic (per-user), not cached -->
<main>
  <h1>Welcome, {{ current_user.name }}!</h1>
  ...
</main>
```

### When to Cache Templates

| Scenario | Strategy |
|---|---|
| Entire page is same for all users | `@cache.cached()` on the view function |
| Page has a mix of shared + user-specific content | Cache fragments with `{% cache %}` |
| Template rarely changes | Jinja's built-in bytecode cache (automatic) |
| Template changes but data doesn't | Cache the data, not the template |

---

## Caching Backends

Flask-Caching supports multiple backends — where the cached data is actually stored. The backend choice affects performance, scalability, and persistence.

### NullCache

**What it is:** A "do-nothing" cache — every cache operation is a no-op. `get()` always returns `None`, `set()` does nothing.

**Configuration:**
```python
app.config['CACHE_TYPE'] = 'NullCache'
```

**Use case:**
- **Development and testing** — you want `@cache.cached()` in the code but don't want caching behaviour during testing (stale data would break tests).
- **Disabling cache** without removing cache decorators from code.
- **Feature flags** — switch to NullCache to instantly disable caching without code changes.

```python
# In test config:
app.config['CACHE_TYPE'] = 'NullCache'
# @cache.cached() decorators are ignored — view functions always execute
```

---

### SimpleCache

**What it is:** An in-process, in-memory cache using a Python dictionary. Stored in the app server's memory.

**Configuration:**
```python
app.config['CACHE_TYPE'] = 'SimpleCache'
app.config['CACHE_DEFAULT_TIMEOUT'] = 300   # 5 minutes
app.config['CACHE_THRESHOLD'] = 500         # Max number of items before eviction
```

**How it works internally:**
```python
# Simplified internal representation:
_cache = {
    'view/get_products//api/products': {
        'value': b'[{"id":1,"name":"Shoes"}]',
        'expires_at': 1725362160.0
    },
    'get_user_profile:4521': {
        'value': {'id': 4521, 'name': 'Alice'},
        'expires_at': 1725362460.0
    }
}
```

**Characteristics:**
Good:

- Zero setup — no external services needed
- Fastest possible (in-process memory access)

Limits:

- NOT shared between worker processes — each Gunicorn worker has its own cache
- Lost on server restart
- Not suitable for multi-server deployments — Server A's cache is invisible to Server B

**When to use:**
- Single-process development and simple deployments
- Caching data that can be re-computed (non-critical)
- When Redis/Memcached setup is overkill

!!! mistake "Common mistake: using SimpleCache with several workers"
    Gunicorn usually runs several worker processes, and each has its own SimpleCache in its own memory. A `cache.delete(...)` after an update clears only one of them, so other workers keep serving stale data. Use a shared backend such as Redis whenever more than one process serves the app.

---

### FileSystemCache

**What it is:** Stores cached values as files on disk. Each cache entry is a file in a designated directory.

**Configuration:**
```python
app.config['CACHE_TYPE'] = 'FileSystemCache'
app.config['CACHE_DIR'] = '/tmp/flask_cache'   # Directory to store cache files
app.config['CACHE_DEFAULT_TIMEOUT'] = 300
app.config['CACHE_THRESHOLD'] = 1000           # Max number of files before cleanup
```

**How it works:**
```text
/tmp/flask_cache/
├── a3f9b2c1d4e5f6a7b8c9d0e1f2a3b4c5    (the entry for "view//api/products")
├── b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9    (the entry for "get_user_profile:4521")
└── c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0    (the entry for "featured_products")
```

Each file contains a pickled Python object with the value and expiry timestamp.

**Characteristics:**
Good:

- Survives server restarts (data on disk)
- No external services
- Can be shared across processes on the same machine (all read/write same files)

Limits:

- Disk I/O — slower than in-memory (SimpleCache/Redis)
- Not suitable for multi-server deployments — each server has its own disk
- Disk space usage — large cached objects can fill disk
- File system race conditions possible with many concurrent writes

**When to use:**
- Single-server deployments where data must survive restarts
- Caching large objects that don't fit well in Redis
- Development with a real cache but without running Redis

---

### RedisCache

**What it is:** Uses **Redis** as the cache backend. Redis is an in-memory data structure server — it runs as a separate process (or service) and stores data in RAM.

**Configuration:**
```python
app.config['CACHE_TYPE'] = 'RedisCache'
app.config['CACHE_REDIS_URL'] = 'redis://localhost:6379/0'
# or with auth:
app.config['CACHE_REDIS_URL'] = 'redis://:password@redis-host:6379/0'
# or with Redis Cluster:
app.config['CACHE_TYPE'] = 'RedisClusterCache'
app.config['CACHE_REDIS_CLUSTER'] = [{"host": "redis1", "port": 6379}, ...]
```

**Redis data model for Flask-Caching:**
```
Redis Key-Value Store:
  Key: "flask_cache_view/get_products//api/products"
  Value: <pickled Python object>
  TTL: 60 seconds (set by EXPIRE command)

  Key: "flask_cache_get_user_profile:4521"
  Value: <pickled dict>
  TTL: 600 seconds
```

**Characteristics:**
Good:

- Extremely fast — in-memory, microsecond response times
- Shared across all worker processes on the same server
- Shared across multiple servers — all app servers connect to the same Redis
- Configurable persistence (RDB snapshots, AOF log)
- Atomic operations — no race conditions
- Rich data types (strings, hashes, lists, sets, sorted sets)
- TTL support built in at the protocol level
- Production ready — used by Twitter, GitHub, Stack Overflow

Limits:

- External service — must be installed, configured, and maintained
- Data must fit in RAM — Redis stores everything in memory
- Additional cost in cloud environments

**When to use:**
- Any multi-process or multi-server production deployment
- When cache must be shared across all app instances
- When cache must survive a single worker restart (but can tolerate Redis restart loss)
- When you need cache entries to be **inspectable** (`redis-cli keys '*'`)

**Inspecting Flask-Caching entries in Redis CLI:**
```bash
# Connect to Redis
redis-cli

# List all Flask cache keys
KEYS flask_cache_*

# Get a cache entry's TTL
TTL flask_cache_view/get_products//api/products

# Inspect the value (will be pickled binary)
GET flask_cache_view/get_products//api/products

# Manually delete a cache entry
DEL flask_cache_get_user_profile:4521

# Flush all cache entries (equivalent to cache.clear())
FLUSHDB    # careful: deletes EVERY key in this Redis database, not just the cache
```

---

### Backend Comparison Summary

| Backend | Speed | Shared? | Persistent? | Setup | Best For |
|---|---|---|---|---|---|
| **NullCache** | N/A | N/A | N/A | None | Testing, disabling cache |
| **SimpleCache** | Fastest | No: one process only | No: lost on restart | None | Development, single-worker |
| **FileSystemCache** | Medium | Yes, on the same machine | Yes: survives restarts | None | Single server, large objects |
| **RedisCache** | Very fast | Yes, across all servers | Configurable | A Redis server | All production deployments |

---

## Cache Invalidation Strategies

> **"There are only two hard things in Computer Science: cache invalidation and naming things."** — Phil Karlton

### When to Invalidate

| Strategy | Description | Example |
|---|---|---|
| **TTL (Time To Live)** | Auto-expire after N seconds | Product list cached for 60s |
| **Event-driven** | Invalidate explicitly when data changes | Delete user cache when profile updated |
| **Cache-aside** | App checks cache; on miss, loads from DB and stores | Most common pattern |
| **Write-through** | Write to cache AND DB on every write | Ensures cache is always fresh |
| **Write-behind** | Write to cache immediately, write to DB asynchronously | Very fast writes, eventual consistency |

**The safest pattern (cache-aside + event-driven invalidation):**
```python
@cache.memoize(timeout=600)
def get_product(product_id):
    return Product.query.get(product_id).to_dict()

def update_product(product_id, data):
    Product.query.filter_by(id=product_id).update(data)
    db.session.commit()
    cache.delete_memoized(get_product, product_id)  # Invalidate immediately
```

---

## Summary

!!! takeaways "Remember"
    - **Flask-Caching** wraps caching in decorators: `@cache.cached()` for views, `@cache.memoize()` for any function.
    - **Cache keys must be unique per variant**: include query parameters, user id and language in the key.
    - **Memoization** caches return values keyed by arguments: `functools.lru_cache` in-process, `@cache.memoize()` backed by Redis.
    - Use NullCache for tests, SimpleCache for local development, and **RedisCache in production**.
    - **Invalidation is the hard part**: short TTLs for low-risk data, `delete_memoized` after writes for data that must be correct.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    You cache `GET /api/courses` for 5 minutes. An admin adds a course and it doesn't appear. What are two fixes?

    ??? success "Show answer"
        Delete the cached entry when courses change (`cache.delete(...)` or `cache.delete_memoized(get_courses)` in the create route), or use a shorter TTL. Invalidating on write is the proper fix.

!!! quiz "Question 2"
    Why must you never use `@cache.cached` on `GET /api/me` (the current user's profile) without care?

    ??? success "Show answer"
        The cache key is the URL, which is the same for every user, so user A's profile would be served to user B. Key the cache by user id (for example by memoizing a function of `user_id`), or don't cache personal responses on shared caches.

!!! quiz "Question 3"
    What's the difference between `@cache.cached` and `@cache.memoize`?

    ??? success "Show answer"
        `cached` stores a view's response keyed by request path. `memoize` stores a function's return value keyed by its arguments, so it suits helpers such as `get_student(id)`.
