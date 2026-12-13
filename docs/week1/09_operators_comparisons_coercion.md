# Operators, comparisons, and coercion

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Predict the result of `+` with mixed types.
    - Explain how JavaScript coerces values to numbers, strings and booleans.
    - Use `===` by default and recognise the classic `==` traps.
    - Explain that `&&` and `||` return one of their operands, not just `true`/`false`.

!!! question "Start with a problem"
    Same operands, different operators, very different results:

    ```javascript
    '5' + 3     // '53'
    '5' - 3     // 2
    [] == false // true
    ```

    JavaScript quietly converts types (coercion). This page shows the rules, and why `===` is the safe default.

---

## Why JavaScript converts types for you

JavaScript is **dynamically typed** (a variable's type is only known when the code runs) and **weakly typed** (when an operation gets the "wrong" type, JavaScript converts the value instead of raising an error). This automatic conversion is called **coercion**.

That was a deliberate choice in 1995. JavaScript was made for small scripts in web pages, often written by non-programmers, and an error would stop the script and break the page. So the language tries to keep going by guessing what you meant. The guesses are usually reasonable, but they are also behind many of JavaScript's most confusing bugs.

The rule of thumb for this whole page: **convert values yourself, on purpose, and compare with `===`.**

---

## Arithmetic

| Operator | Meaning | With non-numbers |
|---|---|---|
| `+` | Add, **or join strings** | If either side is a string, both become strings and are joined |
| `-` `*` `/` `%` | Subtract, multiply, divide, remainder | Always converts both sides to numbers |
| `**` | Power (`2 ** 3` is 8) | Converts to numbers |
| `++` `--` | Add or subtract 1 | Converts to a number |

Dividing by zero doesn't throw: `1 / 0` is `Infinity`. `%` keeps the sign of the left side: `-7 % 3` is `-1`.

### `+` has two jobs

`+` is the only arithmetic operator that also works on strings. The rule: **if either side is a string, it joins; otherwise it adds numbers.**

```javascript
5 + 10           // 15
5 + true         // 6      true becomes 1
5 + null         // 5      null becomes 0
5 + undefined    // NaN    undefined becomes NaN

"5" + 10         // "510"
5 + "10"         // "510"
"Score: " + true // "Score: true"
```

It works from left to right, so the order matters:

```javascript
1 + 2 + "3"      // "33"   (1 + 2 = 3, then 3 + "3" = "33")
"1" + 2 + 3      // "123"  ("1" + 2 = "12", then "12" + 3 = "123")
"1" + (2 + 3)    // "15"   brackets first
```

The other arithmetic operators have no string version, so they always convert to numbers:

```javascript
"10" - 5         // 5
"10" * "2"       // 20
"hello" - 2      // NaN    "hello" isn't a number
"10px" * 2       // NaN    neither is "10px"
null * 2         // 0
undefined * 2    // NaN
```

!!! mistake "Common mistake: adding form values"
    Values from form inputs are always **strings**, so `price + tax` with `"50"` and `"10"` gives `"5010"`, not `60`. Convert first: `Number(price) + Number(tax)`. In Vue, add the `.number` modifier, `v-model.number="price"`, so the bound value is a number (an empty input still gives `""`, so validate it).

### Converting to a number on purpose

```javascript
Number("42")          // 42
Number("3.14")        // 3.14
Number("")            // 0      an empty or all-space string becomes 0
Number("120px")       // NaN    the whole string must be a number
parseInt("120px", 10) // 120    reads digits until the first non-digit
+"42"                 // 42     unary + does the same as Number()
```

Use `Number()` when the whole value must be a number (form fields, query parameters) and `parseInt(str, 10)` to pull a number off the front of a string such as a CSS size. Always pass `10` to `parseInt`.

### Assignment shortcuts

```javascript
let count = 10;
count += 5;     // 15
count *= 2;     // 30
count **= 2;    // 900
```

Three newer shortcuts (ES2021) assign only in certain cases:

```javascript
title ||= "Untitled";     // only if title is falsy  ("", 0, null…)
user.active &&= check();  // only if user.active is truthy
config.timeout ??= 3000;  // only if timeout is null or undefined, so 0 is kept
```

---

## Truthy and falsy

Wherever JavaScript needs a true/false answer (`if`, `while`, `!`, `&&`, `||`), it converts the value to a boolean. Exactly **eight values are falsy**:

`false`, `0`, `-0`, `0n` (BigInt zero), `""` (empty string), `null`, `undefined`, `NaN`

**Everything else is truthy**, including some that surprise people:

```javascript
Boolean("0")       // true   a non-empty string
Boolean("false")   // true
Boolean(" ")       // true
Boolean([])        // true   an empty array is still an object
Boolean({})        // true
```

So `if (cart.items)` is true even when the cart is empty; check `cart.items.length` instead.

---

## `&&` and `||` return a value, not just true or false

In many languages `&&` and `||` give `true` or `false`. In JavaScript they return **one of their operands**, and stop as soon as the answer is known (**short-circuiting**):

- `a || b` returns `a` if it's truthy, otherwise `b`.
- `a && b` returns `a` if it's falsy, otherwise `b`.

| Expression | Result | Why |
|---|---|---|
| `"hello" \|\| "world"` | `"hello"` | The first is truthy, so it's returned |
| `"" \|\| "world"` | `"world"` | The first is falsy, so the second is returned |
| `null \|\| undefined` | `undefined` | The second is returned even though it's falsy too |
| `"hello" && 42` | `42` | The first is truthy, so the second is returned |
| `0 && "hello"` | `0` | The first is falsy, so it's returned and the second isn't evaluated |

That's why `name || "Guest"` works as a default, and `isLoggedIn && showDashboard()` only calls the function when logged in.

### `??` for defaults that might be 0 or empty

`||` replaces **every** falsy value, including ones that are perfectly valid:

```javascript
function setFontSize(size) {
  return size || 16;    // setFontSize(0) gives 16: a bug
}

function setFontSizeSafe(size) {
  return size ?? 16;    // setFontSizeSafe(0) gives 0
}
```

The **nullish coalescing operator** `??` only falls back when the value is `null` or `undefined`. Use it for defaults where `0`, `""` or `false` are real answers: a score, a quantity, a setting that can be turned off.

---

## Equality: `===` and `==`

| | `===` (strict) | `==` (loose) |
|---|---|---|
| Different types | Always `false` | Converts one or both, then compares |
| Same types | Compares the values | Same as `===` |

```javascript
42 === 42          // true
42 === "42"        // false   number vs string
true === 1         // false
null === undefined // false
```

### Objects compare by identity

For objects and arrays, `===` asks "is this **the same object**?", not "do they look the same?":

```javascript
const a = { id: 1 };
const b = { id: 1 };
const c = a;

a === b     // false   two separate objects with equal contents
a === c     // true    the same object
[] === []   // false
```

To compare contents, compare the fields you care about (`a.id === b.id`), or loop over arrays.

### Why `==` is confusing

`==` follows a list of conversion rules. Simplified:

1. If the types are the same, compare like `===`.
2. `null` and `undefined` equal each other and **nothing else**.
3. Number and string: convert the string to a number.
4. If either side is a boolean, convert it to a number first (`true` → 1, `false` → 0).
5. Object and primitive: convert the object to a primitive (an array becomes its joined string: `[]` → `""`, `[1,2]` → `"1,2"`).

These produce results like:

| Comparison | `==` | `===` | Why `==` says that |
|---|---|---|---|
| `0 == false` | `true` | `false` | `false` becomes `0` |
| `"" == 0` | `true` | `false` | `""` becomes `0` |
| `"0" == false` | `true` | `false` | `false` → `0`, then `"0"` → `0` |
| `[] == false` | `true` | `false` | `[]` → `""` → `0`, and `false` → `0` |
| `[1] == 1` | `true` | `false` | `[1]` → `"1"` → `1` |
| `null == undefined` | `true` | `false` | Special rule 2 |
| `null == 0` | `false` | `false` | `null` only loosely equals `undefined` |
| `NaN == NaN` | `false` | `false` | `NaN` equals nothing, not even itself |

Notice the contradiction: `"0" == false` is `true`, yet `if ("0")` runs, because `if` uses truthiness, a different set of rules. And `==` isn't even consistent with itself: `0 == ""` and `0 == "0"` are both true, but `"" == "0"` is false.

**Use `===` and `!==` everywhere.** The one common exception is `value == null`, which is a short way of checking for `null` **or** `undefined` and matches nothing else. ESLint's `eqeqeq` rule enforces this and can be set to allow that one case.

??? info "Deep dive: tracing `[] == ![]` and other puzzles"
    `[] == ![]` is `true`. Step by step:

    1. `!` runs first. `[]` is truthy, so `![]` is `false`. Now: `[] == false`.
    2. A boolean is involved, so `false` becomes `0`. Now: `[] == 0`.
    3. An object meets a number, so `[]` becomes a primitive: `[].toString()` is `""`. Now: `"" == 0`.
    4. A string meets a number, so `""` becomes `0`. Now: `0 == 0`, which is `true`.

    Objects become primitives through `valueOf()` and `toString()` (or a `Symbol.toPrimitive` method if the object has one). For arrays and plain objects that means `[]` → `""`, `[1,2,3]` → `"1,2,3"` and `{}` → `"[object Object]"`. That explains:

    ```javascript
    [] + []    // ""                  "" + ""
    [] + {}    // "[object Object]"   "" + "[object Object]"
    ```

    And `{} + []` typed alone in a console can give `0`: at the start of a line, `{}` is read as an empty **block** of code, leaving `+[]`, which is `+""`, which is `0`. Wrapped in brackets, `({} + [])` gives `"[object Object]"`.

### `Object.is()`

A third way to compare, `Object.is(a, b)`, is the same as `===` except in two cases:

```javascript
NaN === NaN            // false
Object.is(NaN, NaN)    // true

0 === -0               // true
Object.is(0, -0)       // false
```

To test for `NaN`, use `Number.isNaN(x)`. Frameworks use `Object.is`-style comparison to decide whether a value has really changed; Vue 3 and React use it directly.

---

## Comparing with `<` and `>`

- If **both** sides are strings, they're compared **alphabetically**, character by character.
- Otherwise, both sides are converted to numbers.

```javascript
"apple" < "banana"   // true
"10" < "9"           // true!  "1" comes before "9"
"100" < "2"          // true!

10 < "9"             // false  "9" becomes 9
"10" > 2             // true   "10" becomes 10
```

!!! mistake "Common mistake: sorting numbers stored as strings"
    Marks read from a form or a CSV as strings compare alphabetically: `"100" < "20"`. Convert them with `Number()` before comparing or sorting. The same trap catches `[10, 9, 100].sort()`, which sorts as strings by default and gives `[10, 100, 9]`; use `.sort((a, b) => a - b)`.

`null` behaves oddly here, because `<`/`>` convert it to `0` but `==` doesn't:

```javascript
null > 0     // false   0 > 0
null == 0    // false   null only equals undefined
null >= 0    // true    0 >= 0
```

---

## Summary

!!! takeaways "Remember"
    - `+` concatenates if *either* side is a string. `-`, `*` and `/` always convert to numbers.
    - Falsy values: `false`, `0`, `-0`, `0n`, `''`, `null`, `undefined`, `NaN`. Everything else is truthy, including `'0'`, `[]` and `{}`.
    - Use `===` and `!==`. The one accepted use of `==` is `x == null`, which checks for both `null` and `undefined`.
    - `a || b` returns the first truthy operand. `a && b` returns the first falsy one, or the last operand.

### Rules to follow

1. Compare with `===` and `!==`; use `== null` only to check for null-or-undefined.
2. Convert input yourself: `Number(x)` for numbers, `String(x)` or a template literal for strings, `Boolean(x)` or `!!x` for booleans.
3. Use `??` instead of `||` for defaults when `0`, `""` or `false` are valid.
4. Compare objects and arrays by their contents, not with `===`.
5. Convert strings to numbers before using `<`, `>` or sorting.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Predict each result:

    ```javascript
    '5' + 3
    '5' - 3
    '5' * '2'
    true + 1
    [] + {}
    ```

    ??? success "Show answer"
        `'53'` (string concatenation), `2`, `10`, `2` (true → 1), and `'[object Object]'` (both sides become strings: `'' + '[object Object]'`).

!!! quiz "Question 2"
    Why is `NaN === NaN` false, and how do you test for `NaN`?

    ??? success "Show answer"
        `NaN` is defined as unequal to everything, including itself. Use `Number.isNaN(x)` or `Object.is(x, NaN)`.

!!! quiz "Question 3"
    What does `const name = input || 'Guest'` do when `input` is `''`? Is that what you want?

    ??? success "Show answer"
        It uses `'Guest'`, because `''` is falsy. If an empty string is a valid input that should be kept, use `input ?? 'Guest'` instead.

!!! quiz "Question 4"
    A Vue form has `<input v-model="quantity">` and the code computes `this.quantity * this.price` and `this.quantity + 1`. Which one goes wrong, and how do you fix it?

    ??? success "Show answer"
        `this.quantity + 1` gives `"21"` when the user typed `2`, because `v-model` produces a string and `+` joins strings. (`*` happens to work, because it converts to numbers.) Use `v-model.number="quantity"`, or convert with `Number(this.quantity)`.
