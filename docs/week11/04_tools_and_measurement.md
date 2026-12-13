# Tools and measurement

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Compare lab and field measurement.
    - Run Lighthouse and read its performance score.
    - Define FCP, Speed Index, LCP, TBT and CLS, and name the Core Web Vitals.
    - Recognise what automated audits miss.

!!! prereq "Before you start"
    [Performance fundamentals](01_performance.md).

!!! question "Start with a problem"
    You compressed the images and the page "feels faster". Your teammate says it doesn't. Without numbers, you can't settle it.

    This page covers the tools and metrics that measure performance objectively.

---

## Measure first

Measure before you optimise. Otherwise you can spend days speeding up something users never notice while the real bottleneck goes unfixed.

There are two ways to measure, and you need both:

| | **Lab** measurement | **Field** measurement (real-user monitoring) |
|---|---|---|
| What it is | A tool loads the page under fixed, simulated conditions | Data collected from real visitors' browsers |
| Examples | Lighthouse, WebPageTest | Chrome UX Report (CrUX), Google Analytics, Sentry |
| Strengths | Repeatable, works before launch, gives detailed traces to debug, can run on every commit | Shows what real users on real phones and networks experience |
| Weaknesses | One simulated device and network, which may not match your users | Only after launch; harder to tell *why* something is slow |

Use lab tools while developing, to get quick feedback and catch regressions before users do. Use field data in production to learn what users really experience.

---

## Lighthouse

**Lighthouse** is Google's open-source auditing tool, built into Chrome. It loads one page and scores it from 0 to 100 in four categories: **performance**, **accessibility**, **best practices** and **SEO**. With each score it lists specific problems and estimated savings, such as "Properly size images: save 1.2 s".

You can run it:

- in Chrome DevTools: open DevTools (F12), choose the **Lighthouse** tab, then **Analyze page load**;
- from the command line: `npx lighthouse https://example.com --view`;
- online at [PageSpeed Insights](https://pagespeed.web.dev), which also shows field data from real Chrome users when Google has enough of it;
- in CI with Lighthouse CI, to fail a build when the score drops.

!!! tip "Testing your own Vue app"
    Audit a production build (`npm run build`, then serve the `dist` folder), not the development server. The development build is unminified and includes debugging code, so it scores much worse than what users would get. Use an Incognito window, so browser extensions don't affect the result.

### What a run does

1. Opens the page in a fresh Chrome with an empty cache.
2. Slows it down to imitate a mid-range phone on a poor mobile connection: about 4× slower CPU, 150 ms latency and 1.6 Mbps. (Choose **Desktop** for lighter throttling.)
3. Records everything that happens while the page loads.
4. Runs its audits on that recording and turns the measurements into scores: **0–49** poor, **50–89** needs improvement, **90–100** good.

The report has three kinds of findings:

- **Metrics:** the measured times below, which make up the performance score.
- **Opportunities:** changes with an estimated time saving, such as "Eliminate render-blocking resources".
- **Diagnostics:** further information that doesn't count towards the score, such as "Minimize main-thread work".

---

## The performance metrics

Each metric answers a different question a user might ask while a page loads.

| Metric | The user's question | Good | Poor | Weight in Lighthouse score |
|---|---|---|---|---|
| **First Contentful Paint (FCP)** | Is anything happening? | ≤ 1.8 s | > 3.0 s | 10% |
| **Speed Index (SI)** | How quickly does the page fill in? | ≤ 3.4 s | > 5.8 s | 10% |
| **Largest Contentful Paint (LCP)** | Has the main content arrived? | ≤ 2.5 s | > 4.0 s | 25% |
| **Total Blocking Time (TBT)** | Did the page freeze while loading? | ≤ 200 ms | > 600 ms | 30% |
| **Cumulative Layout Shift (CLS)** | Did things jump around? | ≤ 0.1 | > 0.25 | 25% |

Values between "good" and "poor" count as "needs improvement". These are the weights since Lighthouse 10; they have changed between versions before.

### First Contentful Paint

The time until the browser draws the first text or image. Until then the user sees a blank screen and can't tell whether the page is loading or broken.

It is slow when the server is slow to respond, or when CSS and JavaScript in the `<head>` must download before anything can be drawn. A Vue app that renders everything with JavaScript shows nothing until its bundle has run.

To improve it: respond faster (caching, a CDN), add `defer` to scripts, and keep the initial CSS small.

### Speed Index

How quickly the visible part of the page fills in overall. Lighthouse records the load as video frames and measures how soon the screen looks complete. A page can paint one heading quickly (good FCP) but take ages to show the rest (poor Speed Index).

It improves with the same fixes as FCP and LCP: fewer blocking resources, smaller images, less JavaScript.

### Largest Contentful Paint

The time until the largest image or block of text in view has appeared, usually a hero image or the main heading. It is the best single measure of when the page *looks* loaded, and one of Google's **Core Web Vitals**, which affect search ranking.

The usual cause of a slow LCP is a large, unoptimised hero image, or one that is only requested after JavaScript runs. To improve it:

```html
<!-- Compress, use a modern format, and tell the browser this image matters most -->
<img src="hero.webp" width="1200" height="600" alt="Students in a lecture hall" fetchpriority="high">
```

### Total Blocking Time

The browser's **main thread** runs your JavaScript *and* responds to clicks and typing. While a long piece of JavaScript runs, clicks wait in a queue, so the page looks ready but doesn't respond.

TBT adds up how long the main thread was blocked while the page loaded. Any task over 50 ms counts as a **long task**, and only the part over 50 ms is added:

| Task length | Counts towards TBT |
|---|---|
| 200 ms | 150 ms |
| 80 ms | 30 ms |
| 30 ms | 0 (not a long task) |
| **Total** | **180 ms** |

TBT has the largest weight in the score. It is high when a big JavaScript bundle is parsed and run at start-up, or when third-party scripts (ads, analytics, chat widgets) load early. To improve it, send less JavaScript at first: in a Vue app, lazy-load routes (`component: () => import('./views/Reports.vue')`), remove unused libraries, and defer third-party scripts.

### Cumulative Layout Shift

How much the content moves unexpectedly while you look at it: you go to tap "Read more", an ad loads above it, and you tap the ad instead. Each shift is scored by how much of the screen moved and how far, and CLS combines them. It is also a Core Web Vital.

Common causes are images and embeds without a set size, ads or banners inserted above existing content, and web fonts that change the size of text when they load. To prevent it, reserve the space in advance:

```html
<!-- Give every image its size, so the browser leaves room before it loads -->
<img src="photo.jpg" width="800" height="600" alt="Campus library">

<style>
  .ad-slot { min-height: 250px; }   /* reserve room for content that arrives later */
</style>
```

??? info "Deep dive: Time to Interactive and Interaction to Next Paint"
    **Time to Interactive (TTI)** measured when the page first responded reliably to input, within 50 ms. You will still see it in older reports and tutorials. Lighthouse 10 (2023) dropped it from the score, because it varied a lot between runs; TBT measures the same problem more reliably.

    **Interaction to Next Paint (INP)** is the Core Web Vital for responsiveness in the field, measured on real users: how long the page takes to visibly react to clicks and key presses over the whole visit. Good is 200 ms or less. It replaced First Input Delay in March 2024. Lighthouse can't measure it during a page load, because nobody is clicking; TBT is its closest lab equivalent.

    So the three Core Web Vitals are **LCP** (loading), **INP** (responsiveness) and **CLS** (visual stability).

---

## The other three Lighthouse categories

**Accessibility** checks whether people using screen readers, keyboards or zoom can use the page, against the WCAG guidelines. It checks, for example, that images have `alt` text, text has enough contrast with its background (at least 4.5:1 for normal text), every form field has a label, buttons and links have names, headings are in order, and `<html lang="...">` is set.

**Best practices** checks general hygiene: HTTPS everywhere, no HTTP resources on HTTPS pages ("mixed content"), no errors in the console, no deprecated browser APIs, and images shown at their correct proportions.

**SEO** checks the technical basics that help search engines: a unique `<title>`, a `<meta name="description">`, links that are real `<a href>` elements, readable font sizes, tap targets large enough on mobile, and a `robots.txt` that doesn't block important pages.

!!! mistake "Common mistake: treating 100 as \"done\""
    Automated checks find only some problems. A perfect accessibility score doesn't tell you whether your `alt` text actually describes the image, or whether the page makes sense with a screen reader; that needs a person to test it. A perfect SEO score only means the technical basics are present; it says nothing about whether the content is useful, which matters far more for ranking.

---

## What Lighthouse can't tell you

| Limitation | What to do about it |
|---|---|
| **One simulated device and network.** A score of 95 in the lab can mean a poor experience for real users on cheap phones and slow connections. | Check field data in PageSpeed Insights or the Chrome UX Report, or collect your own with the `web-vitals` library. |
| **Scores vary between runs**, often by several points, because of background activity on the machine and the network. | Run it 3–5 times and use the median. Compare runs on the same machine. |
| **Only the first page load.** It doesn't see route changes in a single-page app, interactions after loading, or slowdowns over a long session. | Use the DevTools **Performance** panel to record yourself using the app. |
| **Only pages it can reach.** Pages behind a login aren't tested by default. | Log in in DevTools before running it there, or script the login in Lighthouse CI. |
| **One URL at a time.** | Test your most important pages, such as the dashboard and the main list, not just the home page. |
| **The score can be gamed**, for example by showing an empty page quickly and loading everything later. | Treat the score as a guide, and judge by what users actually experience. |

---

## Summary

!!! takeaways "Remember"
    - Measure before optimising. Use lab tools (Lighthouse) while developing and field data (real-user monitoring) in production.
    - Lighthouse simulates a mid-range phone on a slow connection and scores performance, accessibility, best practices and SEO from 0 to 100.
    - FCP = first content, Speed Index = how fast the page fills in, LCP = main content, TBT = time the page was frozen, CLS = unexpected movement.
    - TBT (30%), LCP (25%) and CLS (25%) carry most of the performance score.
    - The Core Web Vitals are LCP, INP and CLS. Lighthouse measures TBT as the lab stand-in for INP.
    - Automated scores are a starting point: they miss real devices, interactions after load, and most accessibility problems.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Your Vue SPA has a good FCP but a terrible TBT. What is the likely cause?

    ??? success "Show answer"
        A large JavaScript bundle being parsed and run on the main thread after the first paint. Fixes: code-split routes, lazy-load heavy components, remove unused libraries.

!!! quiz "Question 2"
    What causes CLS, and how do you prevent it for images?

    ??? success "Show answer"
        Elements shifting after they first render, often images or ads loading without reserved space. Set `width` and `height` (or `aspect-ratio`) on images so the browser reserves the space.

!!! quiz "Question 3"
    Lighthouse gives your app 98 for performance, but students on phones say it's slow. How can both be true?

    ??? success "Show answer"
        Lighthouse tested one page load under one simulated setup, probably the home page on your fast laptop. Students may be on slower phones and networks, on pages after login, or interacting after the first load. Check field data (PageSpeed Insights or the `web-vitals` library) and profile the slow pages with the DevTools Performance panel.
