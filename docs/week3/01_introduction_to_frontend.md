# Introduction to frontend development

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Define the frontend's role in a web application.
    - Explain why a frontend shouldn't hold complex business logic or be the source of truth for data.
    - Describe how the frontend copes with stateless HTTP.
    - List the qualities of a good frontend: pleasing, responsive, adaptive.

!!! question "Start with a problem"
    Two apps use the same Flask API and the same data. Students love one and abandon the other.

    The difference is the frontend: what users see, how it responds, and how it feels.

---

## What the frontend is

The **frontend** is everything the user sees and interacts with in the browser. It covers two related things:

| | Stands for | Covers |
|---|---|---|
| **UI** | User interface | What users see: layout, colours, text, buttons, icons |
| **UX** | User experience | How it feels: how easy, quick and pleasant it is to get things done |

The frontend turns the backend's raw data into something people can understand and use.

## What the frontend should not do

The frontend runs on the user's device, and the user controls it completely: they can read its code, change its variables in DevTools, or skip it and send requests with `curl`. That leads to three rules.

| Rule | Why | So instead |
|---|---|---|
| **No important logic** | A price, discount or permission check in JavaScript can be changed by the user | The backend calculates and checks; the frontend displays |
| **No permanent data** | `localStorage` and cookies can be cleared, edited, or lost with the device | The database is the source of truth; the frontend fetches what it needs |
| **Expect stateless HTTP** | Each request stands alone; the server remembers nothing between them | Send a session cookie or token with each request to carry continuity |

That last point is a lasting tension: users expect a *stateful* experience (staying logged in, a cart that remembers) on top of a *stateless* protocol. Weeks 3, 6 and 8 cover how state, storage and authentication bridge that gap.

!!! mistake "Common mistake: hiding a button instead of protecting the route"
    `<button v-if="user.isAdmin">Delete course</button>` stops ordinary users seeing the button. It doesn't stop anyone calling `DELETE /api/courses/3` directly. Hiding controls is for a tidy UI; the Flask route must check the user's role itself, on every request.

## What makes a frontend good

Back to the two apps from the top of the page. With the same API and the same data, the difference comes down to three qualities:

| Quality | Means | How |
|---|---|---|
| **Pleasing** | Consistent, clean design that people trust | Good typography and spacing, a consistent component style |
| **Responsive** | Reacts to input with little lag; delays around 100 ms are already noticeable | Loading indicators, optimistic updates, caching, rendering only what changed |
| **Adaptive** | Works on phones, tablets and desktops | CSS media queries, flexbox and grid; design for small screens first |

"Responsive" here means *fast to respond*. In CSS, "responsive design" usually means adapting to screen size, which this page calls adaptive.

## Summary

!!! takeaways "Remember"
    - The frontend presents data and captures user intent. The backend decides and stores.
    - Anything in the browser can be read and modified by the user, so never rely on it for security or persistence.
    - Responsive = fast feedback (low latency). Adaptive = works on any screen size or device.
    - Good frontends hide network delays with loading states and optimistic updates.

??? abstract "Recap card"
    | Requirement or quality | Core idea |
    |---|---|
    | No important logic | The backend calculates and checks; the frontend displays |
    | No permanent data | Data lives in the server's database |
    | Stateless HTTP | Cookies or tokens carry continuity between requests |
    | Pleasing | Visual quality builds trust |
    | Responsive | Fast reaction to input |
    | Adaptive | Works on every screen size and device |

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Why should discount calculation for a checkout happen on the server even if the frontend also shows it?

    ??? success "Show answer"
        The user controls the browser and could change the JavaScript or the request to pay any price. The server must compute and check the final amount, while the frontend only *displays* it.

!!! quiz "Question 2"
    What is the difference between a *responsive* and an *adaptive* frontend as used on this page?

    ??? success "Show answer"
        **Responsive**: reacts quickly to input, with minimal lag. **Adaptive**: adjusts its layout and behaviour to different screen sizes and devices.

!!! quiz "Question 3"
    A student finds they can enrol in a full course by editing `seatsLeft` to `1` in Vue Devtools and clicking Enrol. Where is the bug?

    ??? success "Show answer"
        In the backend. The enrol route trusts the frontend's check instead of reading the real seat count from the database and refusing when it's zero. The frontend check is only a convenience.
