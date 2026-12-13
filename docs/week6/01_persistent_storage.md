# Persistent storage

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain why Vue's in-memory state is lost on refresh.
    - Compare cookies, `localStorage`, `sessionStorage` and IndexedDB.
    - Sync Vue state with `localStorage` using watchers and JSON.

!!! question "Start with a problem"
    A student picks dark mode and adds two courses to a wishlist. They refresh the page, and both are gone: Vue's data lives in memory, and a reload starts it from scratch.

    The browser offers several places to keep data between visits. Each has different limits and security trade-offs.

---

## Why data disappears

Everything in a component's `data()`, and in a Vuex store, lives in the page's memory. A reload or a closed tab throws that memory away, and the app starts again from its initial values.

**Persistent storage** keeps data somewhere that survives: on your server, or in the user's own browser.

| | On the server (database) | In the browser |
|---|---|---|
| **Needs a connection** | Yes | No; works offline |
| **Speed** | A network round trip | Instant |
| **Trust** | You control it | The user can read and edit it |
| **Across devices** | Yes | No; this browser only |
| **Good for** | Anything shared or important: accounts, orders, grades | Preferences, drafts, caches, offline data |

Browser storage is a good fit for dark mode and a draft. A wishlist that should follow the student to their phone belongs on the server; browser storage can still keep a local copy so the page shows it instantly.

## The browser's options

| | Cookies | `localStorage` | `sessionStorage` | IndexedDB |
|---|---|---|---|---|
| **Size** | About 4 KB each | About 5 MB per site | About 5 MB per site | Hundreds of MB or more |
| **Lasts** | Until it expires (or the browser closes) | Until cleared | Until the tab closes | Until cleared |
| **Shared between tabs** | Yes | Yes | No, one tab | Yes |
| **Sent to the server** | **Yes, with every request** | No | No | No |
| **Stores** | Strings | Strings | Strings | Structured objects, files |
| **API** | `document.cookie` | Simple, synchronous | Simple, synchronous | Asynchronous, more complex |
| **Use for** | Session IDs and tokens the server must see | Preferences, saved app state | A form draft for this tab only | Large or offline data |

### Cookies

Cookies were made for the server: the browser attaches them to every request to that site. That makes them right for login sessions, and wasteful for anything only the frontend needs. JavaScript reads and writes them through one awkward string, `document.cookie`:

```javascript
document.cookie = `theme=${encodeURIComponent("dark")}; max-age=${30 * 86400}; path=/`;

function getCookie(name) {
  const row = document.cookie.split("; ").find(r => r.startsWith(name + "="));
  return row ? decodeURIComponent(row.split("=")[1]) : null;
}
```

Login cookies set by Flask should be `HttpOnly`, so JavaScript can't read them at all ([Week 8](../week8/06_authentication.md)).

### localStorage and sessionStorage

The *Web Storage* API is a simple key-value store. Both objects have the same methods:

```javascript
localStorage.setItem("username", "asha");
localStorage.getItem("username");     // "asha"
localStorage.getItem("missing");      // null
localStorage.removeItem("username");
localStorage.clear();                 // everything for this site
```

Values are always strings, so objects go through JSON:

```javascript
localStorage.setItem("settings", JSON.stringify({ theme: "dark", fontSize: 16 }));
const settings = JSON.parse(localStorage.getItem("settings"));
```

Each site gets its own storage; one site can never read another's.

??? info "Deep dive: IndexedDB"
    IndexedDB is a real database inside the browser. It stores JavaScript objects (even files) in *object stores*, like tables, each keyed by a property such as `id`. It supports indexes for fast lookups, and every read and write happens inside a transaction. It's what offline-first apps and PWAs use for large amounts of data.

    The raw API is event-based and verbose:

    ```javascript
    const request = indexedDB.open("CourseApp", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("notes", { keyPath: "id" });
    request.onsuccess = () => {
      const tx = request.result.transaction("notes", "readwrite");
      tx.objectStore("notes").put({ id: 1, title: "Week 6", body: "Storage options" });
    };
    ```

    In practice most people use a small wrapper library such as Dexie.js or idb, which give it a promise-based API.

## Saving Vue state to localStorage

The pattern: **load** the saved value when the data is created, and **save** it in a watcher whenever it changes. Wrap both in `try/catch`. Reading can fail on corrupted data, and writing can fail when storage is full (`QuotaExceededError`) or blocked (some private-browsing modes, sandboxed frames).

```javascript
function load(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch (e) {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn("Couldn't save", key, e.name);
  }
}

export default {
  data() {
    return {
      username: load("username", ""),
      settings: load("settings", { theme: "light", notifications: false }),
    };
  },
  watch: {
    username(value) { save("username", value); },
    settings: {
      deep: true,                       // also fire when settings.theme changes
      handler(value) { save("settings", value); },
    },
  },
};
```

**Try it.** Type a name, tick some settings, then click **Run** again (or reload the new tab). The values survive:

``` { .html .runnable title="storage.html" }
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/vue@2.7.16/dist/vue.js"></script>
  <style>body { font-family: sans-serif; padding: 1rem; } .dark { background: #222; color: #eee; }</style>
</head>
<body>
  <div id="app" :class="settings.theme">
    <p v-if="!storageOk" style="color:#c62828">
      Storage is blocked in this inline preview. Click "Open in new tab" to try it.
    </p>
    <label>Name: <input v-model="username"></label>
    <p>Hello, {{ username || 'stranger' }}!</p>
    <label><input type="checkbox" v-model="settings.theme" true-value="dark" false-value="light"> Dark theme</label><br>
    <label><input type="checkbox" v-model="settings.notifications"> Notifications</label>
    <p><button @click="reset">Clear saved data</button></p>
  </div>
  <script>
    // localStorage can throw (private mode, sandboxed frames), so guard it.
    function load(key, fallback) {
      try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    }
    function save(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; }
      catch (e) { return false; }
    }

    new Vue({
      el: '#app',
      data: {
        username: load('username', ''),
        settings: load('settings', { theme: 'light', notifications: false }),
        storageOk: save('__test', 1)
      },
      watch: {
        username(v) { save('username', v); },
        settings: { deep: true, handler(v) { save('settings', v); } }
      },
      methods: {
        reset() {
          try { localStorage.clear(); } catch (e) {}
          this.username = '';
          this.settings = { theme: 'light', notifications: false };
        }
      }
    });
  </script>
</body>
</html>
```

The Vue 2 docs have more patterns in their [client-side storage cookbook](https://v2.vuejs.org/v2/cookbook/client-side-storage.html).

!!! mistake "Common mistake: storing objects without `JSON.stringify`"
    `localStorage` stores **strings only**. `localStorage.setItem('settings', {theme: 'dark'})` saves the useless string `"[object Object]"`. Always `JSON.stringify` when saving and `JSON.parse` when loading. Also wrap the `JSON.parse` in `try/catch`, because a corrupted value would otherwise crash your app on startup.

!!! mistake "Common mistake: trusting what comes back from storage"
    The user can open DevTools and change any stored value, and an XSS bug lets an attacker's script read all of it. Never store passwords or secrets there, and never let a stored value decide anything the server should check, such as `isAdmin` or a price.

## Summary

!!! takeaways "Remember"
    - Reload the page and every `data()` value starts again from scratch.
    - **Cookies**: small, sent to the server with every request. **localStorage**: about 5 MB, kept until cleared. **sessionStorage**: lasts for one tab. **IndexedDB**: large, structured, asynchronous.
    - Web Storage stores **strings** only, so use `JSON.stringify` and `JSON.parse`.
    - Load in `data()` (or `created`), save in a `watch` (`deep: true` for objects).
    - Never store secrets you can't afford to leak. Any script on the page can read `localStorage`.

??? abstract "Recap card"
    | Mechanism | Capacity | Lifespan | Complexity | Best use |
    |---|---|---|---|---|
    | **Cookies** | About 4 KB | Configurable | Low | Session IDs and tokens the server reads |
    | **localStorage** | About 5 MB | Until cleared | Very low | Preferences, simple app state |
    | **sessionStorage** | About 5 MB | One tab | Very low | Tab-only drafts |
    | **IndexedDB** | Hundreds of MB | Until cleared | High | Large data, offline apps |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    A shopping cart should survive a browser restart, but a multi-step form draft should disappear when the tab closes. Which storage for each?

    ??? success "Show answer"
        Cart → `localStorage`. Form draft → `sessionStorage`.

!!! quiz "Question 2"
    Your watcher on `settings` (an object) never fires when you change `settings.theme`. Why?

    ??? success "Show answer"
        A normal watcher fires only when `settings` itself is replaced. Use `settings: { deep: true, handler(v) { ... } }`, or watch `'settings.theme'` directly.

!!! quiz "Question 3"
    Why can storing a JWT in `localStorage` be risky?

    ??? success "Show answer"
        If an XSS bug lets an attacker run script on your page, it can read `localStorage` and steal the token. HttpOnly cookies can't be read by JavaScript, but they bring CSRF concerns instead, which [Week 12](../week12/02_frontend_security.md) covers.

!!! quiz "Question 4"
    After a bad deploy, some users' saved `settings` value is the text `undefined`, and their app shows a blank page on load. What went wrong, and how do the helpers on this page prevent it?

    ??? success "Show answer"
        `JSON.parse("undefined")` throws a `SyntaxError` while the component is being created, which breaks the page. The `load` helper catches the error and falls back to the default settings, so one corrupted value can't stop the app from starting.
