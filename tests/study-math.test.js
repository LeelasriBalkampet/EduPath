import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import ReactMarkdown from "react-markdown";
import { renderToStaticMarkup } from "react-dom/server";
import { normalizeStudyMath, studyRemarkPlugins, studyRehypePlugins } from "../src/utils/studyMath.js";

function render(text) {
  return renderToStaticMarkup(React.createElement(ReactMarkdown, {
    remarkPlugins: studyRemarkPlugins, rehypePlugins: studyRehypePlugins, skipHtml: true
  }, normalizeStudyMath(text)));
}

test("tutor renders a balanced photosynthesis equation with subscripts and an arrow", () => {
  const equation = String.raw`\[
\boxed{6\,\text{CO}_2 + 6\,\text{H}_2\text{O} \xrightarrow{\text{light}} \text{C}_6\text{H}_{12}\text{O}_6 + 6\,\text{O}_2}
\]`;
  const html = render(equation);
  assert.match(html, /class="katex-display"/);
  assert.match(html, /<msub>/);
  assert.match(html, /<mover/);
  assert.doesNotMatch(html, /katex-error/);
});

test("plain bracket math blocks and escaped inline delimiters work in Hindi and Telugu", () => {
  const html = render(String.raw`సూత్రం: \(x^2\)

[
\frac{1}{2}
]

**हिंदी** $\\frac{3}{4}$`.replace(String.raw`\\frac`, String.raw`\frac`));
  assert.match(html, /<msup>/);
  assert.match(html, /<mfrac>/);
  assert.match(html, /సూత్రం/);
  assert.match(html, /<strong>हिंदी<\/strong>/);
  assert.doesNotMatch(html, /katex-error/);
});

test("mhchem supports chemical formula syntax", () => {
  const html=render(String.raw`$$
\ce{2H2 + O2 -> 2H2O}
$$`);
  assert.match(html, /class="katex-display"/);
  assert.match(html, /<msub>/);
  assert.doesNotMatch(html, /katex-error/);
});

test("normalization leaves code, ordinary bracket blocks, and Markdown links alone", () => {
  const literal = ["```python",String.raw`print("\\(a\\)")`,"```","",String.raw`Use `, "`"+String.raw`\(a\)`+"`", "", "[", "a list", "]", "", "[Link](https://example.com)"].join("\n");
  assert.equal(normalizeStudyMath(literal), literal);
  assert.match(render(literal), /<pre>/);
});

test("malformed equations do not throw and untrusted HTML cannot execute", () => {
  const html=render(String.raw`<script>alert(1)</script>

$$
\href{javascript:alert(1)}{bad}
$$

$x^{`);
  assert.doesNotMatch(html, /<script|href="javascript:/);
  assert.ok(html.length>0);
});
