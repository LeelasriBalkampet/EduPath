import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/contrib/mhchem";

// Preserve Markdown code spans and fenced examples. Convert alternate AI
// LaTeX delimiters before Markdown consumes their backslashes.
const protectedCode = /(^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\2[ \t]*(?:\n|$)|(?![\s\S])))|(`+)(?!`)[\s\S]*?\3(?!`)/gm;
const hasMath = /\\[A-Za-z]+|(?:[_^]\s*\{?[\w-])|(?:[=±→]\s*\S)/;

function normalizeProse(text) {
  const block = body => "\n\n$$\n" + body.trim() + "\n$$\n\n";
  return text
    .replace(/(?<!\\)\\\[([\s\S]*?)(?<!\\)\\\]/g, (_, body) => block(body))
    // Recover standalone [ ... ] blocks only when they actually look like math.
    .replace(/^ {0,3}\[[ \t]*\n([\s\S]*?)\n[ \t]*\][ \t]*$/gm,
      (match, body) => hasMath.test(body) ? block(body) : match)
    .replace(/(?<!\\)\\\(([^\n]*?)(?<!\\)\\\)/g, (_, body) => "$" + body.trim() + "$");
}

export function normalizeStudyMath(content) {
  const source = String(content ?? "").replace(/\r\n/g, "\n");
  let output = "", last = 0;
  for (const match of source.matchAll(protectedCode)) {
    output += normalizeProse(source.slice(last, match.index)) + match[0];
    last = match.index + match[0].length;
  }
  return output + normalizeProse(source.slice(last));
}

export const studyRemarkPlugins = [remarkGfm, remarkMath];
export const studyRehypePlugins = [[rehypeKatex, { trust: false, maxExpand: 500, maxSize: 20, strict: "ignore" }]];
