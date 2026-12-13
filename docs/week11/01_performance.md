# Performance fundamentals

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Define web performance and split it into speed (one user) and scaling (many users).
    - Diagnose which part of performance a "the site is slow" complaint is really about.
    - Find the page in this week that goes deeper on each part.

!!! question "Start with a problem"
    Students say "the portal is slow". Slow to load? Slow to respond to clicks? Slow only at 9 a.m.? Each answer leads to a completely different fix.

    This page splits performance into parts, so you can tell which problem you actually have.

---

## Overview

**Performance** in web development refers to how fast and efficiently a web application responds to user interactions. It is broadly split into two dimensions:

| Dimension | Focus | Concerned With |
|---|---|---|
| **Speed** | Single user | How fast does one user get a response? |
| **Scaling** | Multiple users | How does the app behave under load? |

> Think of speed as the *quality* of a single experience, and scaling as *maintaining* that quality for thousands of concurrent users.

---

## A map of this week

Each idea above has its own page. This page is the map; read it first, then follow the links in order.

| Part | Question it answers | What to look for | Read |
|---|---|---|---|
| **Speed** | How fast does *one* user get a usable page? | Latency, number of requests, response size, HTTP/2, compression | [Speed](02_speed.md) |
| **User experience** | How fast does the page *feel*? | Perceived speed, loading feedback, why a slow page loses users | [User experience](03_user_experience.md) |
| **Measurement** | How do we know, instead of guessing? | Lighthouse, Core Web Vitals (LCP, INP, CLS), limits of lab tests | [Tools and measurement](04_tools_and_measurement.md) |
| **Scaling** | What happens when *thousands* of users arrive? | Throughput, bottlenecks, vertical vs horizontal scaling | [Scaling](05_scaling.md) |
| **Caching** | How do we avoid doing the same work twice? | Browser, CDN, server and database caches; invalidation | [Caching](09_caching.md) |

!!! example "One slow page, four questions"
    Students say your quiz dashboard is "slow". Before changing any code, ask:

    1. **Is it slow for one user on a quiet day?** That is a *speed* problem: open DevTools → Network and look for many requests, large files or a slow API call.
    2. **Does it only feel slow?** A blank screen for 2 seconds feels worse than a spinner and skeleton for 3. That is *UX*.
    3. **What do the numbers say?** Run Lighthouse and note LCP and CLS, so you can tell whether a change helped.
    4. **Is it only slow at 9 a.m. when the quiz opens?** That is a *scaling* problem: one user is fine, 2,000 at once are not.

!!! mistake "Common mistake: optimising before measuring"
    Guessing where the slowness is usually leads to speeding up code that wasn't the problem. Measure first: the Network tab, Lighthouse, Flask request timings, the database's query plan. Then fix the biggest cost, and measure again to confirm it helped.

## Summary

!!! takeaways "Remember"
    - **Performance = Speed + Scaling.** Speed is single-user; scaling is multi-user.
    - Speed depends on **network latency, request count, response size, HTTP version and compression**.
    - **UX is inseparable from performance**: how fast a page *feels* matters as much as how fast it is.
    - Measure with tools such as **Lighthouse**, but remember a lab test is not your real users.
    - **Measure first, then optimize.** Never prematurely optimize without data.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Your app loads in 1 second at midnight but takes 12 seconds at 9 a.m. when a quiz opens. Is this a speed problem or a scaling problem, and which page of this week would you read next?

    ??? success "Show answer"
        Scaling. One user gets a fast response, so the code path itself is fine; it degrades only under many concurrent users. Read [Scaling](05_scaling.md), then find the bottleneck with [Monitoring and measuring](08_monitoring_and_measuring.md).

!!! quiz "Question 2"
    Why can a page score 95 in Lighthouse and still feel slow to real users?

    ??? success "Show answer"
        Lighthouse runs one lab test on one simulated device and network. Real users have slower phones and networks, are logged in with more data, and do interactions the test never performs.
