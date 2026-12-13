# MAD2 Course Book

Course reference site for Modern Application Development 2, built with [MkDocs](https://www.mkdocs.org/) and [Material for MkDocs](https://squidfunk.github.io/mkdocs-material/).

## Project structure

```text
docs/
├── index.md
├── week1/
├── week2/
├── ...
└── week12/
mkdocs.yml
requirements.txt
```

Each week should contain an `index.md` overview and its topic Markdown files. Store images and other media in an `assets/` folder inside the relevant week.

## Run locally

Prerequisites: Python 3.9 or newer. Dependencies are pinned in `requirements.txt` because MkDocs 2.0 is incompatible with Material for MkDocs; don't unpin them.

```bash
python -m venv .venv
```

Activate the virtual environment:

- Windows PowerShell: `.venv\Scripts\Activate.ps1`
- macOS/Linux: `source .venv/bin/activate`

Install dependencies and start the preview server:

```bash
python -m pip install -r requirements.txt
mkdocs serve
```

Open <http://127.0.0.1:8000> in your browser. The server reloads when Markdown or configuration files change.

## Build the site

```bash
mkdocs build --strict
```

The generated site is written to `site/` and is not committed.

## Writing conventions

The course teaches **Vue 2**, so every example uses Vue 2 (CDN: `vue@2.7.16`, `vue-router@3.6.5`, `vuex@3.6.2`). Show Vue 3 only in a collapsed dropdown right below the Vue 2 code:

````markdown
```javascript
new Vue({ el: '#app', data: { count: 0 } });
```

??? vue3 "Vue 3 equivalent"
    ```javascript
    Vue.createApp({ data() { return { count: 0 } } }).mount('#app');
    ```

    - `new Vue({ el })` → `createApp(...).mount()`
````

Other building blocks (styled in `docs/stylesheets/learning.css`):

| Syntax | Use for |
|---|---|
| ``` ``` { .html .runnable title="demo.html" } ``` | A complete HTML page; adds **▶ Run** and **Open in new tab** buttons (`docs/javascripts/playground.js`) |
| `!!! objectives "What you'll learn"` | Top of each topic page |
| `!!! prereq "Before you start"` | Links to pages to read first |
| `!!! question "Start with a problem"` | A concrete problem that opens a core page, before any definitions |
| `!!! note "Optional background"` | Marks a page students can skip on a first pass (also listed in `OPTIONAL` when rebuilding week overviews) |
| `## Worked example: ...` | Runnable code with its real output (backend pages use Flask's test client) and a "What to notice" tip |
| `!!! mistake "Common mistake: ..."` | A frequent student error and its fix |
| `## Summary` + `!!! takeaways "Remember"` | The single closing section of each page; the box is collected into the week's revision sheet |
| `!!! quiz "Question 1"` + nested `??? success "Show answer"` | Self-check questions |

Name topic files `NN_topic_name.md` (two-digit number). If you rename a published page, add a redirect under `plugins → redirects` in `mkdocs.yml`.

## Adding course content

1. Add or edit Markdown files under the appropriate `docs/weekN/` folder.
2. Add new pages to the corresponding week in `mkdocs.yml`.
3. Run `mkdocs build --strict` locally.
4. Open a pull request with the content change.
