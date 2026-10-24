// lib/pdf/v2/fromMarkdown.ts
//
// Deterministic markdown -> ReportDocument converter, copied from
// prism_reports (its clinical report design). An assessment uses only the
// generic path: its headings name none of the report's sections, so it is
// one Introduction-like section of headings, prose, lists and diagrams.
// No AI at PDF time: the markdown is parsed with a
// real markdown parser and mapped onto the fixed block vocabulary in
// schema.ts. The clinician's edits can break any structure, so nothing here
// is allowed to drop text: anything not recognized falls through to a
// generic block (fallbackHeading / preformatted / lead), never silently
// discarded. See verbatim.ts for the independent oracle that
// enforces this.
//
// Order: every node is emitted in source order, with two regroupings. A
// pattern's bullet list(s): each bullet is cut into clauses, rating clauses
// become dot rows and the other clauses go to the "what you reported" or
// "what the tests show" column (see BulletPart); any other node between
// lists flushes the bullets collected so far, so prose keeps its place. And
// the Ordering Your Labs panel and the Draw Instructions card that follows
// it sit side by side (left, then right).
//
// Body fields carry the SOURCE markdown fragment (sliced from the input by
// node position), not flattened text, so a table, list, link or emphasis
// inside a body renders with its structure (see markdown.ts). Headings, bold
// labels, table header labels and marker table cells are carried as plain
// text (their words exactly, inline markup dropped) and render as plain text.

import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import type { Root, RootContent, Heading, Paragraph, List, ListItem, Table, TableCell, TableRow } from "mdast";
import type { BlockT, LeafBlockT, SectionT, ReportDocumentT } from "./schema";
import { iconFor } from "./icons";

// ---------------------------------------------------------------------------
// Source slicing and plain text
// ---------------------------------------------------------------------------

// The markdown being converted. Set once per markdownToDocument() call (the
// conversion is synchronous), read by every src* helper below.
let source = "";

type Positioned = { position?: { start: { offset?: number }; end: { offset?: number } } };

/** The node's verbatim markdown source. */
function src(n: Positioned): string {
  const s = n.position?.start.offset;
  const e = n.position?.end.offset;
  return s === undefined || e === undefined ? "" : source.slice(s, e);
}

/** Verbatim source of everything from `from` to the end of `n`. */
function srcFrom(from: number, n: Positioned): string {
  const e = n.position?.end.offset;
  return e === undefined ? "" : source.slice(from, e);
}

/** A list item's content, dedented so nested lists/tables re-parse on their own. */
function itemSrc(item: ListItem): string {
  const kids = item.children;
  if (!kids.length) return "";
  const first = kids[0].position;
  const last = kids[kids.length - 1].position;
  if (!first || !last || first.start.offset === undefined || last.end.offset === undefined) return "";
  const indent = new RegExp(`^ {0,${first.start.column - 1}}`);
  return source
    .slice(first.start.offset, last.end.offset)
    .split("\n")
    .map((line, i) => (i === 0 ? line : line.replace(indent, "")))
    .join("\n");
}

/** A fragment that is rendered on its own must not start block syntax its
 *  source position did not have ("1) with food" would become a list, ">30"
 *  a quote): escape that one leading character so it renders literally. */
function inlineSrc(s: string): string {
  if (/^[>#+-]/.test(s) || /^\*(\s|$)/.test(s)) return "\\" + s;
  return s.replace(/^(\d{1,9})([.)])(?=\s|$)/, "$1\\$2");
}

/** A table cell's content without the surrounding pipes. */
function cellSrc(cell: TableCell | undefined): string {
  const kids = cell?.children ?? [];
  if (!kids.length) return "";
  const s = kids[0].position?.start.offset;
  const e = kids[kids.length - 1].position?.end.offset;
  return s === undefined || e === undefined ? "" : inlineSrc(source.slice(s, e));
}

// Inline nodes that markdown.ts renders as bare text, with no element
// around them: their text joins the neighbouring text with no gap.
const TEXT_LIKE = new Set(["text", "html", "image", "imageReference", "linkReference", "footnoteReference"]);

function textOf(node: unknown): string {
  if (node == null) return "";
  const n = node as { type?: string; value?: string; alt?: string; children?: unknown[] };
  if (n.type === "text" || n.type === "inlineCode" || n.type === "html") return n.value ?? "";
  if (n.type === "image" || n.type === "imageReference") return n.alt ?? "";
  if (n.type === "linkReference" || n.type === "footnoteReference") return src(n as Positioned);
  if (n.type === "break") return " ";
  if (!Array.isArray(n.children)) return "";
  let out = "";
  let prevTextLike = false;
  for (const c of n.children as { type?: string }[]) {
    const textLike = TEXT_LIKE.has(c.type ?? "");
    out += (out && !(prevTextLike && textLike) ? " " : "") + textOf(c);
    prevTextLike = textLike;
  }
  return out;
}

function normSpace(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function plain(node: unknown): string {
  return normSpace(textOf(node));
}

// A paragraph that is ENTIRELY a single bold run: `**Label**`.
function pureBoldText(p: Paragraph): string | null {
  const kids = p.children.filter((c) => !(c.type === "text" && !c.value.trim()));
  if (kids.length === 1 && kids[0].type === "strong") return plain(kids[0]);
  return null;
}

// A paragraph that STARTS with a bold run: `**Label:** rest of the sentence.`
// `rest` is the markdown source after the label with only whitespace and one
// leading ":" removed (may be empty).
function runInBold(p: Paragraph): { label: string; rest: string } | null {
  const first = p.children[0];
  const end = first?.position?.end.offset;
  if (!first || first.type !== "strong" || end === undefined) return null;
  const label = plain(first).replace(/:$/, "").trim();
  return { label, rest: inlineSrc(srcFrom(end, p).replace(/^\s*:?\s*/, "")) };
}

function isHr(n: RootContent): boolean {
  return n.type === "thematicBreak";
}

// ---------------------------------------------------------------------------
// Section classification: headings are matched by keyword regardless of
// depth; heading names and levels vary between reports.
// ---------------------------------------------------------------------------

type Major = "introduction" | "assessment" | "diagnostics" | "diet" | "supplements" | "schedule" | "conclusion" | "references";

const MAJOR_ORDER: Major[] = ["introduction", "assessment", "diagnostics", "diet", "supplements", "schedule", "conclusion", "references"];

function classifyHeading(text: string): Major | null {
  const t = text.toLowerCase();
  if (/introduction/.test(t)) return "introduction";
  if (/assessment findings|previous diagnostics/.test(t)) return "assessment";
  if (/precision diagnostics/.test(t)) return "diagnostics";
  if (/diet\s*(&|and)?\s*lifestyle/.test(t)) return "diet";
  if (/supplement recommendations/.test(t)) return "supplements";
  if (/daily schedule/.test(t)) return "schedule";
  if (/^conclusion\b/.test(t)) return "conclusion";
  if (/scientific references|^references$/.test(t)) return "references";
  return null;
}

function isDiagramHeading(text: string): boolean {
  return /how (these|your|it) (patterns? )?connect/i.test(text);
}

// ---------------------------------------------------------------------------
// Designed tables. The rule (mirrored, independently, by the oracle):
//  - A marker table has exactly three header cells, each naming exactly one
//    of: test|marker|name, result|value, range|reference (whole words), and
//    no row wider than the header. It becomes a marker panel.
//  - A card table's first header cell is "Diagnostic(s)" or "Supplement(s)",
//    it has at least two columns and either exactly one body row, or more
//    body rows with a second header cell naming Provider. Each row's first
//    two cells are an item's title and provider; every further cell is a
//    labelled field (header text as label). A multi-row table is one card
//    that lists every row, since the text after it covers them together.
// Only top-level tables qualify, in every section. Everything else renders
// as the table it is.
// ---------------------------------------------------------------------------

type MarkerCol = "name" | "value" | "range";

const MARKER_ROLES: [MarkerCol, RegExp][] = [
  ["name", /\b(test|marker|name)\b/i],
  ["value", /\b(result|value)\b/i],
  ["range", /\b(range|reference)\b/i],
];

export function markerColumns(header: string[]): MarkerCol[] | null {
  if (header.length !== 3) return null;
  const roles = header.map((h) => {
    const hits = MARKER_ROLES.filter(([, re]) => re.test(h));
    return hits.length === 1 ? hits[0][0] : null;
  });
  if (roles.includes(null) || new Set(roles).size !== 3) return null;
  return roles as MarkerCol[];
}

function markerFromRow(row: TableRow, cols: MarkerCol[]): { name: string; value: string; range: string } {
  const m = { name: "", value: "", range: "" };
  cols.forEach((col, i) => (m[col] = plain(row.children[i])));
  return m;
}

type DiagCard = Extract<LeafBlockT, { type: "diagnosticCard" }>;
type SuppCard = Extract<LeafBlockT, { type: "supplementCard" }>;
type MarkerPanel = Extract<LeafBlockT, { type: "markerPanel" }>;

function designedTable(n: RootContent): MarkerPanel | DiagCard | SuppCard | null {
  if (n.type !== "table") return null;
  const [head, ...body] = (n as Table).children;
  const header = head.children.map((c) => plain(c));
  const cols = markerColumns(header);
  if (cols && body.every((r) => r.children.length <= 3)) {
    return { type: "markerPanel", columns: cols, groups: [{ markers: body.map((r) => markerFromRow(r, cols)) }] };
  }
  const kind = header[0]?.match(/^(diagnostic|supplement)s?$/i)?.[1].toLowerCase();
  if (!kind || header.length < 2 || !body.length) return null;
  if (body.length > 1 && !/\bprovider\b/i.test(header[1] ?? "")) return null;
  const rows = body.map((r) => {
    const cells = r.children;
    const fields = [];
    for (let i = 2; i < Math.max(header.length, cells.length); i++) fields.push({ label: header[i] ?? "", value: cellSrc(cells[i]) });
    return { title: cellSrc(cells[0]), provider: cellSrc(cells[1]), ...(fields.length ? { fields } : {}) };
  });
  const [first, ...rest] = rows;
  const more = rest.length ? { more: rest } : {};
  const extra = first.fields ? { fields: first.fields } : {};
  const icon = iconFor(kind === "diagnostic" ? "diagnostic" : "supplement", body.map((r) => plain(r.children[0])).join(" "));
  if (kind === "diagnostic") return { type: "diagnosticCard", icon, title: first.title, provider: first.provider, ...extra, ...more, body: "" };
  return { type: "supplementCard", icon, name: first.title, provider: { name: first.provider }, ...extra, ...more, body: "" };
}

// ---------------------------------------------------------------------------
// Diagrams: a ```mermaid block (the report writer draws its flowchart in
// one; see the prompt's restricted syntax). Its labels: each node's label
// (the last definition of an id wins, as in mermaid) and each edge label.
// ---------------------------------------------------------------------------

const MERMAID_NODE = /\b([A-Za-z][\w]*)\s*[[(]\s*(?:"([^"]*)"|([^\])"]*))\s*[\])]/g;
const MERMAID_EDGE_LABEL = /\|\s*"?([^|"]*?)"?\s*\|/g;

export function mermaidLabels(source: string): string[] {
  const nodes = new Map<string, string>();
  const edges: string[] = [];
  for (const raw of source.split("\n")) {
    const line = raw.trim();
    if (!line || /^(%%|flowchart\b|graph\b|class(Def)?\b|style\b|linkStyle\b)/.test(line)) continue;
    for (const m of line.matchAll(MERMAID_NODE)) nodes.set(m[1], (m[2] ?? m[3] ?? "").trim());
    for (const m of line.matchAll(MERMAID_EDGE_LABEL)) edges.push(m[1].trim());
  }
  return [...nodes.values(), ...edges].filter(Boolean);
}

// ---------------------------------------------------------------------------
// Generic fallback: never drop a node.
// ---------------------------------------------------------------------------

function fallbackBlocksFor(n: RootContent): BlockT[] {
  const designed = designedTable(n);
  if (designed) return [designed];
  if (n.type === "heading") return [{ type: "fallbackHeading", level: (n as Heading).depth, text: plain(n) }];
  if (n.type === "code" && n.lang === "mermaid") return [{ type: "diagram", source: n.value, labels: mermaidLabels(n.value) }];
  if (n.type === "code") return [{ type: "preformatted", text: n.value }];
  if (isHr(n)) return [];
  const body = src(n);
  return body.trim() ? [{ type: "lead", body }] : [];
}

function pageTitle(title: string, extra: Partial<Extract<LeafBlockT, { type: "pageTitle" }>> = {}): Extract<LeafBlockT, { type: "pageTitle" }> {
  return { type: "pageTitle", ...extra, title };
}

// ---------------------------------------------------------------------------
// Introduction and Conclusion: generic blocks plus one special paragraph.
// ---------------------------------------------------------------------------

function buildIntroduction(title: string, nodes: RootContent[]): BlockT[] {
  const blocks: BlockT[] = title ? [pageTitle(title, { subtitle: "Personalized health report" })] : [];
  for (const n of nodes) {
    if (n.type === "paragraph" && /^our framework|framework starts from/i.test(plain(n))) {
      blocks.push({ type: "darkPanel", icon: "zap", kicker: "Our framework", body: src(n) });
    } else {
      blocks.push(...fallbackBlocksFor(n));
    }
  }
  return blocks;
}

function buildConclusion(title: string, nodes: RootContent[]): BlockT[] {
  const blocks: BlockT[] = [pageTitle(title)];
  for (const n of nodes) {
    if (n.type === "paragraph" && /^a few safety notes|safety notes?:|contact your physician/i.test(plain(n))) {
      blocks.push({ type: "calloutWarning", tone: "warning", kicker: "Safety Notes", body: src(n) });
    } else {
      blocks.push(...fallbackBlocksFor(n));
    }
  }
  return blocks;
}

// ---------------------------------------------------------------------------
// Assessment Findings / Previous Diagnostics
// ---------------------------------------------------------------------------

// An entry is an optional pure-bold label, content before its marker table,
// the table, and content after it ("what this means for you"). A label
// directly above a marker table becomes the panel's group label; otherwise
// it titles a card over the content that follows it.
function buildAssessment(title: string, nodes: RootContent[]): BlockT[] {
  const blocks: BlockT[] = [pageTitle(title, { icon: "flask" })];
  let label: string | null = null;
  let pre: string[] = [];
  let post: string[] | null = null;

  const flush = () => {
    if (post) {
      if (post.length) blocks.push({ type: "card", kicker: "What this means for you", body: post.join("\n\n") });
    } else if (label !== null && pre.length) blocks.push({ type: "card", title: label, body: pre.join("\n\n") });
    else if (label !== null) blocks.push({ type: "fallbackHeading", level: 4, text: label });
    else for (const p of pre) blocks.push({ type: "lead", body: p });
    label = null;
    pre = [];
    post = null;
  };

  for (const n of nodes) {
    const designed = designedTable(n);
    if (designed?.type === "markerPanel") {
      if (post || pre.length) flush();
      if (label !== null) designed.groups[0].label = label;
      label = null;
      blocks.push(designed);
      post = [];
      continue;
    }
    if (designed || isHr(n) || n.type === "heading" || n.type === "code") {
      flush();
      blocks.push(...fallbackBlocksFor(n));
      continue;
    }
    const body = src(n);
    if (!body.trim()) continue;
    const pure = n.type === "paragraph" ? pureBoldText(n as Paragraph) : null;
    if (pure !== null) {
      if (post || label !== null || pre.length) flush();
      label = pure;
      continue;
    }
    if (post) post.push(body);
    else pre.push(body);
  }
  flush();
  return blocks;
}

// ---------------------------------------------------------------------------
// Key Patterns
// ---------------------------------------------------------------------------

/** One Key Patterns bullet, cut into its parts in source order. A bullet is
 *  cut into clauses at `;`, sentence breaks, and a `,` that ends a whole
 *  rating clause, all in its own text: outside
 *  parentheses, outside bold, emphasis, links and code, and never in a
 *  run of text that contains an escape or an HTML entity. A clause that is a symptom
 *  rating ("Bloating rated 5/5", "Diarrhea (2)", "Constipation 4 out of 5",
 *  "Brain fog: rated 3") becomes a rating row. The intake questionnaire
 *  scores symptoms 0-5 and the report writes those scores in these forms, so
 *  every rating shows as "N/5"; a label that starts with a digit, holds a
 *  decimal, a number with a unit or a count word ("per day", "episodes",
 *  "times") is not a rating. Runs of other clauses
 *  stay together as one text part: one right after a rating that opens
 *  with a qualifier word (QUALIFIER) is that rating's note, unless it
 *  carries a lab-style value; otherwise it goes to
 *  "What the tests show" when it carries a lab-style value and to "What you
 *  reported" when not. A bullet with no rating clause, or with nested
 *  content, is one text part. */
export type BulletPart =
  | { kind: "rating"; label: string; score: number; note?: string }
  | { kind: "text"; src: string; column: "tests" | "reported" };

const N = "([0-5])";
const OF_FIVE = String.raw`\s*(?:\/|out of|of)\s*5`;
const RATED = String.raw`(?:rated|rating)\s+`;
const RATING_CLAUSE = new RegExp(
  String.raw`^(.*?[a-z].*?)(?:\s*:\s*|\s+)(?:` +
    [
      String.raw`\(\s*(?:${RATED})?${N}(?:${OF_FIVE})?\s*\)`, // (2), (3/5), (rated 3), (rating 5/5)
      String.raw`(?:${RATED})?${N}${OF_FIVE}`, // 3/5, rated 5/5, 4 out of 5, 3 of 5
      String.raw`${RATED}\(?${N}\)?`, // rated 5, rated (4)
    ].join("|") +
    ")$",
  "i"
);
// A label that itself holds a score belongs to a clause that is not one rating.
const SCORE_INSIDE = /\([0-5](?:\s*\/\s*5)?\)|\b[0-5]\s*\/\s*5\b|\b(?:rated|rating)\s+\(?[0-5]\b/i;
// A count or a measurement, not a questionnaire score: a label that starts
// with a digit, holds a decimal or a number with a unit, or a count word.
const NOT_SYMPTOM = /^\d|\d\.\d|\d\s*(?:mg|mcg|µg|ug|ng|pg|g|iu|u|ml|l|mmol|nmol|%)(?![a-z])|\b(?:per|times|episodes?|courses?|children|pregnanc\w*|miscarriages?|drinks?|number of|count)\b/i;

const LAB_VALUE = new RegExp(
  [
    // a number followed by a unit
    String.raw`\d\s*(?:mg\/dl|mg\/l|mg\/g|mmol\/l|nmol\/l|pmol\/l|µmol\/l|umol\/l|mcg\/dl|mcg\/l|mcg\/g|µg\/dl|µg\/l|µg\/g|ug\/dl|ug\/l|ug\/g|ng\/ml|ng\/dl|ng\/l|pg\/ml|u\/l|u\/ml|u\/h|iu\/l|iu\/ml|miu\/l|miu\/ml|uiu\/ml|meq\/l|g\/dl|g\/l|ml\/min|mm\/hr?\b|fl\b|cells\b|million\/|mmhg|%|°\s?[fc]|bpm|kg\b|cm\b)`,
    // e-notation
    String.raw`\d(?:\.\d+)?e[+-]?\d`,
    // a reference range in parentheses: "(<1.5)", "(44-121)", "(within 70-90)"
    String.raw`\([^)]*(?:[<>≤≥]\s*\d|\d\s*[-–]\s*\d)[^)]*\)`,
    // a common lab marker followed closely by a number: "Free T3 low at 2.8", "Ferritin 242"
    String.raw`\b(?:tsh|free t3|free t4|reverse t3|rt3|ferritin|hs-?crp|crp|esr|a1c|hba1c|glucose|insulin|triglycerides|ldl|hdl|cholesterol|apob|calprotectin|egfr|homocysteine|alkaline phosphatase|alp|mcv|mchc?|rdw|eosinophils?|basophils?|cortisol|testosterone|estradiol|progesterone|dhea-?s?|tpo|thyroglobulin|b12|folate|25-oh d|vitamin d|shbg|prolactin|aldosterone|bicarbonate|co2|albumin|ast|alt|ggt|bun|creatinine|uric acid|ceruloplasmin|tibc|wbc|rbc|hemoglobin|hematocrit|platelets)\b[^\d.;]{0,20}\d`,
  ].join("|"),
  "i"
);

type Clause = { start: number; end: number; plain: string };

// Words that open a qualifier of the rating before them, not a new item.
const QUALIFIER = /^(?:but|and|or|only|especially|mostly|mainly|worse|worst|better|which|that|with|without|though|although|persistent|since|currently|occasionally|sometimes|usually|often|always|never|no|not|your|both|all|when|after|before|during|despite|including|alongside|for|while|in|on|at)\b/;

/** The paragraph's clauses: cut at top-level `;` `,` and ". " outside
 *  parentheses, with source offsets and plain text. A paragraph that is one
 *  bold or emphasis run is cut inside that run. */
function clausesOf(p: Paragraph): Clause[] {
  const out: Clause[] = [];
  const only = p.children.length === 1 ? p.children[0] : null;
  const kids = only && (only.type === "strong" || only.type === "emphasis") ? only.children : p.children;
  const s0 = kids[0]?.position?.start.offset;
  const e0 = kids[kids.length - 1]?.position?.end.offset;
  if (s0 === undefined || e0 === undefined) return out;
  let cur: Clause = { start: s0, end: s0, plain: "" };
  let depth = 0;
  for (const c of kids) {
    const cs = c.position?.start.offset;
    const ce = c.position?.end.offset;
    if (cs === undefined || ce === undefined) return [];
    // A text run holding an escape or an entity is not cut: its source
    // characters are not the characters it reads as.
    if (c.type !== "text" || source.slice(cs, ce) !== c.value) {
      cur.plain += textOf(c);
      continue;
    }
    for (let i = cs; i < ce; i++) {
      const ch = source[i];
      if (ch === "(") depth += 1;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      // A comma ends a clause only after a whole rating ("Hyper-aware,
      // jittery or restless rated 4/5" is one clause).
      const comma = ch === "," && ratingOf(cur.plain) !== null;
      if (depth === 0 && (ch === ";" || comma || (ch === "." && /\s/.test(source[i + 1] ?? "") && i + 1 < ce))) {
        cur.end = i;
        out.push(cur);
        cur = { start: i + 1, end: i + 1, plain: "" };
        continue;
      }
      cur.plain += ch;
    }
  }
  cur.end = e0;
  out.push(cur);
  return out;
}

function ratingOf(plainClause: string): { label: string; score: number } | null {
  const t = normSpace(plainClause).replace(/\.$/, "");
  const m = t.match(RATING_CLAUSE);
  if (!m) return null;
  const label = m[1].trim();
  if (SCORE_INSIDE.test(label) || NOT_SYMPTOM.test(label)) return null;
  const score = m[2] ?? m[3] ?? m[4];
  return { label, score: parseInt(score, 10) };
}

function textPart(src: string): BulletPart {
  return { kind: "text", src, column: LAB_VALUE.test(normSpace(src)) ? "tests" : "reported" };
}

function bulletParts(item: ListItem): BulletPart[] {
  const whole = [textPart(itemSrc(item))];
  const p = item.children[0];
  if (item.children.length !== 1 || p.type !== "paragraph") return whole;
  const clauses = clausesOf(p).filter((c) => c.plain.trim());
  const ratings = clauses.map((c) => ratingOf(c.plain));
  if (!ratings.some(Boolean)) return whole;
  const parts: BulletPart[] = [];
  let run: Clause[] = [];
  const flushRun = () => {
    if (!run.length) return;
    const part = textPart(inlineSrc(source.slice(run[0].start, run[run.length - 1].end).trim()));
    run = [];
    const prev = parts[parts.length - 1];
    // Text right after a rating that reads as a qualifier of it ("rated 5/5,
    // persistent since 2019", "4/5, but only after dairy") stays with that
    // row; a new item ("4/5, sweet cravings") or a lab reading does not.
    if (prev?.kind === "rating" && part.kind === "text" && part.column === "reported" && QUALIFIER.test(part.src)) prev.note = part.src;
    else parts.push(part);
  };
  clauses.forEach((c, i) => {
    const r = ratings[i];
    if (!r) return void run.push(c);
    flushRun();
    parts.push({ kind: "rating", ...r });
  });
  flushRun();
  return parts;
}

/** The parts of one bullet given as markdown text (see BulletPart). */
export function splitPatternBullet(text: string): BulletPart[] {
  const prev = source;
  source = `- ${text}`;
  try {
    const tree = unified().use(remarkParse).use(remarkGfm).parse(source) as Root;
    return bulletParts((tree.children[0] as List).children[0]);
  } finally {
    source = prev;
  }
}

function bulletColumns(items: ListItem[]): BlockT[] {
  const ratings: { label: string; score: number; note?: string }[] = [];
  const reported: string[] = [];
  const tests: string[] = [];
  for (const part of items.flatMap(bulletParts)) {
    if (part.kind === "rating") ratings.push({ label: part.label, score: part.score, ...(part.note ? { note: part.note } : {}) });
    else (part.column === "tests" ? tests : reported).push(part.src);
  }
  const left: LeafBlockT[] =
    ratings.length || reported.length
      ? [{ type: "symptomRatings", heading: "What You Reported", items: ratings, notes: reported.length ? reported : undefined }]
      : [];
  const right: LeafBlockT[] = tests.length
    ? [{ type: "testReadings", heading: "What The Tests Show", items: tests.map((name) => ({ name, value: "" })) }]
    : [];
  return left.length && right.length ? [{ type: "columns", left, right }] : [...left, ...right];
}

/** A pattern heading that carries its own number ("1. Gut Barrier"): the
 *  number with its punctuation (report text) and the rest of the title. */
function ownNumber(headingText: string): { number: string; title: string } | null {
  const m = headingText.match(/^(\d{1,2}[.)])\s+(\S.*)$/);
  return m ? { number: m[1], title: m[2] } : null;
}

/** A pure-bold lead-in paragraph ("**Low stomach acid has three
 *  consequences for you:**") followed by a list whose every item is one
 *  paragraph opening with bold ("**Protein is not broken down.** ...") is a
 *  row of consequence cards: the lead-in as a small heading, each item a
 *  card with a made-up "Consequence 01" kicker, the bold text as its title
 *  and the rest as its body. */
function consequenceCards(lead: RootContent, next: RootContent | undefined): BlockT[] | null {
  const label = lead.type === "paragraph" ? pureBoldText(lead as Paragraph) : null;
  if (label === null || next?.type !== "list") return null;
  const items = (next as List).children;
  const heads = items.map((it) => (it.children.length === 1 && it.children[0].type === "paragraph" ? runInBold(it.children[0] as Paragraph) : null));
  if (items.length < 2 || heads.some((h) => h === null || !h.rest.trim())) return null;
  const cards = heads.map((h, k) => ({ kicker: `Consequence ${String(k + 1).padStart(2, "0")}`, title: h!.label, body: h!.rest }));
  return [
    { type: "fallbackHeading", level: 4, text: label },
    { type: "cardRow", columns: cards.length === 4 ? 2 : Math.min(cards.length, 3), cards },
  ];
}

function buildPattern(index: number, headingText: string, nodes: RootContent[]): BlockT[] {
  // The heading's own number becomes the big numeral instead of printing twice.
  const own = ownNumber(headingText);
  const blocks: BlockT[] = [
    own ? pageTitle(own.title, { bigNumber: own.number, numberFromHeading: true }) : pageTitle(headingText, { bigNumber: String(index) }),
  ];
  let items: ListItem[] = [];
  let implication: { label: string; parts: string[] } | null = null;
  const flush = () => {
    if (items.length) blocks.push(...bulletColumns(items));
    items = [];
    if (implication) blocks.push({ type: "darkPanel", icon: "zap", kicker: implication.label, body: implication.parts.join("\n\n") });
    implication = null;
  };

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const designed = designedTable(n);
    // Only after the Bioenergetic Implication: evidence bullets can also
    // open with a bold lead-in.
    const cards = implication ? consequenceCards(n, nodes[i + 1]) : null;
    if (cards) {
      // A bold lead-in and a list of bold-titled items: consequence cards.
      flush();
      blocks.push(...cards);
      i += 1;
      continue;
    }
    if (implication && !designed) {
      // Everything else after the Bioenergetic Implication label is its prose.
      if (!isHr(n) && src(n).trim()) implication.parts.push(src(n));
      continue;
    }
    if (n.type === "list") {
      items.push(...(n as List).children);
      continue;
    }
    flush();
    const rib = n.type === "paragraph" ? runInBold(n as Paragraph) : null;
    if (rib && /bioenergetic implication/i.test(rib.label)) {
      implication = { label: rib.label, parts: rib.rest.trim() ? [rib.rest] : [] };
      continue;
    }
    blocks.push(...fallbackBlocksFor(n));
  }
  flush();
  return blocks;
}

// ---------------------------------------------------------------------------
// Precision Diagnostics, Diet & Lifestyle, Supplement Recommendations
// ---------------------------------------------------------------------------

// One card at a time takes the content that follows its opener (a designed
// card table, a bold label or, for diet, a heading) until the next opener,
// heading or rule. A supplement card lifts a leading "Dosage" label into its
// dose field and a "Notes" label into its notes label only while that keeps
// the source order; any later label stays in the body as written.
// A lifestyle card's icon comes from its heading. The "Ordering Your Labs"
// section (from its heading, or from a "Discount Codes" label when there is
// no heading) becomes a dark panel, and a "Draw Instructions" label that
// follows it (a paragraph, or a bullet of the panel's list) becomes a card
// beside it, as in the design; a list of simple steps right under that
// label shows one step per line with an icon. In Supplement
// Recommendations, a heading with supplement cards under it becomes a group
// header ("Phase 1: Weeks 3-4").
type Open =
  // panel: "section" (opened by the Ordering Your Labs heading; its labelled
  // paragraphs stay inside it) or "label" (a Discount Codes paragraph).
  // pairLeft: a draw card that sits beside the panel closed just before it.
  // draw: a Draw Instructions card; steps: its list, one icon per step.
  | {
      kind: "card";
      title: string;
      parts: string[];
      icon?: string;
      panel?: "section" | "label";
      pairLeft?: boolean;
      draw?: boolean;
      steps?: { icon: string; body: string }[];
    }
  | { kind: "diag"; card: DiagCard; parts: string[] }
  | { kind: "supp"; card: SuppCard; dose: string[]; notes: string[] };

function closeCard(o: Open): LeafBlockT {
  if (o.kind === "card" && o.panel) return { type: "darkPanel", icon: "package", kicker: o.title, body: o.parts.join("\n\n") };
  if (o.kind === "card") return { type: "card", title: o.title, ...(o.icon ? { icon: o.icon } : {}), ...(o.steps ? { steps: o.steps } : {}), body: o.parts.join("\n\n") };
  if (o.kind === "diag") return { ...o.card, body: o.parts.join("\n\n") };
  return { ...o.card, ...(o.card.doseLabel !== undefined ? { dose: o.dose.join("\n\n") } : {}), body: o.notes.join("\n\n") };
}

const DRAW_LABEL = /^(draw instructions?|before your (blood )?draw)\b/i;

/** A list whose items are each one plain paragraph, as draw steps. */
function stepsOf(n: RootContent | undefined): { icon: string; body: string }[] | null {
  if (n?.type !== "list") return null;
  const items = (n as List).children;
  if (!items.every((it) => it.children.length === 1 && it.children[0].type === "paragraph")) return null;
  return items.map((it) => ({ icon: iconFor("drawStep", plain(it)), body: itemSrc(it) }));
}

/** Supplement headings with cards under them become group headers, with a
 *  made-up "Items a to b of N" count. */
function groupHeaders(blocks: BlockT[]): BlockT[] {
  const total = blocks.filter((b) => b.type === "supplementCard").length;
  let seen = 0;
  return blocks.map((b, i) => {
    if (b.type !== "fallbackHeading") return b;
    let count = 0;
    for (let j = i + 1; j < blocks.length && blocks[j].type !== "fallbackHeading"; j++) if (blocks[j].type === "supplementCard") count += 1;
    if (!count) return b;
    const range = count === 1 ? `Item ${seen + 1} of ${total}` : `Items ${seen + 1} to ${seen + count} of ${total}`;
    seen += count;
    return { type: "groupHeader", title: b.text, range };
  });
}

function buildCards(title: string, nodes: RootContent[], headingCards: boolean, groups = false): BlockT[] {
  const blocks: BlockT[] = [pageTitle(title)];
  let open: Open | null = null;
  const close = () => {
    if (!open) return;
    const block = closeCard(open);
    const prev = blocks[blocks.length - 1];
    if (open.kind === "card" && open.pairLeft && prev?.type === "darkPanel") blocks.splice(-1, 1, { type: "columns", left: [prev], right: [block] });
    else blocks.push(block);
    open = null;
  };

  for (const n of nodes) {
    if (isHr(n)) {
      close();
      continue;
    }
    if (n.type === "heading" && headingCards) {
      close();
      open = { kind: "card", title: plain(n), parts: [], icon: iconFor("lifestyle", plain(n)) };
      continue;
    }
    const designed = designedTable(n);
    if (designed?.type === "diagnosticCard" || designed?.type === "supplementCard") {
      close();
      open = designed.type === "diagnosticCard" ? { kind: "diag", card: designed, parts: [] } : { kind: "supp", card: designed, dose: [], notes: [] };
      continue;
    }
    if (n.type === "heading" && /ordering your labs/i.test(plain(n))) {
      close();
      open = { kind: "card", title: plain(n), parts: [], panel: "section" };
      continue;
    }
    if (designed || n.type === "heading") {
      close();
      blocks.push(...fallbackBlocksFor(n));
      continue;
    }
    const rib = n.type === "paragraph" && !headingCards ? runInBold(n as Paragraph) : null;
    const cur = open as Open | null;
    if (rib && cur?.kind === "supp") {
      const c = cur.card;
      const untouched = c.notesLabel === undefined && !cur.notes.length;
      if (/^dosage\b/i.test(rib.label) && untouched && c.doseLabel === undefined) {
        c.doseLabel = rib.label;
        if (rib.rest) cur.dose.push(rib.rest);
        continue;
      }
      if (/^notes?$/i.test(rib.label) && untouched) {
        c.notesLabel = rib.label;
        if (rib.rest) cur.notes.push(rib.rest);
        continue;
      }
      if (/^(dosage\b|notes?$)/i.test(rib.label)) {
        cur.notes.push(src(n));
        continue;
      }
    }
    // A Draw Instructions bullet in the ordering panel's list, holding only
    // its label and a list of simple steps: the bullets before it stay in
    // the panel, it becomes the draw card, the bullets after it follow its
    // steps in that card.
    if (cur?.kind === "card" && cur.panel === "section" && n.type === "list") {
      const items = (n as List).children;
      const k = items.findIndex((it) => {
        const head = it.children[0]?.type === "paragraph" ? runInBold(it.children[0] as Paragraph) : null;
        return head !== null && DRAW_LABEL.test(head.label) && !head.rest && it.children.length === 2 && stepsOf(it.children[1]) !== null;
      });
      if (k >= 0) {
        const slice = (a: ListItem, b: ListItem) => source.slice(a.position?.start.offset ?? 0, b.position?.end.offset ?? 0);
        if (k > 0) cur.parts.push(slice(items[0], items[k - 1]));
        const label = runInBold(items[k].children[0] as Paragraph)?.label ?? "";
        close();
        open = { kind: "card", title: label, parts: [], icon: "clock", draw: true, pairLeft: true, steps: stepsOf(items[k].children[1]) ?? undefined };
        if (k + 1 < items.length) open.parts.push(slice(items[k + 1], items[items.length - 1]));
        continue;
      }
    }
    const drawLabel = rib && DRAW_LABEL.test(rib.label);
    if (rib && cur?.kind === "card" && cur.panel === "section" && !drawLabel) {
      // Inside the ordering panel a label ("Discount Codes:") stays as written.
      cur.parts.push(src(n));
      continue;
    }
    if (rib) {
      // e.g. "What you already take:", "Two conversations for your GP:"
      const afterPanel = cur?.kind === "card" && cur.panel !== undefined;
      close();
      open = { kind: "card", title: rib.label, parts: rib.rest ? [rib.rest] : [] };
      if (/^discount codes?\b/i.test(rib.label)) open.panel = "label";
      else if (drawLabel) Object.assign(open, { icon: "clock", pairLeft: afterPanel, draw: true });
      continue;
    }
    if (cur?.kind === "card" && cur.draw && !cur.steps && !cur.parts.length) {
      const steps = stepsOf(n);
      if (steps) {
        cur.steps = steps;
        continue;
      }
    }
    const body = src(n);
    if (!cur) {
      blocks.push(...fallbackBlocksFor(n));
      continue;
    }
    if (!body.trim()) continue;
    if (cur.kind !== "supp") cur.parts.push(body);
    else if (cur.card.doseLabel !== undefined && cur.card.notesLabel === undefined && !cur.notes.length) cur.dose.push(body);
    else cur.notes.push(body);
  }
  close();
  return groups ? groupHeaders(blocks) : blocks;
}

// ---------------------------------------------------------------------------
// Daily Schedule: a list whose every item is one paragraph opening with a
// bold time label ("**On waking:** ...") becomes the day timeline; anything
// else is generic.
// ---------------------------------------------------------------------------

function buildSchedule(title: string, nodes: RootContent[]): BlockT[] {
  const blocks: BlockT[] = [pageTitle(title)];
  for (const n of nodes) {
    if (n.type === "list") {
      const items = (n as List).children;
      const slots = items.map((it) => (it.children.length === 1 && it.children[0].type === "paragraph" ? runInBold(it.children[0] as Paragraph) : null));
      if (slots.every((s) => s !== null && s.rest.trim())) {
        blocks.push({ type: "dayTimeline", items: slots.map((s) => ({ time: s!.label, body: s!.rest })) });
        continue;
      }
    }
    blocks.push(...fallbackBlocksFor(n));
  }
  return blocks;
}

// ---------------------------------------------------------------------------
// Scientific References
// ---------------------------------------------------------------------------

function buildReferences(title: string, nodes: RootContent[]): BlockT[] {
  const blocks: BlockT[] = [pageTitle(title)];
  let groups: { heading: string; items: { n: string; text: string }[] }[] = [];
  let count = 0;
  const flush = () => {
    const n = groups.reduce((a, g) => a + g.items.length, 0);
    if (groups.length) blocks.push({ type: "referenceColumns", heading: title, count: `${n} sources`, groups });
    groups = [];
  };
  const add = (text: string) => {
    if (!text.trim()) return;
    if (!groups.length) groups.push({ heading: "", items: [] });
    count += 1;
    groups[groups.length - 1].items.push({ n: String(count), text });
  };
  for (const n of nodes) {
    const designed = designedTable(n);
    if (designed) {
      flush();
      blocks.push(designed);
    } else if (n.type === "heading") groups.push({ heading: plain(n), items: [] });
    else if (n.type === "list") for (const item of (n as List).children) add(itemSrc(item));
    else if (!isHr(n)) add(src(n));
  }
  flush();
  return blocks;
}

// ---------------------------------------------------------------------------
// Client name / meta helpers
// ---------------------------------------------------------------------------

function shortNameFrom(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] ?? fullName;
  return `${parts[0]} ${parts[1][0]}.`;
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

type BucketKind = "major" | "keyPatterns" | "pattern" | "diagram";
type Bucket = { major: Major; kind: BucketKind; headingText: string; nodes: RootContent[] };

const RUNNING_HEADER: Record<Major, string> = {
  introduction: "YOUR HEALTH ASSESSMENT",
  assessment: "ASSESSMENT FINDINGS",
  diagnostics: "PRECISION DIAGNOSTICS",
  diet: "DIET AND LIFESTYLE",
  supplements: "SUPPLEMENT RECOMMENDATIONS",
  schedule: "DAILY SCHEDULE",
  conclusion: "CONCLUSION",
  references: "SCIENTIFIC REFERENCES",
};

const BUILDERS: Record<Major, (title: string, nodes: RootContent[]) => BlockT[]> = {
  introduction: buildIntroduction,
  assessment: buildAssessment,
  diagnostics: (t, n) => buildCards(t, n, false),
  diet: (t, n) => buildCards(t, n, true),
  supplements: (t, n) => buildCards(t, n, false, true),
  schedule: buildSchedule,
  conclusion: buildConclusion,
  references: buildReferences,
};

/** Only an H1 of this form is the cover's client name (and not rendered). */
const CLIENT_H1 = /^personalized health report:\s*(.+)$/i;

export function markdownToDocument(
  markdown: string,
  meta: { reportDate: string; clientName?: string; title?: string }
): ReportDocumentT {
  source = markdown;
  const tree = unified().use(remarkParse).use(remarkGfm).parse(markdown) as Root;
  const children = tree.children;

  let fullName = meta.clientName?.trim() ?? "";
  let bodyStart = 0;
  const first = children[0];
  const nameMatch = first?.type === "heading" && first.depth === 1 ? plain(first).match(CLIENT_H1) : null;
  if (nameMatch) {
    fullName ||= nameMatch[1].trim();
    bodyStart = 1;
  }

  // Bucket the nodes by heading. A keyword heading can only move the major
  // section forward, never back: reference groups repeat earlier section
  // names ("### Assessment Findings" under the references). Inside
  // Assessment, every other heading opens a Key Patterns entry.
  const buckets: Bucket[] = [{ major: "introduction", kind: "major", headingText: "", nodes: [] }];
  for (let i = bodyStart; i < children.length; i++) {
    const n = children[i];
    const cur = buckets[buckets.length - 1];
    if (n.type === "heading") {
      const text = plain(n);
      const kw = classifyHeading(text);
      if (kw && MAJOR_ORDER.indexOf(kw) >= MAJOR_ORDER.indexOf(cur.major)) {
        buckets.push({ major: kw, kind: "major", headingText: text, nodes: [] });
        continue;
      }
      if (cur.major === "assessment") {
        const kind: BucketKind = /^key patterns$/i.test(text) ? "keyPatterns" : isDiagramHeading(text) ? "diagram" : "pattern";
        buckets.push({ major: "assessment", kind, headingText: text, nodes: [] });
        continue;
      }
    }
    cur.nodes.push(n);
  }

  // An assessment PDF is the cover, then the content: no contents page.
  const sections: SectionT[] = [{ id: "cover", runningHeader: "", startsNewPage: true, blocks: [{ type: "coverPage" }] }];

  // Buckets become sections in source order. A heading with no content of
  // its own (a "Key Patterns" or "Assessment Findings" wrapper) becomes the
  // eyebrow of the next page title, which follows it directly.
  const pending: string[] = [];
  let topNumber = 0;
  let patternIndex = 0;
  buckets.forEach((b, i) => {
    if (!b.nodes.length) {
      if (b.headingText) pending.push(b.headingText);
      return;
    }
    let blocks: BlockT[];
    let toc: SectionT["toc"];
    if (b.kind === "major") {
      blocks = BUILDERS[b.major](b.headingText, b.nodes);
      topNumber += 1;
      toc = [{ title: b.headingText || "Introduction", level: 1, number: String(topNumber).padStart(2, "0") }];
    } else if (b.kind === "pattern") {
      patternIndex += 1;
      blocks = buildPattern(patternIndex, b.headingText, b.nodes);
      const own = ownNumber(b.headingText);
      const n = own ? own.number.replace(/\D/g, "") : String(patternIndex);
      toc = [{ title: `${n.padStart(2, "0")} · ${own ? own.title : b.headingText}`, level: 2 }];
    } else {
      blocks = [pageTitle(b.headingText), ...b.nodes.flatMap(fallbackBlocksFor)];
      toc = b.kind === "keyPatterns" ? [{ title: b.headingText, level: 2 }] : undefined;
    }
    if (!blocks.length) return;
    if (pending.length && blocks[0]?.type === "pageTitle") blocks[0].eyebrow = pending.splice(0).join(" · ");
    const runningHeader = b.kind === "major" ? RUNNING_HEADER[b.major] : "KEY PATTERNS";
    sections.push({ id: `${b.kind === "major" ? b.major : b.kind}-${i}`, runningHeader, startsNewPage: true, ...(toc ? { toc } : {}), blocks });
  });
  if (pending.length) sections.push({ id: "trailing-headings", runningHeader: "", startsNewPage: true, blocks: [pageTitle(pending.join(" · "))] });

  return {
    meta: {
      clientFullName: fullName,
      clientShortName: fullName ? shortNameFrom(fullName) : "",
      title: meta.title ?? "Prism Health Assessment",
      reportDate: meta.reportDate,
      preparedBy: "Prism Health",
      tagline: "We looked at your health through a new lens.",
      analysisFramework: "Bioenergetic root-cause review of your assessment answers.",
      disclaimer:
        "This assessment is educational and is not medical advice. Review it with your physician before starting, stopping or changing any medication, supplement or diet.",
    },
    sections,
  };
}
