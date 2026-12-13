# JavaScript origins and standardization

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Explain why JavaScript was created and why it was designed as a "glue language".
    - Describe how Ajax turned the web from documents into applications.
    - Explain the relationship between ECMAScript, TC39 and JavaScript.
    - Choose between polyfills and transpilation to support older environments.


!!! note "Optional background"
    History of JavaScript and ECMAScript. Useful context, but you can skip it on a first pass and come back later.

---

Many of JavaScript's quirks make sense once you know how it started. This page follows it from a rushed 1995 project to the language that runs almost every website.

## 1995: a "glue language" built in ten days

In 1995 the web was a few years old, and browsers mostly displayed static documents. **Netscape Navigator**, the dominant browser, wanted pages to respond to the user. Netscape hired **Brendan Eich**, who wrote the first version of the language in about ten days.

It was meant to be a small **"glue" language**: easy enough for web designers and beginners to add simple behaviour to a page, such as checking a form, and to connect the page to heavier **Java applets**, which were expected to do the serious work. It was not designed for the large applications it runs today.

### The name

The language was called **Mocha** during development, shipped as **LiveScript** in a beta of Navigator 2.0 in September 1995, and was renamed **JavaScript** that December. The new name was marketing: Netscape had a partnership with Sun Microsystems, and Java was the most talked-about technology of the year. The two languages are otherwise unrelated; as the old joke says, Java is to JavaScript what car is to carpet.

### Early problems

- **Slow:** early engines interpreted the code line by line.
- **Limited:** it could only change the page, with no file access and little networking.
- **Forgiving:** it was built to keep running rather than stop on an error, to protect beginners. That's the origin of the type coercion in [Operators and coercion](09_operators_comparisons_coercion.md).
- **Inconsistent:** Microsoft reverse-engineered it for Internet Explorer as **JScript**, which differed in many details. For about a decade, during the "browser wars", developers wrote separate code for each browser: `if (document.all) { /* IE */ } else { /* Netscape */ }`.

---

## About 2005: Ajax turns pages into applications

Until then, getting new data meant loading a whole new page: a blank flash, a lost scroll position, and a wait.

In 1999 Microsoft had added `XMLHttpRequest` to Internet Explorer, for the web version of Outlook. It let JavaScript fetch data from the server in the background and update just part of the page, but few people noticed. In February 2005 Jesse James Garrett gave the technique a name, **Ajax** (Asynchronous JavaScript and XML), and two Google products showed what it could do:

- **Google Maps** loaded new map tiles in the background as you dragged, instead of reloading the page for every pan.
- **Google Suggest** showed search suggestions as you typed, fetching them on each keystroke.

Web pages suddenly felt like desktop programs. Gmail, Google Docs and every modern single-page app follow from this, and companies began investing heavily in making JavaScript fast. (You'll see the full story of single-page apps in [Week 7](../week7/04_spa_modern_web_architecture.md).)

The "X" in Ajax stood for XML, but developers soon switched to **JSON**, which is shorter and which JavaScript reads natively with `JSON.parse()`:

| XML | JSON |
|---|---|
| Verbose, tag-based | Compact, key-value based |
| Hard to parse in JS | Natively parsed by `JSON.parse()` |
| Designed for documents | Designed for data interchange |
| `<user><name>Vinay</name></user>` | `{"name": "Vinay"}` |

---

## ECMAScript: the standard behind JavaScript

### Why a standard was needed

With Netscape's JavaScript and Microsoft's JScript drifting apart, there was no single definition of how the language should behave. In 1996 Netscape gave the language to **Ecma International**, a standards organisation (it also publishes the JSON and C# standards). The specification is **ECMA-262**, and the language it defines is called **ECMAScript**, because "JavaScript" was a trademark (Sun's then, Oracle's now).

So:

- **ECMAScript** is the specification: the rulebook.
- **JavaScript** is what you actually run: an implementation of that rulebook in an engine. The main engines are **V8** (Chrome, Edge and Node.js), **SpiderMonkey** (Firefox) and **JavaScriptCore** (Safari). Each is written independently, and all follow the same specification.

### Versions

| Version | Year | Highlights |
|---|---|---|
| ES1 | 1997 | The first standard |
| ES3 | 1999 | `try`/`catch`, regular expressions; the version supported for the next decade |
| ES4 | Abandoned | Too ambitious; the committee couldn't agree |
| ES5 | 2009 | Strict mode (`"use strict"`), `forEach`/`map`/`filter`, `JSON.parse` |
| **ES2015 (ES6)** | 2015 | The big modernisation (below) |
| ES2016 onwards | Every year | Smaller yearly updates, such as `async`/`await` (2017) and `??` (2020) |

**ES2015**, often called **ES6**, added most of what modern JavaScript looks like: `let` and `const`, arrow functions, classes, template literals, destructuring, default and rest parameters, the spread operator, modules (`import`/`export`), promises, `Map` and `Set`, and `for...of`. After a six-year wait for it, the committee switched to one smaller release a year.

### How new features are added

The standard is maintained by **TC39**, a committee of browser makers, other companies and community members. Each proposal moves through stages, from an idea (stage 0), to a proposal the committee will consider (1), a draft with specification text (2), a candidate being tested in real engines (3), and finished (4), when it joins the next yearly edition. (Since 2024 there is also a stage 2.7, for proposals whose specification is complete but whose tests aren't yet.) You can follow proposals on [github.com/tc39/proposals](https://github.com/tc39/proposals).

---

## Running new JavaScript in old places

Not every browser supports every feature, so you have a few options:

1. **Require a modern browser.** Fine when you know your users, for example an internal tool. Check [caniuse.com](https://caniuse.com) for what each browser supports.
2. **Ship your own browser.** Desktop apps built with **Electron**, such as VS Code, include their own copy of Chromium, so the JavaScript features available are always known. The cost is a much larger download.
3. **Polyfill missing features.** A **polyfill** is code that adds a missing built-in function using older JavaScript:

    ```javascript
    // Array.prototype.includes arrived in ES2016
    if (!Array.prototype.includes) {
      Array.prototype.includes = function (item) {
        return this.indexOf(item) !== -1;
      };
    }
    ```

    Polyfills work for missing **functions and objects** (`includes`, `Promise`, `fetch`). They can't add new syntax. The core-js library provides most of them.

4. **Transpile new syntax.** A transpiler rewrites modern code as older, equivalent code. **Babel** is the best known, and Vue CLI runs it for you:

    ```javascript
    // What you write
    const greet = (name = 'World') => `Hello, ${name}!`;

    // What Babel can produce for very old browsers
    var greet = function greet() {
      var name = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 'World';
      return 'Hello, ' + name + '!';
    };
    ```

    **TypeScript**, JavaScript with type annotations, is compiled to plain JavaScript in the same way.

!!! mistake "Common mistake: using a feature only your browser has"
    You test in the latest Chrome and use `courses.toSorted(...)` (ES2023). It works for you, but a student on an older phone browser sees `toSorted is not a function`. Check a feature's browser support on MDN or caniuse.com before relying on it, or let your build tool add the polyfills.

---

## JavaScript outside the browser

**Node.js** (2009, by Ryan Dahl) took Chrome's V8 engine out of the browser and added what a server needs: files, networking and access to the operating system. For the first time, one language could run both the frontend and the backend. Its package registry, npm, became the largest in the world, and the tools you use for Vue (Vue CLI, Vite, Babel) run on Node.

**Deno** (2018) is Ryan Dahl's second attempt, fixing what he regretted about Node: programs have no access to files or the network unless you grant it with flags such as `--allow-net`, it runs TypeScript directly, and it comes with a large standard library. Since Deno 2 (2024) it can also use npm packages. **Bun** (2023) is another fast, Node-compatible runtime.

---

## Summary

!!! takeaways "Remember"
    - JavaScript was built in 1995 in about 10 days, to add small bits of interactivity to pages. Many of its quirks come from that.
    - Ajax (about 2005) let pages fetch data in the background, which made apps like Gmail and Google Maps possible.
    - ECMAScript is the standard and JavaScript is an implementation of it. TC39 evolves it, with yearly releases since ES2015 (ES6).
    - **Polyfill**: adds a missing *API* (for example `Promise`). Transpiler (Babel): rewrites new *syntax* (for example `=>`) into older syntax.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    You use `Array.prototype.includes` and arrow functions, and must support an old browser. Which needs a polyfill and which needs transpiling?

    ??? success "Show answer"
        `includes` is a missing **API**, so it needs a polyfill. Arrow functions are new syntax, so Babel must transpile them, because a polyfill can't add syntax.

!!! quiz "Question 2"
    Why is the language standard called ECMAScript and not JavaScript?

    ??? success "Show answer"
        "JavaScript" was a trademark (now held by Oracle), so the standard published by Ecma International needed a neutral name.

!!! quiz "Question 3"
    What did Ajax change about how web pages behave?

    ??? success "Show answer"
        Pages could request data in the background (originally with `XMLHttpRequest`) and update part of the page without a full reload.
