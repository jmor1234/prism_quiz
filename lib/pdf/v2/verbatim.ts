// lib/pdf/v2/verbatim.ts
//
// The verbatim oracle for fromMarkdown.ts: every text unit of the source
// markdown must appear in the rendered text, once, in source order.
// generate.ts runs it on the final paginated pages of every PDF and refuses
// to print on any miss; scripts/check-verbatim.ts is a CLI over it.
//
// Independent of the converter: it parses the markdown and extracts the
// units itself, and never asks fromMarkdown.ts what it recognized. Where it
// has to agree with the converter (designed tables, pattern headings) it
// applies the documented rule below with its own code.
//
// A unit is one paragraph, heading, table cell, raw HTML block, code block,
// link reference definition or footnote paragraph (paragraphs inside list
// items and quotes are units of their own). Each unit must appear as one
// CONTIGUOUS run of tokens. Tokens ignore case, punctuation at token edges
// and markup boundaries. Elements marked data-chrome (text the renderer
// made up: labels, notes, legend, running headers and footers, page
// numbers, cover and contents pages, repeated table headers) are removed
// before tokenizing.
//
// Order: units are claimed in source order, each after the previous one.
// Duplication: no unit's run may appear in the rendered text more times than
// it appears in the source text.
//
// The only allowed differences, all listed here:
//  - An H1 "# Personalized Health Report: <Name>" as the first node feeds the
//    cover page and is not checked. Any other H1 is.
//  - The header row of a DESIGNED table is not checked (the design replaces
//    it with its own layout). Designed tables are top-level tables whose
//    header is either (a) exactly three cells, each naming exactly one of
//    test|marker|name, result|value, range|reference (whole words), with no
//    row wider than three cells, or (b) first cell "Diagnostic(s)" or
//    "Supplement(s)", at least two cells, and either exactly one body row
//    or more body rows with a second cell naming "Provider". Every other
//    table's header row is checked.
//  - Pattern bullets: consecutive top-level lists under a pattern heading
//    form one group whose units may be claimed in any order within the
//    group's span (the design sorts bullets into two columns). A pattern
//    heading is any heading inside Assessment (after a heading containing
//    "Assessment Findings" or "Previous Diagnostics", before one naming a
//    later section: Precision Diagnostics, Diet (and|&) Lifestyle,
//    Supplement Recommendations, Conclusion, Scientific References) other
//    than those keyword headings, "Key Patterns", and "How these patterns
//    connect". A list item's first paragraph in such a group (when it is
//    the item's only child) may render cut into clauses: it is cut at `;`,
//    ". " and a `,` that ends a whole rating clause, found in its own text outside parentheses (text inside
//    bold, emphasis, links or code is never cut, except that a paragraph
//    that is entirely one bold or emphasis run is cut inside it, and a run
//    of text that contains an escape or an HTML entity is never cut). A clause that
//    is a 0-5 symptom rating ("<label> [:] [rated|rating] N/5 | N of 5 | N
//    out of 5 | (N) | (N/5) | (rated N)", or "<label> rated N"), whose label
//    holds no score of its own, does not start with a digit, and holds no
//    decimal, number with a unit or count word, renders as its label
//    followed by "N/5"; each run of other clauses renders as one contiguous
//    run. Each piece is claimed on its own after the group's start (their
//    order is free), and a bullet counts where its pieces or its whole text
//    end first. Pieces are checked for duplication like whole units.
//  - A fenced code block with the language "mermaid" (a flowchart) may
//    render as its drawing: its labels (each node's bracketed label, the last
//    definition of an id winning, and each |edge label|) must then fill one
//    contiguous run of the rendered text after the previous unit, in any
//    order, with nothing else between them. Or it renders as its source, like
//    any code block.

import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import type { Paragraph, Root, RootContent, Table } from "mdast";

// ---------------------------------------------------------------------------
// Source units
// ---------------------------------------------------------------------------

type Pos = { position?: { start: { offset?: number; line?: number }; end: { offset?: number } } };

// Inline nodes the renderer emits as bare text (no element around them), so
// their text joins the neighbouring text with no gap.
const GLUED = new Set(["text", "html", "image", "imageReference", "linkReference", "footnoteReference"]);

function makeTextOf(source: string) {
  const raw = (n: Pos) => source.slice(n.position?.start.offset ?? 0, n.position?.end.offset ?? 0);
  const textOf = (node: unknown): string => {
    const n = node as { type?: string; value?: string; alt?: string; children?: { type?: string }[] };
    if (n.type === "text" || n.type === "inlineCode" || n.type === "html") return n.value ?? "";
    if (n.type === "image" || n.type === "imageReference") return n.alt ?? "";
    // Reference links and footnote calls render as their literal source.
    if (n.type === "linkReference" || n.type === "footnoteReference" || n.type === "definition") return raw(n as Pos);
    if (n.type === "break") return " ";
    let out = "";
    let prevGlued = false;
    for (const c of n.children ?? []) {
      const glued = GLUED.has(c.type ?? "");
      out += (out && !(prevGlued && glued) ? " " : "") + textOf(c);
      prevGlued = glued;
    }
    return out;
  };
  return textOf;
}

interface Unit {
  kind: string;
  line: number;
  text: string;
  /** Pattern bullet group this unit belongs to, if any. */
  group?: number;
  /** A pattern bullet's only paragraph, cut into clauses (plain text):
   *  may render as rating rows and text runs. */
  clauses?: string[];
  /** A mermaid block's labels: may render as its drawing. */
  labels?: string[];
}

const ASSESSMENT = /assessment findings|previous diagnostics/i;
const LATER = /precision diagnostics|diet\s*(&|and)?\s*lifestyle|supplement recommendations|^conclusion\b|scientific references|^references$/i;
const NOT_PATTERN = /^key patterns$|how (these|your|it) (patterns? )?connect/i;
const MARKER_ROLES = [/\b(test|marker|name)\b/i, /\b(result|value)\b/i, /\b(range|reference)\b/i];

function isDesignedTable(t: Table, cellText: (c: unknown) => string): boolean {
  const [head, ...body] = t.children;
  const h = head.children.map((c) => cellText(c).replace(/\s+/g, " ").trim());
  if (h.length === 3 && body.every((r) => r.children.length <= 3)) {
    const roles = h.map((cell) => MARKER_ROLES.map((re) => re.test(cell)));
    const own = roles.map((r) => (r.filter(Boolean).length === 1 ? r.indexOf(true) : -1));
    if (!own.includes(-1) && new Set(own).size === 3) return true;
  }
  return /^(diagnostic|supplement)s?$/i.test(h[0] ?? "") && h.length >= 2 && (body.length === 1 || (body.length > 1 && /\bprovider\b/i.test(h[1] ?? "")));
}

function collectUnits(root: Root, source: string): Unit[] {
  const textOf = makeTextOf(source);
  const out: Unit[] = [];
  const lineOf = (n: Pos) => n.position?.start.line ?? 0;

  // The plain-text clauses of a pattern bullet's paragraph (rule above).
  function clauses(p: Paragraph): string[] {
    const only = p.children.length === 1 ? p.children[0] : null;
    const kids = only && (only.type === "strong" || only.type === "emphasis") ? only.children : p.children;
    const out = [""];
    let depth = 0;
    for (const k of kids) {
      const s = k.position?.start.offset;
      const e = k.position?.end.offset;
      if (k.type !== "text" || s === undefined || e === undefined || source.slice(s, e) !== k.value) {
        out[out.length - 1] += textOf(k);
        continue;
      }
      const v = k.value;
      for (let i = 0; i < v.length; i++) {
        const ch = v[i];
        if (ch === "(") depth += 1;
        if (ch === ")") depth = Math.max(0, depth - 1);
        // A comma ends a clause only after a whole rating ("Hyper-aware,
        // jittery or restless rated 4/5" is one clause).
        const comma = ch === "," && ratingIn(out[out.length - 1]) !== null;
        const cut = depth === 0 && (ch === ";" || comma || (ch === "." && i + 1 < v.length && /\s/.test(v[i + 1])));
        // A clause keeps its separator: a text run is tokenized as one
        // string, so "2,000-2,400" stays one token.
        out[out.length - 1] += ch;
        if (cut) out.push("");
      }
    }
    return out.filter((c) => c.trim());
  }

  function visit(node: RootContent, group?: number, bullets = false) {
    switch (node.type) {
      case "paragraph":
      case "heading":
      case "html":
      case "definition":
        out.push({ kind: node.type, line: lineOf(node), text: textOf(node), group });
        return;
      case "code":
        out.push({ kind: "code", line: lineOf(node), text: node.value, group, ...(node.lang === "mermaid" ? { labels: flowchartLabels(node.value) } : {}) });
        return;
      case "table":
        for (const row of node.children) for (const cell of row.children) out.push({ kind: "table-cell", line: lineOf(cell), text: textOf(cell), group });
        return;
      case "listItem":
        node.children.forEach((c, i) => {
          if (bullets && i === 0 && c.type === "paragraph")
            out.push({ kind: "paragraph", line: lineOf(c), text: textOf(c), group, clauses: node.children.length === 1 ? clauses(c) : undefined });
          else visit(c as RootContent, group);
        });
        return;
      case "list":
        for (const c of node.children) visit(c, group, bullets);
        return;
      default:
        if ("children" in node) for (const c of node.children as RootContent[]) visit(c, group);
    }
  }

  const kids = root.children;
  const first = kids[0];
  const skipH1 = first?.type === "heading" && first.depth === 1 && /^personalized health report:\s*\S/i.test(textOf(first).replace(/\s+/g, " ").trim());
  let phase: "before" | "assessment" | "after" = "before";
  let inPattern = false;
  let group = 0;
  let prev: RootContent | undefined;
  for (const node of skipH1 ? kids.slice(1) : kids) {
    if (node.type === "heading") {
      const t = textOf(node).replace(/\s+/g, " ").trim();
      if (LATER.test(t)) phase = "after";
      else if (ASSESSMENT.test(t) && phase !== "after") phase = "assessment";
      inPattern = phase === "assessment" && !ASSESSMENT.test(t) && !NOT_PATTERN.test(t);
      visit(node);
    } else if (node.type === "list" && inPattern) {
      if (prev?.type !== "list") group += 1;
      visit(node, group, true);
    } else if (node.type === "table" && isDesignedTable(node, textOf)) {
      visit({ ...node, children: node.children.slice(1) });
    } else {
      visit(node);
    }
    prev = node;
  }
  return out;
}

/** The labels a mermaid flowchart draws (rule above). */
function flowchartLabels(code: string): string[] {
  const nodeLabel = new Map<string, string>();
  const edgeLabels: string[] = [];
  for (const line of code.split(/\r?\n/).map((l) => l.trim())) {
    if (/^(%%|flowchart\b|graph\b|classDef\b|class\b|style\b|linkStyle\b)/.test(line)) continue;
    for (const m of line.matchAll(/([A-Za-z]\w*)\s*[[(]\s*(?:"([^"]*)"|([^\])"]*))\s*[\])]/g)) nodeLabel.set(m[1], (m[2] ?? m[3] ?? "").trim());
    for (const m of line.matchAll(/\|\s*"?([^|"]*?)"?\s*\|/g)) edgeLabels.push(m[1].trim());
  }
  return [...nodeLabel.values(), ...edgeLabels].filter((l) => l.length);
}

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

function stripPunctuation(token: string): string {
  let t = token.replace(/^[([{"'“‘,;:!?)\]}]+/, "");
  while (t.length) {
    const last = t[t.length - 1];
    if (last === "." && /\d/.test(t[t.length - 2] ?? "")) break; // decimal point
    if (/[)\]}"'”’,;:!?.]/.test(last)) {
      t = t.slice(0, -1);
      continue;
    }
    break;
  }
  return t;
}

export function tokenize(text: string): string[] {
  return text.toLowerCase().split(/\s+/).map(stripPunctuation).filter(Boolean);
}

const TAG = /<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;

/** Removes every element carrying a data-chrome attribute, with its content. */
function stripChrome(html: string): string {
  let out = "";
  let last = 0;
  let depth = 0;
  let tag = "";
  for (const m of html.matchAll(TAG)) {
    const [whole, close, name, attrs] = m;
    const lower = name.toLowerCase();
    if (depth === 0) {
      if (!close && /\sdata-chrome\b/.test(attrs)) {
        out += html.slice(last, m.index);
        tag = lower;
        depth = 1;
        if (attrs.trim().endsWith("/")) {
          depth = 0;
          last = m.index + whole.length;
        }
      }
    } else if (lower === tag) {
      if (close) depth -= 1;
      else if (!attrs.trim().endsWith("/")) depth += 1;
      if (depth === 0) last = m.index + whole.length;
    }
  }
  return out + (depth === 0 ? html.slice(last) : "");
}

export function htmlToText(html: string): string {
  return stripChrome(html.replace(/<head[\s>][\s\S]*?<\/head>/i, " "))
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(TAG, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&middot;/g, "·")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

// A 0-5 symptom rating clause (rule above): group 1 is the label, the
// score is whichever of groups 2-4 matched.
const RATED = String.raw`(?:rated|rating)\s+`;
const OF5 = String.raw`\s*(?:\/|out\s+of|of)\s*5`;
const RATING = new RegExp(
  String.raw`^(.*?[a-z].*?)(?:\s*:\s*|\s+)(?:\(\s*(?:${RATED})?([0-5])(?:${OF5})?\s*\)|(?:${RATED})?([0-5])${OF5}|${RATED}\(?([0-5])\)?)$`,
  "i"
);
// A label holding a score of its own is not one rating, nor is a count or
// a measurement.
const SCORED = /\([0-5](?:\s*\/\s*5)?\)|\b[0-5]\s*\/\s*5\b|\b(?:rated|rating)\s+\(?[0-5]\b/i;
const COUNTED = /^\d|\d\.\d|\d\s*(?:mg|mcg|µg|ug|ng|pg|g|iu|u|ml|l|mmol|nmol|%)(?![a-z])|\b(?:per|times|episodes?|courses?|children|pregnanc\w*|miscarriages?|drinks?|number of|count)\b/i;

/** The rating a clause is (rule above), or null. */
function ratingIn(clause: string): { label: string; score: string } | null {
  const t = clause.replace(/\s+/g, " ").trim().replace(/[;,.]$/, "").trim();
  const m = t.match(RATING);
  if (!m) return null;
  const label = m[1].trim();
  return SCORED.test(label) || COUNTED.test(label) ? null : { label, score: m[2] ?? m[3] ?? m[4] };
}

/** Expected token runs of a bullet cut into clauses, or null when no clause
 *  is a rating (then the bullet must appear whole). */
function ratingRuns(clauses: string[]): string[][] | null {
  const runs: string[][] = [];
  let text = "";
  let rated = false;
  const flush = () => {
    const tokens = tokenize(text);
    if (tokens.length) runs.push(tokens);
    text = "";
  };
  for (const c of clauses) {
    const r = ratingIn(c);
    if (!r) {
      text += c;
      continue;
    }
    flush();
    rated = true;
    runs.push([...tokenize(r.label), `${r.score}/5`]);
  }
  flush();
  return rated ? runs : null;
}

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

export interface Miss {
  kind: string;
  line: number;
  text: string;
}

function indexTokens(tokens: string[]): Map<string, number[]> {
  const positions = new Map<string, number[]>();
  tokens.forEach((t, i) => {
    const list = positions.get(t);
    if (list) list.push(i);
    else positions.set(t, [i]);
  });
  return positions;
}

/** Non-overlapping occurrences of `run` in `tokens`. */
function countRuns(tokens: string[], positions: Map<string, number[]>, run: string[]): number {
  let n = 0;
  let next = 0;
  for (const i of positions.get(run[0]) ?? []) {
    if (i < next) continue;
    let ok = i + run.length <= tokens.length;
    for (let j = 1; ok && j < run.length; j++) ok = tokens[i + j] === run[j];
    if (ok) {
      n += 1;
      next = i + run.length;
    }
  }
  return n;
}

/** Checks every unit of `markdown` against the rendered `html`. */
export function checkVerbatim(markdown: string, html: string): { units: number; misses: Miss[] } {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(markdown) as Root;
  const units = collectUnits(tree, markdown)
    .map((u) => ({ ...u, tokens: tokenize(u.text) }))
    .filter((u) => u.tokens.length);

  const rendered = tokenize(htmlToText(html));
  const positions = indexTokens(rendered);
  const claimed = new Uint8Array(rendered.length);

  // The first unclaimed contiguous occurrence of `run` at or after `from`.
  const find = (run: string[], from: number): number => {
    for (const start of positions.get(run[0]) ?? []) {
      if (start < from) continue;
      let ok = start + run.length <= rendered.length;
      for (let j = 0; ok && j < run.length; j++) ok = rendered[start + j] === run[j] && !claimed[start + j];
      if (ok) return start;
    }
    return -1;
  };

  // A drawing's label runs laid end to end, in any order, from the first
  // position at or after `from` where that works.
  const tileLabels = (runs: string[][], from: number): { spans: [number, number][]; runs: string[][]; end: number } | null => {
    if (!runs.length) return null;
    const matchesAt = (run: string[], q: number) => run.every((t, k) => rendered[q + k] === t && !claimed[q + k]);
    const starts = [...new Set(runs.flatMap((r) => (positions.get(r[0]) ?? []).filter((p) => p >= from)))].sort((a, b) => a - b);
    for (const s of starts) {
      const left = [...runs];
      const spans: [number, number][] = [];
      let q = s;
      while (left.length) {
        let best = -1;
        left.forEach((r, k) => {
          if (matchesAt(r, q) && (best < 0 || r.length > left[best].length)) best = k;
        });
        if (best < 0) break;
        spans.push([q, q + left[best].length]);
        q += left[best].length;
        left.splice(best, 1);
      }
      if (!left.length) return { spans, runs, end: q };
    }
    return null;
  };

  const misses: Miss[] = [];
  const miss = (u: Unit, kind = u.kind) => misses.push({ kind, line: u.line, text: u.text.replace(/\s+/g, " ").trim() });
  // How each placed unit appears in the rendered text: its whole run, or
  // the runs of its pieces.
  const placedAs = new Map<(typeof units)[number], string[][]>();

  let cursor = 0;
  for (let k = 0; k < units.length; ) {
    const g = units[k].group;
    let end = k + 1;
    if (g !== undefined) while (end < units.length && units[end].group === g) end += 1;
    const batch = units.slice(k, end);
    if (g !== undefined) batch.sort((a, b) => b.tokens.length - a.tokens.length);
    const start = cursor;
    for (const u of batch) {
      const from = g === undefined ? cursor : start;
      const drawing = u.labels ? tileLabels(u.labels.map(tokenize).filter((r) => r.length), from) : null;
      if (drawing) {
        for (const [i, j] of drawing.spans) claimed.fill(1, i, j);
        cursor = Math.max(cursor, drawing.end);
        placedAs.set(u, drawing.runs);
        continue;
      }
      const at = find(u.tokens, from);
      // A bullet that may render cut into pieces is placed where its pieces
      // or its whole text first ends, whichever is earlier: its whole text
      // can also occur later inside a longer bullet ("Constipation: rated 3"
      // inside "Constipation: rated 3 (0, 0, 2, 0 ...)").
      const runs = u.clauses ? ratingRuns(u.clauses) : null;
      // Place the pieces tentatively (claimed so two pieces never share
      // tokens), then release them until the choice is made.
      const placed: [number, number][] = [];
      for (const run of runs ?? []) {
        const i = find(run, from);
        if (i < 0) break;
        placed.push([i, i + run.length]);
        claimed.fill(1, i, i + run.length);
      }
      for (const [i, j] of placed) claimed.fill(0, i, j);
      const pieces = runs && placed.length === runs.length ? placed : null;
      const piecesEnd = pieces ? Math.max(...pieces.map(([, j]) => j)) : Infinity;
      if (at >= 0 && at + u.tokens.length <= piecesEnd) {
        claimed.fill(1, at, at + u.tokens.length);
        cursor = Math.max(cursor, at + u.tokens.length);
        placedAs.set(u, [u.tokens]);
        continue;
      }
      if (!pieces) {
        miss(u);
        continue;
      }
      for (const [i, j] of pieces) claimed.fill(1, i, j);
      cursor = Math.max(cursor, piecesEnd);
      placedAs.set(u, runs ?? []);
    }
    k = end;
  }

  // No run may appear in the rendered text more often than the source, as
  // rendered (each unit whole or as its pieces), accounts for.
  const expected = units.flatMap((u) => (placedAs.get(u) ?? [u.tokens]).flat());
  const expectedPositions = indexTokens(expected);
  for (const [u, runs] of placedAs) {
    if (runs.some((run) => countRuns(rendered, positions, run) > countRuns(expected, expectedPositions, run))) miss(u, "duplicated");
  }

  misses.sort((a, b) => a.line - b.line);
  return { units: units.length, misses };
}
