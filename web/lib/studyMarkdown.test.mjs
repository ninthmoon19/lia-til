// Run with `npm test` (node --test; Node strips the TypeScript types itself).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dropLeadingTitle, formatMins, parseInline, parseStudyMarkdown, safeHref, tableCells, topicCode } from "./studyMarkdown.ts";

const kinds = (blocks) => blocks.map((b) => b.t);

test("headings, paragraphs, rules and code blocks", () => {
  const blocks = parseStudyMarkdown("# Title\n\nFirst line\nsecond line.\n\n---\n\n```python\ndef f():\n    return 1\n```\n\n## Next");
  assert.deepEqual(kinds(blocks), ["heading", "para", "rule", "code", "heading"]);
  assert.equal(blocks[1].text, "First line second line.");
  assert.deepEqual(blocks[3], { t: "code", lang: "python", code: "def f():\n    return 1" });
  assert.equal(blocks[4].level, 2);
});

test("a code block keeps markdown-looking lines as code", () => {
  const [code] = parseStudyMarkdown("```\n# not a heading\n- not a list\n| not | a table |\n```");
  assert.equal(code.code, "# not a heading\n- not a list\n| not | a table |");
});

test("tables keep pipes that sit inside code spans", () => {
  const [table] = parseStudyMarkdown("| # | Operation | Why |\n|---|---|---|\n| 1 | `a | b` | x |\n| 2 | `x in a_list` | |");
  assert.deepEqual(table.header, ["#", "Operation", "Why"]);
  assert.deepEqual(table.rows, [["1", "`a | b`", "x"], ["2", "`x in a_list`", ""]]);
  assert.deepEqual(tableCells("| a | b |"), ["a", "b"]);
});

test("lists: ordered, bulleted, checkboxes and nesting", () => {
  const blocks = parseStudyMarkdown("1. one\n2. two\n   - inner a\n   - inner b\n3. three\n\n- [ ] todo\n- [x] done\n- plain");
  assert.deepEqual(kinds(blocks), ["list", "list"]);
  const [ol, ul] = blocks;
  assert.equal(ol.ordered, true);
  assert.deepEqual(ol.items.map((i) => i.text), ["one", "two", "three"]);
  assert.deepEqual(ol.items[1].children[0].items.map((i) => i.text), ["inner a", "inner b"]);
  assert.deepEqual(ul.items.map((i) => i.checked), [false, true, null]);
});

test("a list whose items are separated by blank lines stays one list", () => {
  const [list, para] = parseStudyMarkdown("- a\n\n- b\n\nAfter.");
  assert.equal(list.items.length, 2);
  assert.equal(para.text, "After.");
});

test("quotes hold blocks of their own", () => {
  const [quote] = parseStudyMarkdown("> **Serves:** Week 1\n> **Time:** 2 h\n>\n> - a point");
  assert.equal(quote.t, "quote");
  assert.deepEqual(kinds(quote.blocks), ["para", "list"]);
});

test("details fold their content and read the summary", () => {
  const md = "<details><summary>👉 Open after answering</summary>\n\n**B.**\n\n- A. ❌ no\n- B. ✅ yes\n\n</details>\n\nAfter.";
  const [details, after] = parseStudyMarkdown(md);
  assert.equal(details.summary, "👉 Open after answering");
  assert.deepEqual(kinds(details.blocks), ["para", "list"]);
  assert.equal(after.text, "After.");
});

test("details may nest, and an unclosed one swallows the rest instead of leaking tags", () => {
  const [outer] = parseStudyMarkdown("<details>\n<summary>Outer</summary>\n\n<details><summary>Inner</summary>\n\nDeep.\n\n</details>\n\n</details>");
  assert.equal(outer.summary, "Outer");
  assert.equal(outer.blocks[0].summary, "Inner");
  const [open] = parseStudyMarkdown("<details><summary>S</summary>\n\nBody");
  assert.equal(open.blocks[0].text, "Body");
});

test("inline: code, bold, italic, links, and nesting", () => {
  assert.deepEqual(parseInline("a `x*y` b"), [
    { t: "text", text: "a " },
    { t: "code", text: "x*y" },
    { t: "text", text: " b" },
  ]);
  assert.deepEqual(parseInline("**`set`** (集合)"), [
    { t: "bold", children: [{ t: "code", text: "set" }] },
    { t: "text", text: " (集合)" },
  ]);
  assert.deepEqual(parseInline("know *which* tool"), [
    { t: "text", text: "know " },
    { t: "italic", children: [{ t: "text", text: "which" }] },
    { t: "text", text: " tool" },
  ]);
  assert.deepEqual(parseInline("2 * n and 3 * m"), [{ t: "text", text: "2 * n and 3 * m" }]);
  assert.deepEqual(parseInline("[wiki](https://wiki.python.org/moin/TimeComplexity)")[0].href, "https://wiki.python.org/moin/TimeComplexity");
});

test("unsafe link targets become plain text", () => {
  assert.equal(safeHref("javascript:alert(1)"), null);
  assert.equal(safeHref("//evil.example"), null);
  assert.equal(safeHref("data:text/html,x"), null);
  assert.equal(safeHref("/private/launch-path"), "/private/launch-path");
  assert.equal(safeHref("#part-3"), "#part-3");
  assert.deepEqual(parseInline("[x](javascript:alert(1))")[0], { t: "text", text: "x" });
});

test("raw HTML is never turned into structure", () => {
  const blocks = parseStudyMarkdown('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">');
  assert.deepEqual(kinds(blocks), ["para", "para"]);
  assert.equal(blocks[0].text, "<script>alert(1)</script>");
});

test("helpers", () => {
  assert.deepEqual(kinds(dropLeadingTitle(parseStudyMarkdown("# T\n\nBody"))), ["para"]);
  assert.deepEqual(kinds(dropLeadingTitle(parseStudyMarkdown("## T\n\nBody"))), ["heading", "para"]);
  assert.equal(topicCode(3), "T03");
  assert.equal(formatMins(135), "2 h 15 min");
  assert.equal(formatMins(60), "1 h");
  assert.equal(formatMins(45), "45 min");
  assert.equal(formatMins(0), "");
});

test("the sample topic fixture parses into the expected shape", () => {
  const md = readFileSync(new URL("./studyMarkdown.fixture.md", import.meta.url), "utf8");
  const blocks = dropLeadingTitle(parseStudyMarkdown(md));
  const count = (t) => blocks.filter((b) => b.t === t).length;
  assert.equal(blocks[0].t, "quote");
  assert.equal(count("details"), 2);
  assert.equal(count("table"), 1);
  assert.equal(count("code"), 1);
  assert.ok(blocks.every((b) => b.t !== "para" || !/<\/?(details|summary)/i.test(b.text)));
});
