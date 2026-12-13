# Testing Vue applications

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Compare unit, end-to-end and cross-browser testing, and explain the testing pyramid.
    - Use fixtures, suites (`describe`/`it`), assertions and simulated events.
    - Name the tools: Jest/Mocha, Chai, Vue Test Utils v1.
    - Write a component test with `mount`, `propsData`, `trigger` and `emitted`.

!!! question "Start with a problem"
    You fix a bug in the cart total and, without noticing, break the discount badge. Nobody finds out until a student reports it a week later.

    Automated tests check the behaviour you care about every time you change the code.

---

## Levels of testing

A test is code that runs your code and checks the result. Run the whole set after every change, and a broken discount badge shows up in seconds instead of a week later. That's also what makes it safe to refactor, and what protects new team members from breaking things they didn't know about.

| | Unit tests | End-to-end (E2E) tests | Cross-browser testing |
|---|---|---|---|
| **Checks** | One component or function, on its own | A whole user journey through the real app: UI, API and database | That the app works and looks right in each browser |
| **Runs in** | Node, with a simulated DOM | A real browser driven by a tool | Real browsers, often on a cloud service |
| **Example** | "Clicking + makes the count 1" | "Log in, add a course to the cart, see the right total" | "The form layout works in Safari" |
| **Speed** | Milliseconds | Seconds each; minutes for a suite | Slow |
| **When it fails** | Points to exactly what broke | Says *something* in the journey broke | Says which browser |
| **Weak spot** | Doesn't test how the pieces fit; mocks can differ from reality | Brittle (renaming a button breaks it); needs a running backend | Costly; each extra browser adds less |
| **Tools** | Jest or Mocha + Vue Test Utils | Cypress, Playwright | BrowserStack, Sauce Labs, Playwright |

In a unit test, the things around the unit, such as API calls or child components, are replaced with *mocks* or *stubs*, so a failure can only come from the unit itself.

### The testing pyramid

Balance the levels by cost:

```mermaid
flowchart TB
    E["End-to-end<br/><small>a few: log in, pay</small>"]
    I["Integration / component<br/><small>some: a parent with its real children</small>"]
    U["Unit<br/><small>many: fast, cheap and precise, each checking one component or function</small>"]
    E --- I --- U
    style E fill:#ef9a9a33,stroke:#e57373
    style I fill:#ffe08233,stroke:#ffb300
    style U fill:#a5d6a733,stroke:#66bb6a
```

### How many browsers?

Browsers differ in how they handle CSS, JavaScript features and HTML, but testing every version of every browser costs far more than it finds. Chrome and Firefox cover most users cheaply; Safari adds iPhone and Mac users; each further browser adds less. Check your analytics and test the browsers your users actually have.

## The building blocks

Every test follows the same three steps: **arrange** a known starting state, **act** as the user would, then **assert** what should now be true.

### Fixtures

A **fixture** is the fixed data or state a test starts from. Because it's the same every run, the test is *deterministic*: it gives the same result every time and doesn't depend on other tests running first.

```js
// Example: A fixture providing mock user data for component tests
const userFixture = {
  id: 1,
  name: 'Vinay Maurya',
  email: 'vinay@iitm.ac.in',
  role: 'student'
};

// Used in a test:
it('displays user name in the header', () => {
  const wrapper = mount(UserCard, {
    propsData: { user: userFixture }   // inject the fixture as a prop (Vue 2 / VTU v1)
  });
  expect(wrapper.find('h2').text()).toBe('Vinay Maurya');
});
```

Fixtures can be data (like this user), a state ("the user is logged in", "the cart has two items"), or a piece of HTML to test against.

### Suites

`describe` groups related tests into a **suite**; `it` (or `test`) is one test case. Suites can nest, and each can share setup in `beforeEach`:

```js
describe("LoginForm.vue", () => {
  describe("validation", () => {
    it("shows an error when the email is invalid", () => { /* ... */ });
    it("shows an error when the password is too short", () => { /* ... */ });
  });

  describe("on submit", () => {
    it("sends the email and password to the API", () => { /* ... */ });
    it("shows the server's error message when login fails", () => { /* ... */ });
  });
});
```

The test names then read as a specification: "LoginForm.vue validation shows an error when the email is invalid".

### Assertions

An **assertion** states what should be true. If it isn't, the test fails with a message showing the expected and actual values:

```js
expect(wrapper.find(".error-message").exists()).toBe(true);
expect(wrapper.find('h1').text()).toBe('Welcome back, Vinay');
expect(wrapper.find("button").classes()).toContain("btn-primary");
expect(wrapper.emitted("enrol")[0]).toEqual([42]);   // toEqual compares contents
```

### Simulated events

Tests don't click a real screen; they fire events on the component's elements:

```js
await wrapper.find('input[type="email"]').setValue("test@iitm.ac.in");
await wrapper.find("form").trigger("submit");
```

Vue updates the DOM *asynchronously*, on the next tick after the data changes. `trigger` and `setValue` return a promise for that update, so `await` them before checking the DOM.

## Tools

| Role | Tools |
|---|---|
| **Test runner**: finds test files, runs them, reports results | Jest (the Vue CLI default for Vue 2: `vue add unit-jest`), Mocha, Vitest (for Vite and Vue 3) |
| **Assertions**: `expect(...)` | Built into Jest and Vitest; Chai with Mocha |
| **Mounting components**: render, find, trigger | Vue Test Utils: **v1 for Vue 2**, v2 for Vue 3 |
| **Mocks**: fake API calls, timers, modules | Built into Jest (`jest.fn()`, `jest.mock()`) and Vitest |

```bash
vue add unit-jest                           # in a Vue CLI project: Jest + Vue Test Utils v1
npm install --save-dev @vue/test-utils@1    # or just Vue Test Utils, for Vue 2
npm run test:unit
```

Vue Test Utils' main methods:

| Method | Does |
|---|---|
| `mount(Comp, { propsData, stubs, mocks })` | Renders the component and all its children |
| `shallowMount(Comp)` | Renders the component, with each child replaced by a stub such as `<child-stub>` |
| `wrapper.find(selector)` / `findAll(selector)` | Finds elements; `.exists()`, `.text()`, `.classes()`, `.attributes()` |
| `await el.trigger("click")` / `await el.setValue("x")` | Simulates the user |
| `wrapper.emitted("name")` | Every emit of that event, as an array of argument arrays; `undefined` if never emitted |
| `wrapper.vm` | The component instance, for its data and methods |

Use `mount` to test a parent and its children working together, and `shallowMount` to test one component's own logic without its children (useful when they're slow or make API calls).

??? vue3 "Vue 3 equivalent: Vue Test Utils v2"
    Vue 3 needs `@vue/test-utils` **v2**. Most of the API is the same (`find`, `trigger`, `setValue`, `emitted`), but the mounting options moved:

    ```js
    // npm install --save-dev @vue/test-utils   (v2)
    const wrapper = mount(MyComponent, {
      props: { title: 'Hello' },              // was propsData
      global: {
        stubs: { 'router-link': true },       // was top-level stubs
        plugins: [router, store]              // was localVue.use(...)
      }
    });
    ```

    | Vue 2 (VTU v1) | Vue 3 (VTU v2) |
    |---|---|
    | `propsData` | `props` |
    | `stubs`, `mocks` at top level | inside `global: { ... }` |
    | `createLocalVue()` + `localVue.use(Vuex)` | `global: { plugins: [store] }` |
    | `wrapper.destroy()` | `wrapper.unmount()` |

## A complete example

The component:

```vue
<!-- src/components/Counter.vue -->
<template>
  <div>
    <span data-testid="count">{{ count }}</span>
    <button data-testid="decrement-btn" @click="decrement">-</button>
    <button data-testid="increment-btn" @click="increment">+</button>
  </div>
</template>

<script>
export default {
  data() {
    return { count: 0 };
  },
  methods: {
    increment() {
      this.count++;
      this.$emit("countChanged", this.count);
    },
    decrement() {
      if (this.count > 0) {
        this.count--;
        this.$emit("countChanged", this.count);
      }
    },
  },
};
</script>
```

Its tests:

```js
// tests/unit/Counter.spec.js
import { mount } from "@vue/test-utils";
import Counter from "@/components/Counter.vue";

describe("Counter.vue", () => {
  it("starts at 0", () => {
    const wrapper = mount(Counter);
    expect(wrapper.find('[data-testid="count"]').text()).toBe("0");
  });

  it("goes up by 1 when + is clicked", async () => {
    const wrapper = mount(Counter);
    await wrapper.find('[data-testid="increment-btn"]').trigger("click");
    expect(wrapper.find('[data-testid="count"]').text()).toBe("1");
  });

  it("doesn't go below 0", async () => {
    const wrapper = mount(Counter);
    await wrapper.find('[data-testid="decrement-btn"]').trigger("click");
    expect(wrapper.find('[data-testid="count"]').text()).toBe("0");
    expect(wrapper.emitted("countChanged")).toBeUndefined();
  });

  it("emits countChanged with the new value", async () => {
    const wrapper = mount(Counter);
    await wrapper.find('[data-testid="increment-btn"]').trigger("click");
    expect(wrapper.emitted("countChanged")[0]).toEqual([1]);
  });
});
```

`data-testid` attributes give tests a selector that won't change when someone restyles the buttons or edits their text.

!!! mistake "Common mistake: testing how the code works instead of what it does"
    A test like `wrapper.vm.count = 5; expect(wrapper.vm.count).toBe(5)` checks Vue, not your component, and it breaks if you rename `count` even though the page still works. Test what a user or a parent component can see: the rendered text, the elements that exist, and the events emitted. Then you can refactor the inside freely, and the tests only fail when the behaviour really changes.

??? info "Deep dive: Mocha with Chai, and an end-to-end test"
    Mocha is only a runner, so it's paired with the Chai assertion library, which offers three styles:

    ```js
    assert.equal(wrapper.find("h1").text(), "Hello");        // assert
    expect(wrapper.find("h1").text()).to.equal("Hello");     // expect (most common)
    wrapper.find("h1").text().should.equal("Hello");         // should (adds a property to every object)
    ```

    An end-to-end test drives a real browser against the running app. In Cypress:

    ```js
    describe("Enrolment", () => {
      it("lets a student enrol in a course", () => {
        cy.visit("/login");
        cy.get("[data-testid=email]").type("asha@example.com");
        cy.get("[data-testid=password]").type("correct-horse");
        cy.get("form").submit();
        cy.contains("MAD2").click();
        cy.contains("button", "Enrol").click();
        cy.contains("You're enrolled");
      });
    });
    ```

    It needs the Flask backend running with a test database that starts from the same fixtures on every run.

## Summary

!!! takeaways "Remember"
    - Many fast unit tests at the bottom, fewer slow end-to-end tests at the top.
    - A test = arrange (fixture) → act (trigger an event) → assert (`expect`).
    - Vue 2 uses Vue Test Utils **v1**: `mount(Comp, { propsData: {...} })`.
    - `await` after `trigger`/`setValue`, because Vue updates the DOM asynchronously.
    - `shallowMount` stubs child components to test one component in isolation.

??? abstract "Recap card"
    | Idea | Key points |
    |---|---|
    | **Unit tests** | One component or function in isolation; fast; pinpoint failures |
    | **End-to-end tests** | The whole stack in a real browser; slow but high confidence |
    | **Cross-browser** | Diminishing returns; cover the browsers your users actually use |
    | **Building blocks** | Fixtures (fixed test data), suites (`describe`), assertions (`expect(x).toBe(y)`), simulated events (`trigger('click')`, `setValue()`) |
    | **Tools** | Jest or Vitest (runner and assertions); Mocha with Chai; Vue Test Utils for `mount()` (with children) and `shallowMount()` (children stubbed) |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Why does this test fail even though the component works?

    ```javascript
    wrapper.find('button').trigger('click');
    expect(wrapper.find('.count').text()).toBe('1');
    ```

    ??? success "Show answer"
        The DOM update happens on the next tick. Use `await wrapper.find('button').trigger('click')` before the assertion.

!!! quiz "Question 2"
    How do you check that clicking a button emitted `enroll` with the payload `42`?

    ??? success "Show answer"
        `await wrapper.find('button').trigger('click'); expect(wrapper.emitted('enroll')[0]).toEqual([42]);`

!!! quiz "Question 3"
    When would you prefer `shallowMount` over `mount`?

    ??? success "Show answer"
        When you want to test a parent's own logic without rendering its children, for example when the children make API calls or are slow or complicated. They're replaced by stubs.

!!! quiz "Question 4"
    Your team has 400 unit tests and 3 E2E tests. A manager suggests replacing all the unit tests with E2E tests "because they test the real thing". What would you lose?

    ??? success "Show answer"
        Speed and precision. The suite would take many minutes instead of seconds, so it would be run less often. A failure would say only that a journey broke, not which component. And the tests would break whenever the UI's text or layout changed. Keep many unit tests and a few E2E tests for the critical journeys.
