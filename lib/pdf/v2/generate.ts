// lib/pdf/v2/generate.ts
//
// Prints an assessment in the v2 design, copied from prism_reports. Used by
// the quiz and partner PDF routes through ../renderAssessmentPdf.ts.
//
// Layout is MEASURED at print time: a pagination pass running inside
// Chromium (see paginateInBrowser below) measures every content block's
// real rendered height and places blocks onto 8.5x11in pages in order,
// starting a new page when the next block doesn't fit or when a section
// requires it. Running headers and footers come out of that pass. Throws (nothing printed) when any block could not be
// placed or any page or block overflows, and renderReportPdf also throws
// when the printed pages are not the markdown verbatim (./verbatim.ts): a
// clipped or lossy PDF is never produced silently.
//
// Fonts are IBM's complete Plex files (@ibm/plex-*), read from node_modules
// at run time and embedded as data: URLs. On Vercel, next.config.ts
// outputFileTracingIncludes ships exactly these files with the PDF route; a
// missing file throws here. After printing, the PDF's embedded fonts are
// checked (./pdfFonts.ts): any non-Plex font means Chromium fell back for
// some character, and the render throws.

import { promises as fs } from "node:fs";
import path from "node:path";
import type { Page } from "puppeteer-core";
import { launchBrowser } from "../generatePdf";
import { markdownToDocument } from "./fromMarkdown";
import { nonPlexFonts } from "./pdfFonts";
import { renderDocumentShell, sectionMetaForPagination } from "./render";
import type { ReportDocumentT } from "./schema";
import { checkVerbatim } from "./verbatim";

const PLEX = "node_modules/@ibm";
const MATH = `${PLEX}/plex-math/fonts/complete/woff2/IBMPlexMath-Regular.woff2`;

// The corpus's characters that no text face has (triangles in diagrams, the
// asterisk operators) come from IBM Plex Math. In Mono it is scaled so each
// glyph's advance is exactly one Plex Mono cell (600 of 1000 units), which
// keeps box-drawing diagrams aligned. Plex Sans and Plex Mono also back each
// other up (Sans has Greek, Mono has box drawing); see --sans and --mono in
// ./styles.ts.
const FONT_FACES: Array<{ family: string; weight: number; style: string; file: string; range?: string; sizeAdjust?: string }> = [
  { family: "IBM Plex Sans", weight: 400, style: "normal", file: `${PLEX}/plex-sans/fonts/complete/woff2/IBMPlexSans-Regular.woff2` },
  { family: "IBM Plex Sans", weight: 500, style: "normal", file: `${PLEX}/plex-sans/fonts/complete/woff2/IBMPlexSans-Medium.woff2` },
  { family: "IBM Plex Sans", weight: 600, style: "normal", file: `${PLEX}/plex-sans/fonts/complete/woff2/IBMPlexSans-SemiBold.woff2` },
  { family: "IBM Plex Mono", weight: 400, style: "normal", file: `${PLEX}/plex-mono/fonts/complete/woff2/IBMPlexMono-Regular.woff2` },
  { family: "IBM Plex Mono", weight: 500, style: "normal", file: `${PLEX}/plex-mono/fonts/complete/woff2/IBMPlexMono-Medium.woff2` },
  { family: "IBM Plex Mono", weight: 600, style: "normal", file: `${PLEX}/plex-mono/fonts/complete/woff2/IBMPlexMono-SemiBold.woff2` },
  { family: "IBM Plex Serif", weight: 400, style: "italic", file: `${PLEX}/plex-serif/fonts/complete/woff2/IBMPlexSerif-Italic.woff2` },
  { family: "IBM Plex Math", weight: 400, style: "normal", file: MATH },
  // Plex Math advances: up/down triangles 1132, left/right pointers 1024.
  { family: "IBM Plex Math Mono", weight: 400, style: "normal", file: MATH, range: "U+25B2, U+25BC", sizeAdjust: "53.0035%" },
  { family: "IBM Plex Math Mono", weight: 400, style: "normal", file: MATH, range: "U+25BA, U+25C4", sizeAdjust: "58.59375%" },
];

// ---------------------------------------------------------------------------
// Flowcharts. A diagram block holds its mermaid source in a <pre>; only a
// report that has one loads mermaid (bundled from node_modules, injected
// inline: the print browser fetches nothing). Each diagram is parsed, drawn
// and checked to show every label before it replaces its <pre>; any failure
// leaves the source panel, so no text is ever lost and one bad diagram never
// costs the report its design. Only a hang throws (the route then prints
// the previous design).
// ---------------------------------------------------------------------------

const MERMAID_JS = "node_modules/mermaid/dist/mermaid.min.js";
const DIAGRAM_TIMEOUT_MS = 10_000;

const MERMAID_CONFIG = {
  startOnLoad: false,
  securityLevel: "strict",
  suppressErrorRendering: true,
  theme: "base",
  fontFamily: "IBM Plex Sans",
  flowchart: { curve: "basis", nodeSpacing: 24, rankSpacing: 36, padding: 12, wrappingWidth: 150 },
  themeVariables: {
    fontFamily: "IBM Plex Sans",
    fontSize: "12.5px",
    background: "#f6f1e8",
    primaryColor: "#fbf8f2",
    primaryBorderColor: "#e3dac8",
    primaryTextColor: "#24211b",
    lineColor: "#a89f8e",
  },
  // The design: rounded cream boxes, a black box where it starts, dashed
  // accent feedback arrows with their labels in the accent.
  themeCSS: [
    ".node rect { rx: 8px; ry: 8px; }",
    ".node.start rect { fill: #1c1914; stroke: #1c1914; }",
    ".node.start .nodeLabel, .node.start .nodeLabel p { color: #ffffff; }",
    ".nodeLabel p, .edgeLabel p { margin: 0; }",
    ".edge-pattern-dotted { stroke: #d35b34 !important; }",
    ".edgeLabel, .edgeLabel p { color: #d35b34; background-color: #f6f1e8; font-size: 11px; }",
  ].join(" "),
};

/** Runs in the page: draws every diagram it can (see above). */
async function drawDiagramsInBrowser(config: Record<string, unknown>): Promise<{ drawn: number; kept: number }> {
  type Mermaid = {
    initialize: (c: Record<string, unknown>) => void;
    parse: (s: string) => Promise<unknown>;
    render: (id: string, s: string) => Promise<{ svg: string }>;
  };
  const mermaid = (window as unknown as { mermaid: Mermaid }).mermaid;
  mermaid.initialize(config);
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const before = new Set(Array.from(document.body.children));
  let drawn = 0;
  let kept = 0;
  const sources = Array.from(document.querySelectorAll<HTMLElement>("pre.diagram-src"));
  for (let i = 0; i < sources.length; i++) {
    const pre = sources[i];
    const labels = JSON.parse(pre.dataset.labels ?? "[]") as string[];
    try {
      const source = pre.textContent ?? "";
      await mermaid.parse(source);
      const { svg } = await mermaid.render(`diagram-${i}`, source);
      const holder = document.createElement("div");
      holder.className = "diagram-svg";
      holder.innerHTML = svg;
      const text = norm(holder.textContent ?? "");
      if (!labels.length || labels.some((l) => !text.includes(norm(l)))) {
        kept += 1;
        continue;
      }
      pre.replaceWith(holder);
      drawn += 1;
    } catch {
      kept += 1;
    }
  }
  // mermaid's scratch elements are not report content.
  Array.from(document.body.children).forEach((el) => {
    if (!before.has(el)) el.remove();
  });
  return { drawn, kept };
}

async function drawDiagrams(page: Page): Promise<void> {
  let js: string;
  try {
    js = await fs.readFile(path.join(process.cwd(), MERMAID_JS), "utf-8");
  } catch (err) {
    console.warn("[PDF v2] mermaid is missing; diagrams print as their source:", err);
    return;
  }
  const tag = await page.addScriptTag({ content: js });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Diagrams took over ${DIAGRAM_TIMEOUT_MS} ms; no PDF printed`)), DIAGRAM_TIMEOUT_MS);
  });
  try {
    const { drawn, kept } = await Promise.race([page.evaluate(drawDiagramsInBrowser, MERMAID_CONFIG), timeout]);
    console.log(`[PDF v2] Diagrams: ${drawn} drawn, ${kept} kept as source`);
  } finally {
    clearTimeout(timer);
  }
  await tag.evaluate((el) => el.remove());
}

async function loadFontFaceCss(): Promise<string> {
  const data = new Map<string, Promise<string>>();
  const load = (file: string) => {
    if (!data.has(file)) data.set(file, fs.readFile(path.join(process.cwd(), file)).then((b) => b.toString("base64")));
    return data.get(file)!;
  };
  const rules = await Promise.all(
    FONT_FACES.map(async (f) => {
      const extra = (f.range ? ` unicode-range: ${f.range};` : "") + (f.sizeAdjust ? ` size-adjust: ${f.sizeAdjust};` : "");
      return `@font-face { font-family: '${f.family}'; font-style: ${f.style}; font-weight: ${f.weight};${extra} src: url(data:font/woff2;base64,${await load(f.file)}) format('woff2'); }`;
    })
  );
  return rules.join("\n");
}

// ---------------------------------------------------------------------------
// Browser-side pagination pass. Runs inside Chromium via page.evaluate; must
// be self-contained (no closures over outer scope, only DOM APIs).
// ---------------------------------------------------------------------------

// The cover comes first (render.ts).
const FIRST_CONTENT_PAGE = 1;

interface PaginateConfig {
  baseIndex: number; // first content page's absolute index (cover=0, content starts at 1)
  clientShortName: string;
  sections: Record<string, { runningHeader: string; startsNewPage: boolean }>;
}

interface PaginateResult {
  sectionFirstPage: Record<string, number>;
  failures: string[];
  totalContentPages: number;
}

function paginateInBrowser(cfg: PaginateConfig): PaginateResult {
  const pad2 = (n: number) => String(n).padStart(2, "0");

  const template = document.getElementById("page-template") as HTMLElement;
  const bodyProbe = template.querySelector(".page-body") as HTMLElement;
  // A small safety margin: summing several independently-measured block
  // heights can drift a few px from the final laid-out total by subpixel
  // rounding. Without slack that occasionally tips a page a hair over,
  // which the overflow check would then (correctly) flag.
  const SAFETY_MARGIN_PX = 16;
  const availableHeight = bodyProbe.getBoundingClientRect().height - SAFETY_MARGIN_PX;
  // The smallest piece of a block worth starting at the bottom of a page.
  const MIN_PIECE_PX = 48;
  // FLOW_KINDS always split to fill the rest of a page. GAP_KINDS split
  // only when moving them whole would leave more than GAP_FRACTION of the
  // page empty (a long Bioenergetic Implication after a short list would
  // otherwise strand a mostly blank page), and only at a unit boundary that
  // keeps at least one unit of body with the title. Every other block moves
  // whole and is split only when it is taller than a page. splitBlock cuts
  // before a unit (UNIT_SEL), else inside the first unit at a word.
  const FLOW_KINDS = ["lead", "referenceColumns"];
  const GAP_KINDS = ["darkPanel", "card", "supplementCard", "diagnosticCard", "dayTimeline"];
  const GAP_FRACTION = 0.25;
  // Split points: a block is only ever cut before one of these.
  // A supplement card's dosage row and Notes label are units too, so it can
  // split between its dosage and its notes.
  const UNIT_SEL = "p, li, tr, pre, blockquote, h4, .rc-group, .rc-item, .marker-row, .symptom-row, .test-reading-row, .card, .supplement-triple, .supplement-notes-label, .timeline-item";

  const container = document.getElementById("pages-container") as HTMLElement;
  const reservoir = document.getElementById("reservoir") as HTMLElement;
  const queue: HTMLElement[] = Array.from(reservoir.children) as HTMLElement[];

  // Measure every block once, in one layout pass. Placing a block after
  // that only moves it (no layout reads), so pagination costs one layout
  // plus a few per block that has to be split.
  const heights = new Map<HTMLElement, number>();
  for (const b of queue) heights.set(b, b.getBoundingClientRect().height);
  const heightOf = (b: HTMLElement): number => {
    let h = heights.get(b);
    if (h === undefined) {
      h = b.getBoundingClientRect().height;
      heights.set(b, h);
    }
    return h;
  };

  const failures: string[] = [];
  const sectionFirstPage: Record<string, number> = {};

  let pageIdx = cfg.baseIndex;
  let currentBodyEl: HTMLElement | null = null;
  let used = 0;
  let lastSectionId: string | null = null;

  function newPage(runningHeader: string): void {
    const clone = template.cloneNode(true) as HTMLElement;
    clone.removeAttribute("style");
    clone.className = "page";
    clone.id = `page-${pageIdx}`;
    (clone.querySelector(".rh-left") as HTMLElement).textContent = runningHeader;
    (clone.querySelector(".rh-right") as HTMLElement).textContent = cfg.clientShortName;
    // Printed numbers match the PDF viewer's: the cover is page 1.
    (clone.querySelector(".rf-num") as HTMLElement).textContent = pad2(pageIdx + 1);
    const bodyEl = clone.querySelector(".page-body") as HTMLElement;
    bodyEl.innerHTML = "";
    container.appendChild(clone);
    currentBodyEl = bodyEl;
    used = 0;
    pageIdx += 1;
  }

  function place(block: HTMLElement): void {
    currentBodyEl!.appendChild(block);
    used += heightOf(block);
  }

  // Moves everything from the range's start to the end of `block` into a
  // new block (the remainder), left in the reservoir to be placed next.
  // Range.extractContents clones every element the cut passes through, so
  // both halves stay well formed (a card, list or table continues as one).
  function extractRest(block: HTMLElement, range: Range): HTMLElement {
    range.setEnd(block, block.childNodes.length);
    const chain: Element[] = [];
    for (let n: Node | null = range.startContainer; n && n !== block; n = n.parentNode) {
      if (n.nodeType === Node.ELEMENT_NODE) chain.unshift(n as Element);
    }
    const rest = block.cloneNode(false) as HTMLElement;
    rest.appendChild(range.extractContents());
    // The remainder's leading elements are the clones of `chain`, in order.
    let clone = rest.firstElementChild;
    for (let i = 0; i < chain.length && clone; i++, clone = clone.firstElementChild) {
      const orig = chain[i];
      if (orig.tagName === "OL") {
        const kept = Array.from(orig.children).filter((c) => c.tagName === "LI").length;
        const splitInsideItem = chain[i + 1]?.tagName === "LI";
        (clone as HTMLOListElement).start = (orig as HTMLOListElement).start + kept - (splitInsideItem ? 1 : 0);
      } else if (orig.tagName === "LI") {
        (clone as HTMLElement).style.listStyleType = "none"; // continuation of the same item
      } else if (orig.tagName === "TABLE") {
        const thead = orig.querySelector("thead");
        if (thead && !clone.querySelector("thead")) {
          const repeat = thead.cloneNode(true) as HTMLElement;
          repeat.setAttribute("data-chrome", ""); // repeated header, not report text
          clone.insertBefore(repeat, clone.firstChild);
        }
      }
    }
    reservoir.appendChild(rest);
    heights.delete(block);
    return rest;
  }

  // Splits `block` so its head is at most `limit` px tall. Tries unit
  // boundaries first (binary search on how many units the head keeps),
  // then a word boundary inside the first unit. Returns the remainder, or
  // null when no split is possible.
  function splitBlock(block: HTMLElement, limit: number, keepBody = false): HTMLElement | null {
    const hasTextBefore = (u: Element): boolean => {
      const r = document.createRange();
      r.setStart(block, 0);
      r.setEndBefore(u);
      return r.toString().trim().length > 0;
    };
    // A label ("Notes", a field label) directly above a unit stays with it:
    // on a gap split the cut never falls between them.
    const afterLabel = (u: Element): boolean => {
      const prev = u.previousElementSibling ?? u.parentElement?.previousElementSibling;
      return !!prev && prev.matches(".supplement-notes-label, .label");
    };
    const units = (Array.from(block.querySelectorAll(UNIT_SEL)) as HTMLElement[]).filter((u) => hasTextBefore(u) && !(keepBody && afterLabel(u)));
    const headHeight = (k: number): number => {
      units.forEach((u, i) => (u.style.display = i >= k ? "none" : ""));
      return block.getBoundingClientRect().height;
    };
    // units[k] is the first unit moved to the remainder; the head keeps
    // everything before it. Head height grows with k, so binary search.
    let lo = 0;
    let hi = units.length - 1;
    let best = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (headHeight(mid) <= limit) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    units.forEach((u) => (u.style.display = ""));
    // A head holding only the title or kicker is not worth leaving behind.
    if (keepBody && best < 1) return null;
    if (best >= 0) {
      const r = document.createRange();
      r.setStartBefore(units[best]);
      return extractRest(block, r);
    }

    // No unit boundary fits: cut at the last word whose line still fits.
    const top = block.getBoundingClientRect().top;
    const words: Array<{ node: Text; offset: number }> = [];
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode() as Text | null; t; t = walker.nextNode() as Text | null) {
      const re = /\S+/g;
      for (let m = re.exec(t.data); m; m = re.exec(t.data)) words.push({ node: t, offset: m.index });
    }
    const bottomOf = (w: { node: Text; offset: number }): number => {
      const r = document.createRange();
      r.setStart(w.node, w.offset);
      r.setEnd(w.node, Math.min(w.offset + 1, w.node.data.length));
      return r.getBoundingClientRect().bottom - top;
    };
    // Room for the closing padding/border of the boxes the cut passes through.
    const lineLimit = limit - 24;
    let first = -1; // first word that does not fit
    lo = 1;
    hi = words.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (bottomOf(words[mid]) > lineLimit) {
        first = mid;
        hi = mid - 1;
      } else {
        lo = mid + 1;
      }
    }
    if (first <= 0) return null;
    const r = document.createRange();
    r.setStart(words[first].node, words[first].offset);
    return extractRest(block, r);
  }

  while (queue.length) {
    const block = queue.shift() as HTMLElement;
    const sectionId = block.dataset.section as string;
    const kind = block.dataset.kind || "block";
    const sectionMeta = cfg.sections[sectionId];
    const runningHeader = sectionMeta ? sectionMeta.runningHeader : "";

    const isNewSection = sectionId !== lastSectionId;
    lastSectionId = sectionId;
    if (!currentBodyEl || (isNewSection && sectionMeta && sectionMeta.startsNewPage)) newPage(runningHeader);
    if (sectionFirstPage[sectionId] === undefined) sectionFirstPage[sectionId] = pageIdx - 1;

    const h = heightOf(block);
    const room = availableHeight - used;

    if (h <= room + 0.5) {
      // Keep a heading with the start of what follows it.
      const next = queue[0];
      if ((kind === "fallbackHeading" || kind === "groupHeader") && used > 0 && next && next.dataset.section === sectionId) {
        const nh = heightOf(next);
        const need = FLOW_KINDS.includes(next.dataset.kind || "") || nh > availableHeight ? Math.min(nh, MIN_PIECE_PX) : nh;
        if (h + need > room + 0.5) {
          newPage(runningHeader);
        }
      }
      place(block);
      continue;
    }

    if (used > 0) {
      const gap = GAP_KINDS.includes(kind) && room > availableHeight * GAP_FRACTION;
      if ((FLOW_KINDS.includes(kind) || gap) && room >= MIN_PIECE_PX) {
        const rest = splitBlock(block, room, gap);
        if (rest) {
          place(block);
          queue.unshift(rest);
          newPage(runningHeader);
          continue;
        }
      }
      newPage(runningHeader);
      queue.unshift(block);
      continue;
    }

    // Taller than a whole page: split wherever it has to.
    const rest = splitBlock(block, availableHeight);
    place(block);
    if (rest) {
      queue.unshift(rest);
      newPage(runningHeader);
    } else {
      failures.push(`${kind} in section "${sectionId}" does not fit on a page (${Math.round(h)}px tall) and could not be split`);
    }
  }

  return {
    sectionFirstPage,
    failures,
    totalContentPages: pageIdx - cfg.baseIndex,
  };
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

/** Paginates `doc` in Chromium and prints it. `beforePrint` sees the final
 *  paginated page (scripts take screenshots there) and may throw to stop the
 *  print. Throws on any placement or overflow failure. */
export async function renderDocument(
  doc: ReportDocumentT,
  beforePrint?: (page: Page, html: string, pages: number) => Promise<void> | void
): Promise<{ pdf: Uint8Array; pages: number; html: string }> {
  const shellHtml = renderDocumentShell(doc).replace("<style>", `<style>${await loadFontFaceCss()}\n`);
  const browser = await launchBrowser();

  try {
    const page = await browser.newPage();
    // Everything the page needs is inline (fonts are data: URLs); a report
    // can never make the print browser fetch anything.
    await page.setRequestInterception(true);
    page.on("request", (req) => (req.url().startsWith("data:") ? req.continue() : req.abort()));
    await page.setViewport({ width: 900, height: 1200, deviceScaleFactor: 2 });
    // Measure and place blocks under the same media type used for the final
    // PDF: Chromium's multi-column balancing (used by referenceColumns) can
    // differ subtly between screen and print, and a mismatch here would mean
    // pagination decisions don't match what actually gets printed.
    await page.emulateMediaType("print");
    // puppeteer 24.43 dropped networkidle0 from setContent's waitUntil type;
    // waitForNetworkIdle's defaults are equivalent (as in ../lib/generatePdf.ts).
    await page.setContent(shellHtml, { waitUntil: "load" });
    await page.waitForNetworkIdle();

    // tsx/esbuild sometimes wraps named local functions with a `__name(fn, "fn")`
    // helper call for name-preservation. That helper lives in esbuild's runtime,
    // not in the page, so a raw Function.prototype.toString() serialization of
    // paginateInBrowser (which is how Puppeteer sends it to Chromium) can
    // reference an undefined `__name`. Defining a no-op global here, via a
    // plain string (never passed through esbuild), makes that reference resolve.
    await page.evaluate("window.__name = window.__name || function(fn) { return fn; };");
    // Measure and print with the real fonts, never a fallback that is swapped
    // later. Every face is loaded now, including ones no text uses yet (the
    // contents page, a unicode-range face), so none can still be loading when
    // the page prints.
    await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())).then(() => undefined));
    // Flowcharts are drawn with the real fonts, before anything is measured.
    if (shellHtml.includes('class="diagram-src"')) await drawDiagrams(page);

    console.log("[PDF v2] Paginating...");
    const result = await page.evaluate(paginateInBrowser, {
      baseIndex: FIRST_CONTENT_PAGE,
      clientShortName: doc.meta.clientShortName,
      sections: sectionMetaForPagination(doc),
    });

    const pages = FIRST_CONTENT_PAGE + result.totalContentPages;
    await page.evaluate(() => {
      document.getElementById("page-template")?.remove();
      document.getElementById("reservoir")?.remove();
    });

    // Only the pages print: nothing else may be left in the body.
    const outside = await page.evaluate(() =>
      Array.from(document.body.children)
        .filter((el) => el.id !== "pages-container")
        .map((el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ""))
    );
    if (outside.length) throw new Error(`Stray content outside the pages; no PDF printed: ${outside.join(", ")}`);

    const html = await page.content();
    await beforePrint?.(page, html, pages);

    // Any page body taller than its page, or any block wider than its box,
    // would be clipped in the PDF.
    const overflowing = await page.evaluate(() => {
      const out: string[] = [];
      document.querySelectorAll<HTMLElement>(".page").forEach((pg) => {
        const body = pg.querySelector<HTMLElement>(".page-body");
        if (body && body.scrollHeight > body.clientHeight + 1) out.push(`${pg.id} is taller than its page`);
        pg.querySelectorAll<HTMLElement>(".block").forEach((b) => {
          if (b.scrollWidth > b.clientWidth + 1) out.push(`${pg.id}: a ${b.dataset.kind} block is wider than the page`);
        });
      });
      return out;
    });
    const problems = [...result.failures, ...overflowing];
    if (problems.length) throw new Error(`Layout failed; no PDF printed:\n  - ${problems.join("\n  - ")}`);

    console.log("[PDF v2] Printing...");
    const pdf = await page.pdf({
      format: "Letter",
      printBackground: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
      preferCSSPageSize: true,
      displayHeaderFooter: false,
    });
    const strays = nonPlexFonts(pdf);
    if (strays.length) throw new Error(`Font check failed; the PDF embeds non-Plex fonts: ${strays.join(", ")}`);
    return { pdf, pages, html };
  } finally {
    await browser.close();
  }
}

/** The app's PDF: converts the report markdown, paginates, and prints only
 *  when the printed pages hold the markdown verbatim. Throws otherwise. */
export async function renderReportPdf(
  markdown: string,
  meta: { reportDate: string; clientName?: string; title?: string }
): Promise<{ pdf: Uint8Array; pages: number }> {
  const doc = markdownToDocument(markdown, meta);
  const { pdf, pages } = await renderDocument(doc, (_page, html) => {
    const { misses } = checkVerbatim(markdown, html);
    if (misses.length) {
      const list = misses.map((m) => `[${m.kind}] line ${m.line}: ${m.text.slice(0, 120)}`);
      throw new Error(`Verbatim check failed; no PDF printed:\n  - ${list.join("\n  - ")}`);
    }
  });
  return { pdf, pages };
}
