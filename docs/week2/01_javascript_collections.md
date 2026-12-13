# JavaScript collections

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Create, index and resize arrays, and recognise sparse arrays.
    - Explain iterables and iterate with `for...of`, `Object.keys/values/entries`.
    - Transform data with `map`, `filter`, `reduce` and method chaining.
    - Choose between Object, `Map`, `Set` and `WeakMap`.
    - Use destructuring, rest/spread, and basic generators.

!!! question "Start with a problem"
    You need each student's average, the students above 75, and the class total. Three `for` loops, several index variables and two temporary arrays later, it works, but nobody wants to read it.

    Array methods (`map`, `filter`, `reduce`) and the `Map` and `Set` collections say the same thing in a line each.

---

## Arrays

An array is an ordered list of values of any type, even mixed:

```javascript
const mixed = [42, "hello", true, { name: "Alice" }, [1, 2, 3]];
```

Arrays are zero-indexed and grow or shrink as you use them. Reading past the end gives `undefined`, not an error.

```javascript
const fruits = ["apple", "banana", "cherry"];
fruits[0];        // "apple"
fruits[3];        // undefined
fruits.length;    // 3

fruits.push("date");   // add to the end, returns the new length (4)
fruits.pop();          // remove from the end, returns "date"
```

| Method | Does | Returns |
|---|---|---|
| `push(x)` / `pop()` | Add to / remove from the end | New length / removed item |
| `unshift(x)` / `shift()` | Add to / remove from the start | New length / removed item |
| `splice(i, n)` | Remove `n` items at index `i` | The removed items |

All five change the array in place. Setting `arr.length = 0` empties it.

??? info "Deep dive: sparse arrays (holes)"
    Writing past the end, or leaving commas empty, creates *holes*: indices that were never assigned.

    ```javascript
    const fruits = ["apple", "banana", "cherry"];
    fruits[5] = "fig";     // indices 3 and 4 are holes; length is 6

    const a = [1, , 3];
    a.forEach(x => console.log(x));   // 1, 3  (the hole is skipped)

    const b = [1, undefined, 3];
    b.forEach(x => console.log(x));   // 1, undefined, 3
    ```

    A hole is not the same as `undefined`, and different methods treat holes differently. Don't create them on purpose.

## Looping over collections

`for...of` loops over the values of anything *iterable*: arrays, strings, `Map`, `Set`, and the DOM's `NodeList`.

```javascript
for (const fruit of ["apple", "banana"]) console.log(fruit);   // apple, banana
for (const ch of "hi") console.log(ch);                          // h, i
```

Plain objects aren't iterable. Turn them into arrays first:

```javascript
const person = { name: "Alice", age: 30 };

Object.keys(person);     // ["name", "age"]
Object.values(person);   // ["Alice", 30]
Object.entries(person);  // [["name", "Alice"], ["age", 30]]

for (const [key, value] of Object.entries(person)) {
  console.log(`${key}: ${value}`);
}
```

!!! mistake "Common mistake: `for...in` on an array"
    `for...in` loops over *keys*, as strings, including any inherited ones. On an array, `for (const i in marks)` gives `"0"`, `"1"`, `"2"`, so `i + 1` becomes `"01"`. Use `for...of` for values, or `forEach((value, index) => ...)` when you need the index.

??? info "Deep dive: the iterable protocol"
    An object is *iterable* if it has a `[Symbol.iterator]()` method. That method returns an *iterator*, an object whose `next()` returns `{ value, done }`. `for...of` just calls `next()` until `done` is `true`.

    ```javascript
    const it = [10, 20][Symbol.iterator]();
    it.next();  // { value: 10, done: false }
    it.next();  // { value: 20, done: false }
    it.next();  // { value: undefined, done: true }
    ```

    Spread (`[...x]`), destructuring and `Array.from` all use the same protocol, which is why they work on `Set`, `Map` and strings too.

## Transforming arrays: map, filter, find, reduce

These methods take a function (a *callback*) and call it for each element. They return something new and leave the original array unchanged. A function that takes another function like this is called a *higher-order function*.

| Method | Returns | Example |
|---|---|---|
| `map(fn)` | A new array, same length, each item transformed | `[1, 2, 3].map(n => n * 2)` → `[2, 4, 6]` |
| `filter(fn)` | A new array with the items where `fn` is true | `[1, 2, 3, 4].filter(n => n % 2 === 0)` → `[2, 4]` |
| `find(fn)` | The first matching item, or `undefined` | `users.find(u => u.id === 2)` → `{ id: 2, … }` |
| `some(fn)` / `every(fn)` | `true` if any / all items match | `[3, 8].some(n => n > 5)` → `true` |
| `reduce(fn, start)` | One value built up from all items | `[1, 2, 3].reduce((sum, n) => sum + n, 0)` → `6` |

`reduce` is the one that needs a closer look. The callback gets the running result (the *accumulator*) and the current item, and returns the next running result:

```javascript
[45, 82, 67].reduce((sum, m) => sum + m, 0);
// sum=0,   m=45 → 45
// sum=45,  m=82 → 127
// sum=127, m=67 → 194
```

Because `map` and `filter` return arrays, you can chain them into a pipeline:

```javascript
const result = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  .filter(n => n % 2 === 0)   // [2, 4, 6, 8, 10]
  .map(n => n * n)            // [4, 16, 36, 64, 100]
  .filter(n => n > 20);       // [36, 64, 100]
```

### Back to the student problem

```javascript
const students = [
  { name: "Asha",  marks: [80, 90, 70] },
  { name: "Ravi",  marks: [60, 65, 70] },
  { name: "Meera", marks: [95, 85, 90] },
];

const average = list => list.reduce((sum, m) => sum + m, 0) / list.length;

const withAvg = students.map(s => ({ name: s.name, avg: average(s.marks) }));
// [{ name: "Asha", avg: 80 }, { name: "Ravi", avg: 65 }, { name: "Meera", avg: 90 }]

const toppers = withAvg.filter(s => s.avg > 75).map(s => s.name);
// ["Asha", "Meera"]

const classTotal = students.reduce((sum, s) => sum + s.marks.reduce((a, m) => a + m, 0), 0);
// 705
```

Three questions, three lines, no index variables. In Vue you'll write exactly these chains inside `computed` properties to filter and sort lists.

!!! mistake "Common mistake: forgetting `reduce`'s start value, or sorting in place"
    `[].reduce((a, b) => a + b)` throws a `TypeError`, because there is no first item to start from. Always pass the start value: `reduce(fn, 0)`.

    Also, unlike `map` and `filter`, `sort()` and `reverse()` change the original array. In a Vue computed property that silently reorders your data. Copy first: `[...list].sort((a, b) => a - b)`. Note the compare function: without it, `[10, 9, 1].sort()` sorts as text and gives `[1, 10, 9]`.

## Map, Set and WeakMap

| | Plain object `{}` | `Map` | `Set` |
|---|---|---|---|
| **Holds** | Key → value | Key → value | Unique values |
| **Key types** | Strings and Symbols only | Anything, including objects | (values of any type) |
| **Size** | `Object.keys(o).length` | `map.size` | `set.size` |
| **Iterable** | No, use `Object.entries` | Yes, as `[key, value]` | Yes |
| **Best for** | Records with fixed fields, JSON | Dictionaries with frequent adds and deletes | Removing duplicates, fast "is it there?" checks |

```javascript
const visits = new Map();
visits.set("/home", 3);
visits.set("/about", 1);
visits.get("/home");          // 3
for (const [page, n] of visits) console.log(page, n);

const tags = new Set(["vue", "js", "vue"]);
tags.size;                     // 2
tags.has("js");                // true
const unique = [...new Set([1, 2, 2, 3])];   // [1, 2, 3]
```

??? info "Deep dive: WeakMap"
    A `WeakMap` is a `Map` whose keys must be objects and are held *weakly*: if nothing else refers to the key object, the garbage collector can remove it, and its entry disappears with it.

    ```javascript
    let el = { id: 1 };
    const cache = new WeakMap();
    cache.set(el, "computed data");
    el = null;   // the entry can now be collected
    ```

    It's used to attach data to objects you don't own, such as DOM elements, without causing memory leaks. Because entries can vanish at any time, a `WeakMap` isn't iterable and has no `size`.

## Destructuring, rest and spread

Destructuring unpacks arrays and objects into variables. The left side mirrors the shape of the right.

```javascript
const [x, y] = [10, 20];                  // x = 10, y = 20
const [first, , third] = [1, 2, 3];       // skip an item
const [a = 0, b = 0] = [5];               // defaults: a = 5, b = 0
let p = 1, q = 2; [p, q] = [q, p];        // swap

const user = { name: "Alice", age: 30, city: "Delhi" };
const { name, age } = user;               // by property name
const { name: userName } = user;          // rename
const { role = "viewer" } = user;         // default
const { city, ...others } = user;         // others = { name, age }
```

`...` means *rest* when it collects and *spread* when it expands:

```javascript
const [head, ...tail] = [1, 2, 3, 4];     // rest: tail = [2, 3, 4]
function sum(...nums) { return nums.reduce((s, n) => s + n, 0); }   // rest parameter
Math.max(...[3, 9, 4]);                   // spread: 9
const copy = [...list];                   // shallow copy of an array
const updated = { ...user, age: 31 };     // copy an object, changing one field
```

Destructuring in parameters is very common, for example in Vuex actions: `function greet({ name, age }) { ... }`.

## Generators

A generator function (`function*`) can pause at each `yield` and resume later. Calling it runs nothing; it returns an iterator, and each `next()` runs the body up to the next `yield`.

```javascript
function* range(start, end) {
  for (let i = start; i <= end; i++) yield i;
}

for (const n of range(1, 3)) console.log(n);   // 1, 2, 3
```

Values are produced only when asked for (*lazy evaluation*), so a generator can even describe an endless sequence:

```javascript
function* fibonacci() {
  let [a, b] = [0, 1];
  while (true) { yield a; [a, b] = [b, a + b]; }
}

const fib = fibonacci();
fib.next().value;   // 0
fib.next().value;   // 1
fib.next().value;   // 1
```

You'll rarely write generators in a Vue app, but they explain how `for...of` works underneath.

## Summary

!!! takeaways "Remember"
    - `map` → same length, transformed. `filter` → subset. `reduce` → one value. None of them change the original array.
    - `for...of` loops over *values* of an iterable. `for...in` loops over *keys* of an object, so avoid it for arrays.
    - Use `Map` for real dictionaries (any key type, preserves order, has `.size`) and `Set` for unique values (`[...new Set(arr)]` removes duplicates).
    - Destructuring: `const { name, ...rest } = user` and `const [first, second] = list`.
    - These methods are exactly what you'll use in Vue `computed` properties to filter and sort lists.

??? abstract "Recap card"
    | Concept | Key idea | Syntax |
    |---|---|---|
    | **Arrays** | Ordered, dynamic, any types | `[]`, `push`, `pop`, `splice` |
    | **Iteration** | `for...of` over iterables; `Object.entries` for objects | `for (const x of arr)` |
    | **Transforms** | Return new values, don't mutate | `map`, `filter`, `find`, `reduce` |
    | **Map** | Dictionary with any key type | `new Map()`, `set`, `get`, `size` |
    | **Set** | Unique values | `new Set()`, `add`, `has` |
    | **WeakMap** | Object keys that don't block garbage collection | `new WeakMap()` |
    | **Destructuring** | Unpack into variables | `const [a, b] = arr`, `const { x } = obj` |
    | **Generators** | Produce values lazily | `function*`, `yield`, `next()` |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Given `const marks = [45, 82, 67, 91, 30]`, write one chain that returns the passing marks (≥ 50), each increased by 5.

    ??? success "Show answer"
        `marks.filter(m => m >= 50).map(m => m + 5)` → `[87, 72, 96]`

!!! quiz "Question 2"
    Use `reduce` to compute the average of `marks`.

    ??? success "Show answer"
        `marks.reduce((sum, m) => sum + m, 0) / marks.length` → `63`. Always pass the initial value `0`, or `reduce` on an empty array throws.

!!! quiz "Question 3"
    What do `a` and `rest` contain after `const [a, , ...rest] = [1, 2, 3, 4];`?

    ??? success "Show answer"
        `a = 1`. The empty slot skips `2`, so `rest = [3, 4]`.

!!! quiz "Question 4"
    A Vue computed property returns `this.students.sort((a, b) => b.avg - a.avg)`. The list on another part of the page also changes order. Why, and what's the fix?

    ??? success "Show answer"
        `sort()` reorders the original array in place, so every view of `this.students` changes. Sort a copy instead: `[...this.students].sort((a, b) => b.avg - a.avg)`.
