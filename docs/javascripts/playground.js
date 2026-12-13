/*
 * Code playground for the MAD2 course book.
 *
 * Any fenced code block written as
 *
 *     ``` { .html .runnable }
 *     <!DOCTYPE html> ...
 *     ```
 *
 * gets a "Run" button. Clicking it renders the code in a sandboxed iframe
 * right below the block, so students can see a complete Vue 2 (CDN) page
 * working without leaving the book. Students can also open the result in a
 * new tab to edit it with the browser's dev tools.
 *
 * The iframe has no same-origin access, so the example cannot touch this site.
 */
(function () {
  "use strict";

  function codeOf(block) {
    var code = block.querySelector("code");
    return code ? code.innerText : "";
  }

  function enhance(block) {
    if (block.dataset.mad2Run) return;
    block.dataset.mad2Run = "1";

    var bar = document.createElement("div");
    bar.className = "mad2-run-bar";

    var run = document.createElement("button");
    run.type = "button";
    run.textContent = "▶ Run this example";

    var tab = document.createElement("button");
    tab.type = "button";
    tab.className = "secondary";
    tab.textContent = "Open in new tab";

    var hint = document.createElement("span");
    hint.className = "mad2-run-hint";
    hint.textContent = "Tip: copy it into an .html file and open it in your browser to experiment.";

    bar.appendChild(run);
    bar.appendChild(tab);
    bar.appendChild(hint);
    block.insertAdjacentElement("afterend", bar);

    var frame = null;
    run.addEventListener("click", function () {
      if (frame) {
        frame.remove();
        frame = null;
        run.textContent = "▶ Run this example";
        return;
      }
      frame = document.createElement("iframe");
      frame.className = "mad2-run-output";
      frame.title = "Example output";
      frame.setAttribute("sandbox", "allow-scripts allow-forms allow-modals allow-popups");
      frame.srcdoc = codeOf(block);
      bar.insertAdjacentElement("afterend", frame);
      run.textContent = "■ Hide output";
    });

    tab.addEventListener("click", function () {
      var blob = new Blob([codeOf(block)], { type: "text/html" });
      window.open(URL.createObjectURL(blob), "_blank", "noopener");
    });
  }

  function init() {
    document.querySelectorAll(".runnable").forEach(function (el) {
      // The class can land on the wrapper div or on the <pre>; normalise to the wrapper.
      var block = el.closest(".highlight") || el;
      enhance(block);
    });
  }

  // Material's instant navigation swaps pages without a full reload;
  // document$ fires on every page change.
  if (window.document$ && typeof window.document$.subscribe === "function") {
    window.document$.subscribe(init);
  } else {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
