// The small markdown dialect the bootcamp study topics are written in, parsed
// into a block tree. Kept dependency-free and pure so it can be unit-tested:
// headings, paragraphs, fenced code, tables, lists (nested, ordered, checkbox),
// > quotes, --- rules, and <details><summary>…</summary>…</details> for the
// self-test's folded answers. Raw HTML is never passed through.

export type Inline =
  | { t: "text"; text: string }
  | { t: "code"; text: string }
  | { t: "bold"; children: Inline[] }
  | { t: "italic"; children: Inline[] }
  | { t: "link"; href: string; children: Inline[] };

export type ListItem = { text: string; checked: boolean | null; children: Block[] };

export type Block =
  | { t: "heading"; level: number; text: string }
  | { t: "para"; text: string }
  | { t: "code"; lang: string; code: string }
  | { t: "table"; header: string[]; rows: string[][] }
  | { t: "list"; ordered: boolean; start: number; items: ListItem[] }
  | { t: "quote"; blocks: Block[] }
  | { t: "details"; summary: string; blocks: Block[] }
  | { t: "rule" };

const INLINE = /(`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)|\*\*(?=\S)[^\n]+?(?<=\S)\*\*|\*(?=[^\s*])[^*\n]+?(?<=[^\s*])\*)/;

/** Only same-site paths, anchors and http(s) links are kept as links. */
export function safeHref(href: string): string | null {
  if (/^https?:\/\//i.test(href)) return href;
  if (/^[/#][^/\\]?/.test(href) && !href.startsWith("//")) return href;
  return null;
}

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  for (const part of text.split(INLINE)) {
    if (!part) continue;
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
      out.push({ t: "code", text: part.slice(1, -1) });
      continue;
    }
    const link = part.match(/^\[([^\]\n]+)\]\(([^)\s]+)\)$/);
    if (link) {
      const href = safeHref(link[2]);
      if (href) out.push({ t: "link", href, children: parseInline(link[1]) });
      else out.push({ t: "text", text: link[1] });
      continue;
    }
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
      out.push({ t: "bold", children: parseInline(part.slice(2, -2)) });
      continue;
    }
    if (part.length > 2 && part.startsWith("*") && part.endsWith("*") && !part.startsWith("**")) {
      out.push({ t: "italic", children: parseInline(part.slice(1, -1)) });
      continue;
    }
    out.push({ t: "text", text: part });
  }
  return out;
}

const isFence = (l: string) => /^\s*```/.test(l);
const isRow = (l: string) => /^\s*\|.*\|\s*$/.test(l);
const isSep = (l: string) => /^\s*\|?[\s:|-]*-{3,}[\s:|-]*\|?\s*$/.test(l);
const isRule = (l: string) => /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(l);
const isQuote = (l: string) => /^\s*>/.test(l);
const isDetailsOpen = (l: string) => /^\s*<details\b[^>]*>/i.test(l);
const HEADING = /^\s*(#{1,6})\s+(.*?)\s*#*\s*$/;
const ITEM = /^(\s*)(?:([-*+])|(\d{1,4})[.)])\s+(.*)$/;

const indentOf = (l: string) => (l.match(/^\s*/) as RegExpMatchArray)[0].replace(/\t/g, "    ").length;

/** Split a table row into trimmed cells, keeping `|` that sits inside a code span. */
export function tableCells(line: string): string[] {
  const body = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let cur = "";
  let inCode = false;
  for (const ch of body) {
    if (ch === "`") inCode = !inCode;
    if (ch === "|" && !inCode) {
      cells.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function startsBlock(l: string): boolean {
  return isFence(l) || isRow(l) || isRule(l) || isQuote(l) || isDetailsOpen(l) || HEADING.test(l) || ITEM.test(l);
}

function parseList(lines: string[], from: number): { block: Block; next: number } {
  const first = lines[from].match(ITEM) as RegExpMatchArray;
  const base = indentOf(lines[from]);
  const ordered = first[3] !== undefined;
  const items: ListItem[] = [];
  let i = from;
  while (i < lines.length) {
    const m = lines[i].match(ITEM);
    if (!m || indentOf(lines[i]) !== base || (m[3] !== undefined) !== ordered) break;
    let text = m[4];
    let checked: boolean | null = null;
    const box = text.match(/^\[([ xX])\]\s+(.*)$/);
    if (box) {
      checked = box[1] !== " ";
      text = box[2];
    }
    i++;
    // Everything indented deeper than this item belongs to it (blank lines included).
    const inner: string[] = [];
    while (i < lines.length) {
      if (!lines[i].trim()) {
        let j = i;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j < lines.length && indentOf(lines[j]) > base) {
          inner.push("");
          i = j;
          continue;
        }
        break;
      }
      if (indentOf(lines[i]) <= base) break;
      inner.push(lines[i]);
      i++;
    }
    // A plain indented line right under the item continues its text.
    while (inner.length && inner[0].trim() && !startsBlock(inner[0])) text += " " + (inner.shift() as string).trim();
    const strip = Math.min(...inner.filter((l) => l.trim()).map(indentOf), Infinity);
    const children = inner.length ? parseBlocks(inner.map((l) => (l.trim() ? l.slice(Math.min(strip, l.length - l.trimStart().length)) : ""))) : [];
    items.push({ text, checked, children });
    // One blank line between items of the same list doesn't end the list.
    let j = i;
    while (j < lines.length && !lines[j].trim()) j++;
    const nextItem = j < lines.length ? lines[j].match(ITEM) : null;
    if (j > i && nextItem && indentOf(lines[j]) === base && (nextItem[3] !== undefined) === ordered) i = j;
  }
  return { block: { t: "list", ordered, start: ordered ? Number(first[3]) : 1, items }, next: i };
}

export function parseBlocks(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    if (isFence(line)) {
      const lang = line.trim().slice(3).trim();
      const pad = indentOf(line);
      const code: string[] = [];
      i++;
      while (i < lines.length && !isFence(lines[i])) {
        code.push(lines[i].slice(Math.min(pad, lines[i].length - lines[i].trimStart().length)));
        i++;
      }
      i++;
      blocks.push({ t: "code", lang, code: code.join("\n") });
      continue;
    }

    if (isDetailsOpen(line)) {
      // Gather up to the matching </details>, allowing nesting.
      const raw: string[] = [];
      let depth = 0;
      while (i < lines.length) {
        const l = lines[i];
        depth += (l.match(/<details\b[^>]*>/gi) ?? []).length - (l.match(/<\/details>/gi) ?? []).length;
        raw.push(l);
        i++;
        if (depth <= 0) break;
      }
      let inner = raw.join("\n").replace(/^\s*<details\b[^>]*>/i, "");
      const close = inner.toLowerCase().lastIndexOf("</details>");
      if (close !== -1) inner = inner.slice(0, close);
      let summary = "Details";
      const sm = inner.match(/^\s*<summary>([\s\S]*?)<\/summary>/i);
      if (sm) {
        summary = sm[1].replace(/\s+/g, " ").trim() || summary;
        inner = inner.slice(sm[0].length);
      }
      blocks.push({ t: "details", summary, blocks: parseBlocks(inner.split("\n")) });
      continue;
    }

    const h = line.match(HEADING);
    if (h) {
      blocks.push({ t: "heading", level: h[1].length, text: h[2] });
      i++;
      continue;
    }

    if (isRule(line)) {
      blocks.push({ t: "rule" });
      i++;
      continue;
    }

    if (isRow(line)) {
      const raw: string[] = [];
      while (i < lines.length && isRow(lines[i])) raw.push(lines[i++]);
      const rows = raw.filter((r) => !isSep(r)).map(tableCells);
      if (rows.length) blocks.push({ t: "table", header: rows[0], rows: rows.slice(1) });
      continue;
    }

    if (isQuote(line)) {
      const inner: string[] = [];
      while (i < lines.length && isQuote(lines[i])) inner.push(lines[i++].replace(/^\s*>\s?/, ""));
      blocks.push({ t: "quote", blocks: parseBlocks(inner) });
      continue;
    }

    if (ITEM.test(line)) {
      const { block, next } = parseList(lines, i);
      blocks.push(block);
      i = next;
      continue;
    }

    const para: string[] = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim() && !startsBlock(lines[i])) para.push(lines[i++].trim());
    blocks.push({ t: "para", text: para.join(" ") });
  }
  return blocks;
}

export function parseStudyMarkdown(md: string): Block[] {
  return parseBlocks(md.replace(/\r\n?/g, "\n").split("\n"));
}

/** The page shows the topic's title itself, so a body that opens with an H1 loses it. */
export function dropLeadingTitle(blocks: Block[]): Block[] {
  return blocks.length && blocks[0].t === "heading" && blocks[0].level === 1 ? blocks.slice(1) : blocks;
}

/** "T01" from a topic's position in its week. */
export const topicCode = (n: number) => `T${String(n).padStart(2, "0")}`;

export function formatMins(mins: number): string {
  if (!mins || mins <= 0) return "";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
