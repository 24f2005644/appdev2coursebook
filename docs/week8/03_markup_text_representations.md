# Markup and text representations

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Describe HTML's role and its "living standard".
    - Explain HTML's limits for data exchange and authoring.
    - Compare lightweight markup languages: Markdown, reStructuredText, AsciiDoc.
    - Explain text-to-output pipelines (Pandoc, static site generators) and literate programming.

!!! question "Start with a problem"
    Course descriptions are stored as HTML in the database. An admin pastes text from Word and breaks the layout of the whole page. Storing plain text instead loses all the formatting.

    Markup languages such as Markdown sit between the two.

---

## HTML

**HTML** describes the **structure** of a document: this is a heading, this is a paragraph, this is a list, this is a link. The browser decides how to draw it, guided by CSS.

### A living standard

HTML no longer has numbered versions (HTML 4, XHTML, HTML5). Since 2019 it has been a single **living standard**, maintained by the WHATWG with the browser makers and updated continuously, without breaking old pages. You can read it at [html.spec.whatwg.org](https://html.spec.whatwg.org). Recent additions include the `<dialog>` element and the `popover` attribute.

### Structure, style and behaviour

| Layer | Language | Says |
|---|---|---|
| Structure | HTML | *What* the content is |
| Presentation | CSS | *How* it looks |
| Behaviour | JavaScript | *What it does* when you interact |

**Semantic HTML** chooses elements for their meaning, not their look:

```html
<!-- Looks right, but means nothing -->
<div class="big-bold-text">Welcome to the course</div>
<div class="clickable" onclick="submit()">Submit</div>

<!-- Says what each thing is -->
<h1>Welcome to the course</h1>
<button type="submit">Submit</button>
```

The second version is announced correctly by screen readers, works with the keyboard, is understood by search engines, and can be completely restyled by changing only the CSS.

### Your own elements: Web Components

Browsers also let you define new HTML elements, such as `<user-avatar name="Asha">`, with three built-in features: **custom elements** (`customElements.define()`), the **shadow DOM** (styles inside the element don't leak in or out) and **`<template>`** (reusable HTML fragments). They work in any page, with or without a framework, and Vue can package its components as custom elements when needed.

---

## Where HTML falls short

**Exchanging data.** HTML is built for people to read. A program that wants a student's GPA from an HTML table must pick through the tags (**scraping**), and it breaks whenever the layout changes. Formats built for data, such as JSON, say exactly what each value is:

```html
<tr><td>Asha</td><td>8.7</td></tr>
```

```json
{ "name": "Asha", "gpa": 8.7 }
```

**3D and immersive content.** HTML and CSS lay out flat documents. 3D scenes, games and VR use separate technologies drawn into a `<canvas>`: WebGL and WebGPU for graphics, libraries such as Three.js, and WebXR for headsets.

**Writing long content.** Writing an article or course notes as raw HTML means typing and reading tags around every paragraph, list item and bold word. That overhead is why lightweight markup languages exist.

---

## Lightweight markup languages

A **lightweight markup language** is plain text with a few readable symbols for formatting, which a program converts to HTML or other formats. The idea is that the source should already look like the result.

### Markdown

Created by John Gruber in 2004, Markdown is by far the most widely used. This course book is written in it.

````markdown
## Getting started

Install the package with `pip install flask`.

- **Bold**, *italic* and [a link](https://flask.palletsprojects.com)
- A list item

```python
print("Code blocks keep their formatting")
```

> A quotation
````

You see Markdown in README files and GitHub issues, Jupyter notebooks, Stack Overflow, Discord and Slack, and documentation tools such as MkDocs and Docusaurus.

Gruber's original description left many details open, so different tools interpreted it differently. **CommonMark** is a precise specification that most tools now follow. **GitHub Flavored Markdown** builds on it with tables, task lists (`- [x]`) and strikethrough, and **MDX** lets you use React components inside Markdown.

### reStructuredText and AsciiDoc

Two more powerful alternatives, mostly for large technical documents:

- **reStructuredText (RST)** is used for Python's official documentation with the **Sphinx** tool. It has built-in "directives" for notes, warnings and tables of contents, and is stricter than Markdown, but its underlined headings are less natural to type.
- **AsciiDoc** is used for books (including some O'Reilly titles) and the Git documentation. It handles cross-references, indexes and complex tables well.

The same content in each:

| HTML | Markdown | reStructuredText | AsciiDoc |
|---|---|---|---|
| `<h2>Getting started</h2>` | `## Getting started` | `Getting started` underlined with `---` | `== Getting started` |
| Code: `<code>` tags | Code: one backtick each side | Code: two backticks each side | Code: one backtick each side |

Markdown is the easiest for simple content; RST and AsciiDoc pay off for large, heavily cross-referenced documentation.

---

## Worked example: Markdown for user content

Back to the opening problem. Store descriptions as **Markdown**, and convert to HTML when displaying them. Admins get headings, bold text and lists, and pasted Word formatting can't break the page.

One catch: Markdown converters pass any HTML in the text straight through, so a `<script>` typed into a description would run on every visitor's page (stored XSS, from [Frontend security](../week12/02_frontend_security.md)). Escape HTML first:

``` { .python title="render_md.py" }
import html
import markdown

def render(text):
    safe = html.escape(text, quote=False)     # any HTML the user typed becomes plain text
    return markdown.markdown(safe)            # then Markdown -> HTML

print(render("**Prerequisites:** Python and *basic* SQL.\n\n- Week 1\n- Week 2"))
print(render("Nice course! <script>steal(document.cookie)</script>"))
```

Install the library with `pip install markdown`, then run `python render_md.py`.

**Output:**

```text
<p><strong>Prerequisites:</strong> Python and <em>basic</em> SQL.</p>
<ul>
<li>Week 1</li>
<li>Week 2</li>
</ul>
<p>Nice course! &lt;script&gt;steal(document.cookie)&lt;/script&gt;</p>
```

!!! tip "What to notice"
    - The Markdown formatting became real HTML tags.
    - The `<script>` tag became harmless text (`&lt;script&gt;`), shown on the page but never run.
    - Escaping doesn't stop a Markdown link such as `[click](javascript:...)`. If users can add links, also pass the HTML through a sanitiser that allows only safe tags and URLs, such as **nh3** in Python or **DOMPurify** in the browser.

---

## Why plain text?

**It lasts.** Old word-processor files can need the original program to open; a `.txt` or `.md` file opens in any editor on any system, and will decades from now.

**It works with your tools.** `git diff` shows exactly which lines changed; `grep` searches thousands of files at once. For a Word file, Git just sees a changed binary blob.

```diff
- The function returns an integer.
+ The function returns a float.
```

**It's small.** There are no embedded fonts or layout data, just the text.

**It handles every language.** Early computers used **ASCII**, 128 characters covering basic English. **Unicode** now assigns a number to over 150,000 characters from the world's writing systems, and **UTF-8**, its most common encoding, is used by about 98% of websites. English letters still take one byte each in UTF-8, so old ASCII files remain valid, while a Devanagari letter such as न takes three bytes.

### The limits of plain text

- **Deeply nested or connected data doesn't fit.** A list three levels deep is already awkward in Markdown, and relationships such as "student 42 takes CS101, which is taught by professor 7" belong in JSON or a database.
- **Tools disagree on edge cases.** Unusual Markdown, such as asterisks inside words, can render differently in different converters, which matters when you move content between systems.
- **Old assumptions about text.** Some older tools assume one character is one byte, which breaks with UTF-8, and right-to-left scripts such as Arabic need extra care (the `dir` attribute in HTML).

!!! mistake "Common mistake: storing the rendered HTML instead of the source"
    If you save the HTML produced from a user's Markdown, the user can't edit their post later (you no longer have the Markdown), and any sanitising rules you improve later won't apply to old posts. Store the Markdown source, and render and sanitise it when you display it, caching the result if rendering is slow.

---

## Converting between formats

A converter first **parses** the source into a tree that represents the document's structure, independent of any format, then **writes** that tree out in the target format:

```mermaid
flowchart LR
    S["Markdown / RST / AsciiDoc"] --> P[Parser] --> T["Document tree<br/><small>heading, paragraph, bold…</small>"]
    T --> H[HTML]
    T --> D[PDF]
    T --> W[Word]
    T --> E[EPUB]
```

**Pandoc** does this for dozens of formats in both directions:

```bash
pandoc notes.md -o notes.html       # Markdown to HTML
pandoc notes.md -o notes.docx       # Markdown to Word
pandoc report.md -o report.pdf      # Markdown to PDF (needs LaTeX installed)
pandoc page.html -o page.md         # HTML back to Markdown
```

It also adds footnotes, citations and maths to Markdown, so many people write academic papers in Markdown and produce PDFs with Pandoc.

**Static site generators** such as MkDocs, Sphinx and Docusaurus run the same kind of pipeline to turn a folder of Markdown or RST files into a website. [JAMstack architecture](04_jamstack_architecture.md) covers them.

---

## When code and content mix

**Literate programming**, an idea from Donald Knuth, means writing a program as an explanation for people, with the code woven into it. **Jupyter notebooks** are its best-known form today: Markdown cells explain, code cells run, and their output (tables, charts) appears in between.

**Documentation generators** go the other way, building reference pages from comments in the code: Sphinx's autodoc for Python docstrings, JSDoc for JavaScript, Javadoc for Java.

```python
def calculate_gpa(grades: list[float]) -> float:
    """Return the mean of `grades`, rounded to 2 decimal places.

    Raises ValueError if `grades` is empty.
    """
```

**Component templates** mix markup and code in one file. A Vue single-file component keeps the template, the logic and the styles together:

```vue
<template>
  <div class="student-card" :class="{ honours: student.gpa >= 8.5 }">
    <h2>{{ student.name }}</h2>
    <li v-for="course in student.courses" :key="course.id">{{ course.title }}</li>
  </div>
</template>

<script>
export default { props: ['student'] };
</script>

<style scoped>
.honours { border-color: gold; }
</style>
```

React's **JSX** goes further, writing HTML-like tags directly inside JavaScript. Jinja2 templates in Flask do the reverse, putting small pieces of Python-like logic inside HTML. All of these rely on a compiler or template engine to turn the mixture into plain HTML and JavaScript.

---

## Summary

!!! takeaways "Remember"
    - HTML is for *displaying* documents. JSON and XML are for *exchanging data*.
    - Markdown: readable as plain text, compiles to HTML. It's what this course book is written in, built with MkDocs.
    - Plain text works well with Git diffs, search and long-term storage, but layout control is limited.
    - Vue templates also mix code and markup, in the same spirit as literate programming and doc generators.

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Why is Markdown a better format than HTML for course notes kept in Git?

    ??? success "Show answer"
        It's readable without rendering, and diffs show real content changes rather than tag noise. Tools can compile it to HTML, PDF or slides.

!!! quiz "Question 2"
    Name the tool that converts between many document formats (for example Markdown → DOCX).

    ??? success "Show answer"
        **Pandoc**.

!!! quiz "Question 3"
    You store course descriptions as Markdown and render them with `markdown.markdown(text)`. Why isn't that enough on its own?

    ??? success "Show answer"
        Markdown converters keep raw HTML, so a description containing `<script>` would run on every visitor's page. Escape or sanitise the content before (or after) converting it.
