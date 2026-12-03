// lib/pdf/v2/render.ts
//
// Renders a ReportDocument (see schema.ts) to a full HTML document string.
// Plain functions returning HTML strings; no framework, no client JS.
//
// Text the renderer (or the converter) makes up rather than copying from the
// report (labels such as "Provider", marker notes, running headers, page
// numbers, the cover and contents pages) carries a data-chrome attribute, as
// do designed-table header labels (a header row the check exempts). The
// verbatim check (verbatim.ts) strips those elements, so
// made-up text can never stand in for a dropped piece of the report.

import { PRISM_MARK_PNG } from "./logo";
import { ReportDocument, type BlockT, type MetaT, type ReportDocumentT } from "./schema";
import { STYLES } from "./styles";
import { icon, tintOf } from "./icons";
import { parseMarker } from "./markers";
import { md } from "./markdown";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---------------------------------------------------------------------------
// Block renderers
// ---------------------------------------------------------------------------

function renderCoverPage(meta: MetaT): string {
  return `
  <div class="cover-body">
    <div class="cover-logo">
      <img class="cover-mark" src="${PRISM_MARK_PNG}" alt="Prism" />
      <div class="word">PRISM HEALTH</div>
    </div>
    <div class="cover-badge">ROOT-CAUSE<br/>REVIEW</div>
    <div class="cover-arcs"></div>
    <div class="cover-mid"></div>
    <div class="cover-bottom">
      <div class="cover-report-date">${esc(meta.title.toUpperCase())}</div>
      <h1 class="cover-title">Your Health<br/>Assessment</h1>
      <div class="cover-tagline">${esc(meta.tagline)}</div>
      <div class="cover-meta">
        ${
          // The condition quizzes are anonymous: leave the name out rather
          // than print an empty field. (Differs from prism_reports, where a
          // report always has a client.)
          meta.clientShortName
            ? `<div><div class="label">Name</div><div class="value">${esc(meta.clientShortName)}</div></div>`
            : ""
        }
        <div><div class="label">Completed</div><div class="value">${esc(meta.reportDate)}</div></div>
        <div><div class="label">Prepared By</div><div class="value">${esc(meta.preparedBy)}</div></div>
      </div>
      <div class="cover-foot">
        <div><div class="label">Analysis Framework</div><div class="value">${esc(meta.analysisFramework)}</div></div>
        <div><div class="label">Important</div><div class="value">${esc(meta.disclaimer)}</div></div>
      </div>
    </div>
  </div>`;
}

/** Renders the contents block once page numbers are known (see generate.ts). */
export function renderContents(
  doc: ReportDocumentT,
  pageNumberFor: (sectionId: string) => string,
  totalPages: number
): string {
  const entries = doc.sections.flatMap((s) =>
    (s.toc ?? []).map((t) => ({ t, num: pageNumberFor(s.id) }))
  );
  const mid = Math.ceil(entries.length / 2);
  const colHtml = (list: typeof entries) =>
    list
      .map(({ t, num }) => {
        return `<div class="toc-entry level-${t.level}">
          ${t.number ? `<span class="toc-num">${esc(t.number)}</span>` : ""}
          <span>${esc(t.title)}</span>
          <span class="toc-dots"></span>
          <span class="toc-page">${num}</span>
        </div>`;
      })
      .join("");

  return `
  <div class="contents-head-row">
    <div>
      <div class="contents-title">Contents</div>
    </div>
    <div class="contents-sub">${totalPages} pages</div>
  </div>
  <div class="contents-cols">
    <div>${colHtml(entries.slice(0, mid))}</div>
    <div>${colHtml(entries.slice(mid))}</div>
  </div>`;
}

function renderHowToRead(b: Extract<BlockT, { type: "howToRead" }>): string {
  const dots = b.markerStatus
    .map(
      (s) =>
        `<div class="legend-row"><span class="legend-dot" style="background:var(--${toneVar(s.tone)})"></span>${esc(s.label)}</div>`
    )
    .join("");
  return `
  <div class="how-to-read">
    <div>
      <div class="col-label">Marker Status</div>
      ${dots}
    </div>
    <div>
      <div class="col-label">Marker Bar</div>
      <div class="mini-bar-track"><div class="mini-bar-band" style="left:15%;right:45%"></div><div class="mini-bar-tick" style="left:62%"></div></div>
      <div class="note">${esc(b.markerBarNote)}</div>
    </div>
    <div>
      <div class="col-label">Bioenergetic Implication</div>
      <div class="black-pill">${icon("zap")} ${esc(b.blackPanelLabel)}</div>
      <div class="note">${esc(b.blackPanelNote)}</div>
    </div>
  </div>`;
}

function toneVar(t: string): string {
  if (t === "good") return "good";
  if (t === "warning") return "warn";
  if (t === "danger") return "danger";
  return "ink-faint";
}

function renderPageTitle(b: Extract<BlockT, { type: "pageTitle" }>): string {
  // Pattern head, in reading order: eyebrow, numeral, title (the grid puts
  // the numeral on the left). A numeral taken from the heading is report
  // text and has to sit right before the rest of its heading; only its
  // padding zero is decoration.
  const n = b.bigNumber ?? "";
  const pad = /^\d\D*$/.test(n) ? `<span data-chrome>0</span>` : "";
  const numeral = `<div class="pattern-num-big"${b.numberFromHeading ? "" : " data-chrome"}>${pad}${esc(n)}</div>`;
  const left = b.bigNumber
    ? `<div class="tag-row">
         ${b.tag ? `<span class="severity-tag ${b.tag.severity}">${esc(b.tag.label)}</span>` : ""}
         ${b.eyebrow ? `<span class="eyebrow inline">${esc(b.eyebrow)}</span>` : ""}
       </div>
       ${numeral}
       <h1>${esc(b.title)}</h1>`
    : `${b.icon ? `<div class="page-title-icon">${icon(b.icon)}</div>` : ""}
       <div>
         ${b.eyebrow ? `<div class="eyebrow">${esc(b.eyebrow)}</div>` : ""}
         <h1>${esc(b.title)}</h1>
       </div>`;
  return `
  <div class="page-title-block${b.bigNumber ? " pattern-head" : ""}">
    <div class="page-title-left">${left}</div>
    <div class="page-title-right" data-chrome>
      ${b.metric ? `<div class="page-title-metric">${esc(b.metric)}</div><div class="page-title-metric-label">${esc(b.metricLabel ?? "")}</div>` : b.subtitle ? `<div class="page-subtitle">${esc(b.subtitle)}</div>` : ""}
    </div>
  </div>`;
}

function renderLead(b: Extract<BlockT, { type: "lead" }>): string {
  return `<div class="lead md">${md(b.body)}</div>`;
}

function renderDarkPanel(b: Extract<BlockT, { type: "darkPanel" }>): string {
  return `
  <div class="dark-panel">
    <div class="kicker">${b.icon ? icon(b.icon) : icon("zap")} ${esc(b.kicker)}</div>
    ${b.title ? `<h2>${esc(b.title)}</h2>` : ""}
    <div class="md">${md(b.body)}</div>
  </div>`;
}

function renderSimpleCard(c: {
  kicker?: string;
  icon?: string;
  title?: string;
  body: string;
  tone?: string;
  steps?: { icon: string; body: string }[];
}, footerLink?: string): string {
  const tile = c.icon ? `<div class="card-icon icon-tile ${tintOf(c.icon)}">${icon(c.icon)}</div>` : "";
  const kicker = c.kicker ? `<div class="kicker" data-chrome>${esc(c.kicker)}</div>` : "";
  const title = c.title ? `<h3>${esc(c.title)}</h3>` : "";
  // An icon with a title and no kicker sits beside the title, as in the design.
  const head = tile && title && !kicker ? `<div class="card-head">${tile}${title}</div>` : `${tile}${kicker}${title}`;
  const steps = c.steps?.length
    ? `<div class="card-steps">${c.steps
        .map((s) => `<div class="card-step"><span class="step-icon">${icon(s.icon)}</span><div class="md">${md(s.body, true)}</div></div>`)
        .join("")}</div>`
    : "";
  return `
  <div class="card${c.tone ? ` tone-${c.tone}` : ""}">
    ${head}
    ${steps}
    ${c.body.trim() ? `<div class="md">${md(c.body)}</div>` : ""}
    ${footerLink ? `<span class="footer-link">${esc(footerLink)}</span>` : ""}
  </div>`;
}

function renderCard(b: Extract<BlockT, { type: "card" }>): string {
  return renderSimpleCard(b, b.footerLink);
}

function renderCardRow(b: Extract<BlockT, { type: "cardRow" }>): string {
  const cols = b.columns ?? b.cards.length;
  return `<div class="card-row cols-${cols}">${b.cards.map((c) => renderSimpleCard(c)).join("")}</div>`;
}

function renderNumberedChips(b: Extract<BlockT, { type: "numberedChips" }>): string {
  return `
  ${b.heading ? `<div class="section-label">${esc(b.heading)}</div>` : ""}
  <div class="numbered-chips${b.dark ? " dark" : ""}">
    ${b.items
      .map(
        (it) => `<div class="chip-step"><div class="num">${esc(it.number)}</div><div class="label">${esc(it.label)}</div></div>`
      )
      .join("")}
  </div>`;
}

function renderStatTiles(b: Extract<BlockT, { type: "statTiles" }>): string {
  return `
  ${b.heading ? `<div class="section-label">${esc(b.heading)}</div>` : ""}
  <div class="stat-tiles" style="grid-template-columns: repeat(${b.tiles.length}, 1fr);">
    ${b.tiles
      .map(
        (t) => `<div class="stat-tile${t.tone ? ` tone-${t.tone}` : ""}${t.dark ? " dark" : ""}">
          <div class="value">${esc(t.value)}${t.unit ? `<span class="unit">${esc(t.unit)}</span>` : ""}</div>
          <div class="label">${esc(t.label)}</div>
        </div>`
      )
      .join("")}
  </div>`;
}

function renderPatternList(b: Extract<BlockT, { type: "patternList" }>): string {
  return `
  ${b.heading ? `<div class="section-label">${esc(b.heading)}</div>` : ""}
  <div class="pattern-list">
    ${b.items
      .map(
        (it) => `<div class="pattern-row">
          <div class="pattern-icon">${icon(it.icon)}</div>
          <div class="pattern-num">${esc(it.number)}</div>
          <div class="pattern-body">
            <div class="title">${esc(it.title)}</div>
            <div class="one-liner">${esc(it.oneLiner)}</div>
          </div>
          <div class="pattern-right">
            <div class="severity-tag ${it.severity}">${esc(it.severityLabel)}</div>
            <div class="pattern-metric">${esc(it.metric)}</div>
          </div>
        </div>`
      )
      .join("")}
  </div>`;
}

function renderMarkerBar(rangeText: string, valueText: string): string {
  const p = parseMarker(rangeText, valueText);
  if (!p.bar) return "";
  const bandLo = (p.bandLo ?? 0) * 100;
  const bandHi = (p.bandHi ?? 1) * 100;
  const tick = p.resultPos === null ? null : p.resultPos * 100;
  return `
  <div class="marker-bar-track">
    <div class="marker-bar-band" style="left:${bandLo}%;right:${100 - bandHi}%"></div>
    ${tick !== null ? `<div class="marker-bar-tick ${p.status}" style="left:${tick}%"></div>` : ""}
  </div>`;
}

const TONED = new Set(["good", "danger"]);

// A marker row's cells are emitted in the source table's column order (the
// design places them by CSS grid area), so the text keeps its order.
function renderMarkerPanel(b: Extract<BlockT, { type: "markerPanel" }>): string {
  const legend = b.legend
    ? `<div class="marker-legend" data-chrome><span>Prism target range</span><span>Your result</span></div>`
    : "";
  const order = b.columns ?? ["name", "range", "value"];
  const groups = b.groups
    .map((g) => {
      const rows = g.markers
        .map((m) => {
          const p = parseMarker(m.range, m.value);
          const note = m.note ?? p.note;
          const value =
            m.textOnly || p.text
              ? `<span class="marker-text-chip${TONED.has(p.status) ? ` ${p.status}` : ""}">${esc(m.value)}</span>`
              : `<span class="value">${esc(m.value)}${m.unit ? " " + esc(m.unit) : ""}</span>`;
          const cells: Record<string, string> = {
            name: `<div class="m-name">${esc(m.name)}</div>`,
            range: `<div class="m-range">${rangePrefix(m.range)}${esc(m.range)}</div>`,
            value: `<div class="m-value">${value}</div>`,
          };
          return `<div class="marker-row">
            ${order.map((k) => cells[k]).join("")}
            <div class="m-bar">${renderMarkerBar(m.range, m.value)}</div>
            ${note ? `<div class="m-note ${p.status}" data-chrome>${esc(note)}</div>` : ""}
          </div>`;
        })
        .join("");
      return `${g.label ? `<div class="marker-group-label">${esc(g.label)}</div>` : ""}${rows}`;
    })
    .join("");
  return `<div class="marker-panel">${legend}${groups}</div>`;
}

function rangePrefix(range: string): string {
  return /^[<>]|to|-/.test(range) ? `<span data-chrome>Prism range </span>` : "";
}

function renderSymptomRatings(b: Extract<BlockT, { type: "symptomRatings" }>): string {
  const rows = b.items
    .map(
      (it) => `<div class="symptom-row">
        <div class="label">${esc(it.label)}</div>
        <div class="dot-row">${[1, 2, 3, 4, 5]
          .map((n) => `<span class="dot${n <= it.score ? " filled" : ""}"></span>`)
          .join("")}<span class="dot-score">${it.score}/5</span></div>
      </div>${it.note ? `<div class="symptom-row-note md">${md(it.note, true)}</div>` : ""}`
    )
    .join("");
  const notes = b.notes?.length
    ? `<div class="symptom-notes">${b.notes.map((n) => `<div class="md">${md(n, true)}</div>`).join("")}</div>`
    : "";
  return `${b.heading ? `<div class="section-label" data-chrome>${esc(b.heading)}</div>` : ""}<div class="symptom-ratings">${rows}${notes}</div>`;
}

function renderTestReadings(b: Extract<BlockT, { type: "testReadings" }>): string {
  const heading = b.heading ? `<div class="section-label" data-chrome>${esc(b.heading)}</div>` : "";
  const rows = b.items
    .map((it) => {
      const bar = it.bar ? renderMarkerBar(it.bar.range, it.bar.value) : "";
      const chip = it.chip
        ? `<span class="marker-text-chip ${it.chip.tone === "danger" ? "danger" : "good"}">${esc(it.chip.label)}</span>`
        : "";
      const value = chip || esc(it.value);
      return `<div class="test-reading-row${value ? "" : " text-row"}">
        <div class="test-reading-top"><div class="name md">${md(it.name, true)}</div>${value ? `<div class="value">${value}</div>` : ""}</div>
        ${bar}
        ${it.note ? `<div class="note md">${md(it.note, true)}</div>` : ""}
      </div>`;
    })
    .join("");
  return `${heading}<div class="test-readings">${rows}</div>`;
}

function renderStepFlow(b: Extract<BlockT, { type: "stepFlow" }>): string {
  const steps = b.steps
    .map((s) => `<div class="step-box"><div class="step-label">${esc(s.label)}</div><div class="step-body md">${md(s.body, true)}</div></div>`)
    .join("");
  return `
  ${b.heading ? `<div class="section-label">${esc(b.heading)}</div>` : ""}
  <div class="step-flow">
    ${steps}
    <div class="step-box result ${b.result.tone}"><div class="step-label">${esc(b.result.label)}</div><div class="step-body md">${md(b.result.body, true)}</div></div>
  </div>`;
}

function renderFindingCards(b: Extract<BlockT, { type: "findingCards" }>): string {
  const cols = b.columns ?? Math.min(2, b.items.length);
  const items = b.items
    .map(
      (it) => `<div class="finding-card">
        <div class="finding-head">
          <div class="finding-icon">${icon(it.icon)}</div>
          <h3>${esc(it.title)}</h3>
          <span class="finding-status tone-${it.status.tone}">${esc(it.status.label)}</span>
        </div>
        ${it.sections
          .map((s) => `<div class="finding-section"><div class="label">${esc(s.label)}</div><div class="md">${md(s.body)}</div></div>`)
          .join("")}
      </div>`
    )
    .join("");
  return `<div class="finding-cards cols-${cols}">${items}</div>`;
}

function renderCallout(b: Extract<BlockT, { type: "calloutWarning" }>): string {
  return `
  <div class="callout ${b.tone}">
    ${b.kicker ? `<div class="kicker" data-chrome>${b.icon ? icon(b.icon) : icon("alert-triangle")} ${esc(b.kicker)}</div>` : ""}
    ${b.title ? `<h3>${esc(b.title)}</h3>` : ""}
    <div class="md">${md(b.body)}</div>
  </div>`;
}

function renderDecisionQuestions(b: Extract<BlockT, { type: "decisionQuestions" }>): string {
  return b.items
    .map(
      (it) => `<div class="decision-q">
      <div class="q-label"><span class="q-num">${esc(it.qNumber)}</span>${esc(it.question)}</div>
      <div class="decision-answers">
        <div class="decision-answer if-yes"><div class="a-label">${esc(it.ifYes.label)}</div><div class="md">${md(it.ifYes.body)}</div></div>
        <div class="decision-answer if-no"><div class="a-label">${esc(it.ifNo.label)}</div><div class="md">${md(it.ifNo.body)}</div></div>
      </div>
    </div>`
    )
    .join("");
}

type RowItem = { title: string; provider: string; fields?: { label: string; value: string }[] };

/** The item lines of a card whose table listed several items: the icon on
 *  the first line, then each item's title, provider and further cells. */
function renderCardRows(rows: RowItem[], iconName: string, tileClass: string): string {
  return `<div class="card-rows">${rows
    .map(
      (r, i) => `<div class="card-row-item">
        ${i === 0 ? `<div class="${tileClass} icon-tile ${tintOf(iconName)}">${icon(iconName)}</div>` : `<div></div>`}
        <h3 class="md">${md(r.title, true)}</h3>
        <div class="cri-provider"><span data-chrome>Provider: </span>${md(r.provider, true)}${(r.fields ?? [])
          .map((f) => ` <span data-chrome>· ${esc(f.label)}:</span> ${md(f.value, true)}`)
          .join("")}</div>
      </div>`
    )
    .join("")}</div>`;
}

function renderDiagnosticCard(b: Extract<BlockT, { type: "diagnosticCard" }>): string {
  const outcomes = b.outcomes
    ? `<div class="diagnostic-outcomes">${b.outcomes
        .map((o) => `<div class="decision-answer if-${o.tone === "good" ? "no" : "yes"}"><div class="a-label">${esc(o.label)}</div><div class="md">${md(o.body)}</div></div>`)
        .join("")}</div>`
    : "";
  if (b.more?.length) {
    return `
  <div class="diagnostic-card">
    ${renderCardRows([{ title: b.title, provider: b.provider, fields: b.fields }, ...b.more], b.icon, "diagnostic-icon")}
    ${b.body.trim() ? `<div class="body md">${md(b.body)}</div>` : ""}
    ${b.note ? `<div class="diagnostic-note">${icon("info")} <div class="md">${md(b.note, true)}</div></div>` : ""}
    ${outcomes}
  </div>`;
  }
  return `
  <div class="diagnostic-card">
    <div class="diagnostic-head">
      <div class="diagnostic-icon icon-tile ${tintOf(b.icon)}">${icon(b.icon)}</div>
      <div class="diagnostic-title-wrap"><h3 class="md">${md(b.title, true)}</h3>${b.subtitle ? `<div class="subtitle">${esc(b.subtitle)}</div>` : ""}</div>
      ${b.priority ? `<div class="diagnostic-priority">${esc(b.priority)}</div>` : ""}
    </div>
    <div class="diagnostic-meta">
      <div><div class="label" data-chrome>Provider</div><div class="value md">${md(b.provider, true)}</div></div>
      ${b.triggeredBy ? `<div><div class="label" data-chrome>Triggered By</div><div class="value">${esc(b.triggeredBy)}</div></div>` : ""}
      ${(b.fields ?? []).map((f) => `<div><div class="label" data-chrome>${esc(f.label)}</div><div class="value md">${md(f.value, true)}</div></div>`).join("")}
    </div>
    ${b.body.trim() ? `<div class="body md">${md(b.body)}</div>` : ""}
    ${b.note ? `<div class="diagnostic-note">${icon("info")} <div class="md">${md(b.note, true)}</div></div>` : ""}
    ${outcomes}
  </div>`;
}

function renderCodeList(b: Extract<BlockT, { type: "codeList" }>): string {
  return `
  <div class="code-list">
    <div class="intro md">${md(b.intro, true)}</div>
    ${b.codes
      .map((c) => `<div class="code-row"><span class="code-pill">${esc(c.code)}</span><span class="label md">${md(c.label, true)}</span></div>`)
      .join("")}
  </div>`;
}

function renderChecklist(b: Extract<BlockT, { type: "checklist" }>): string {
  return `
  <div class="checklist">
    ${b.items
      .map((it) => `<div class="checklist-item">${it.icon ? `<div class="icon">${icon(it.icon)}</div>` : ""}<div class="md">${md(it.body, true)}</div></div>`)
      .join("")}
  </div>`;
}

function renderMacroTargets(b: Extract<BlockT, { type: "macroTargets" }>): string {
  const tiles = b.tiles
    .map((t) => `<div class="macro-tile"><div class="value">${esc(t.value)}</div><div class="label">${esc(t.label)}</div></div>`)
    .join("");
  const highlight = b.highlight
    ? `<div class="macro-tile highlight"><div class="value">${esc(b.highlight.value)}</div><div class="label">${esc(b.highlight.label)}</div></div>`
    : "";
  return `${b.heading ? `<div class="section-label">${esc(b.heading)}</div>` : ""}<div class="macro-targets">${tiles}${highlight}</div>`;
}

function renderChipGroups(b: Extract<BlockT, { type: "chipGroups" }>): string {
  const cols = b.columns
    .map(
      (col) => `<div class="chip-col ${col.tone}">
      <div class="col-title">${icon(col.tone === "good" ? "check" : "x")} ${esc(col.heading)}</div>
      ${col.groups
        .map(
          (g) => `<div class="group-label">${esc(g.label)}</div><div class="chip-row">${g.chips
            .map((c) => `<span class="chip">${esc(c)}</span>`)
            .join("")}</div>`
        )
        .join("")}
      ${col.note ? `<div class="note md">${md(col.note, true)}</div>` : ""}
    </div>`
    )
    .join("");
  return `<div class="chip-groups">${cols}</div>`;
}

function renderDayTimeline(b: Extract<BlockT, { type: "dayTimeline" }>): string {
  // The design's horizontal day fits up to six short entries; a longer day
  // runs down a vertical rail, one entry per row.
  const across = b.items.length <= 6 && b.items.every((it) => it.body.length <= 90);
  const items = b.items
    .map((it) => `<div class="timeline-item"><div class="timeline-dot"></div><div class="time">${esc(it.time)}</div><div class="body md">${md(it.body, true)}</div></div>`)
    .join("");
  return `
  <div class="day-timeline${across ? "" : " vertical"}">
    ${b.heading ? `<div class="heading">${esc(b.heading)}</div>` : ""}
    <div class="timeline-track"${across ? ` style="grid-template-columns: repeat(${b.items.length}, 1fr);"` : ""}>${items}</div>
  </div>`;
}

function renderDiagram(b: Extract<BlockT, { type: "diagram" }>): string {
  // generate.ts draws the flowchart from the source in the print browser and
  // replaces the <pre> with it; a diagram it cannot draw stays as source.
  return `<div class="diagram"><pre class="diagram-src" data-labels="${esc(JSON.stringify(b.labels))}">${esc(b.source)}</pre></div>`;
}

function renderSchedule(b: Extract<BlockT, { type: "schedule" }>): string {
  return `
  <div class="schedule">
    ${b.columns
      .map(
        (col) => `<div class="schedule-col">
        <div class="schedule-col-head">
          <div class="schedule-icon">${icon(col.icon)}</div>
          <div><div class="label">${esc(col.label)}</div>${col.sublabel ? `<div class="sublabel">${esc(col.sublabel)}</div>` : ""}</div>
        </div>
        ${col.items
          .map((it) => `<div class="schedule-item"><div class="name">${esc(it.name)}</div><div class="detail md">${md(it.detail, true)}</div></div>`)
          .join("")}
      </div>`
      )
      .join("")}
  </div>`;
}

function renderSupplementCard(b: Extract<BlockT, { type: "supplementCard" }>): string {
  const evidence = b.evidence?.length
    ? `<div class="evidence-row">${b.evidence.map((e) => `<span class="evidence-chip">${esc(e)}</span>`).join("")}</div>`
    : "";
  const escalation = b.escalation?.length
    ? `<div class="escalation-row">${b.escalation
        .map(
          (e) => `<div class="escalation-box tone-${e.tone}"><div class="label">${esc(e.label)}</div><div class="md">${md(e.body)}</div></div>`
        )
        .join("")}</div>`
    : "";
  const provider = `${md(b.provider.name, true)}${b.provider.linkText ? `, <span class="link">${esc(b.provider.linkText)}</span>` : ""}${b.provider.code ? ` &middot; code ${esc(b.provider.code)}` : ""}`;
  // Extra table columns come first: they precede the dose in the source.
  // A dose label copied from the report is checked text; every other label
  // (defaults, and table header text, whose row the check exempts) is chrome.
  const tripleCells = [
    ...(b.more?.length ? [] : b.fields ?? []).map((f) => ({ label: f.label, chrome: true, keep: true, value: f.value as string | undefined })),
    { label: b.doseLabel ?? "Dose", chrome: b.doseLabel === undefined, keep: b.doseLabel !== undefined, value: b.dose },
    { label: "Timing", chrome: true, keep: false, value: b.timing },
    { label: "Targets", chrome: true, keep: false, value: b.targets },
  ].filter((c) => c.value || (c.keep && c.value !== undefined));
  const triple = tripleCells.length
    ? `<div class="supplement-triple" style="grid-template-columns: repeat(${tripleCells.length}, 1fr);">${tripleCells
        .map((c) => `<div><div class="label"${c.chrome ? " data-chrome" : ""}>${esc(c.label)}</div><div class="value md">${md(c.value ?? "")}</div></div>`)
        .join("")}</div>`
    : "";
  const rows = b.more?.length
    ? renderCardRows([{ title: b.name, provider: b.provider.name, fields: b.fields }, ...b.more], b.icon, "supplement-icon")
    : "";
  return `
  <div class="supplement-card">
    ${rows}
    ${rows ? "" : `<div class="supplement-head">
      <div class="supplement-head-left">
        <div class="supplement-icon icon-tile ${tintOf(b.icon)}">${icon(b.icon)}</div>
        <div><h3 class="md">${md(b.name, true)}</h3>${b.subtitle ? `<div class="subtitle">${esc(b.subtitle)}</div>` : ""}</div>
      </div>
      <div class="supplement-provider"><span data-chrome>Provider: </span>${provider}</div>
    </div>`}
    ${triple}
    ${b.notesLabel ? `<div class="supplement-notes-label">${esc(b.notesLabel)}</div>` : ""}
    ${b.body.trim() ? `<div class="body md">${md(b.body)}</div>` : ""}
    ${evidence}
    ${escalation}
  </div>`;
}

function renderKeepApart(b: Extract<BlockT, { type: "keepApartCallout" }>): string {
  return `
  <div class="keep-apart">
    <div class="kicker">${icon("alert-triangle")} ${esc(b.title ?? "Keep These Apart")}</div>
    <div class="keep-apart-row">
      <div class="item"><div class="t">${esc(b.a.title)}</div><div class="n md">${md(b.a.note, true)}</div></div>
      <div class="arrow">&#8596;</div>
      <div class="item"><div class="t">${esc(b.b.title)}</div><div class="n md">${md(b.b.note, true)}</div></div>
    </div>
  </div>`;
}

function renderMeasurementDots(b: Extract<BlockT, { type: "measurementDots" }>): string {
  const nums = b.values.map((v) => parseFloat(v.value)).filter((n) => Number.isFinite(n));
  const lo = Math.min(...nums, parseFloat(b.rangeLoLabel) || Infinity);
  const hi = Math.max(...nums, parseFloat(b.rangeHiLabel) || -Infinity);
  const span = hi - lo || 1;
  const pos = (n: number) => ((n - lo) / span) * 100;
  const dots = b.values
    .map((v) => {
      const n = parseFloat(v.value);
      const p = Number.isFinite(n) ? pos(n) : 50;
      return `<div class="m-value-label" style="left:${p}%">${esc(v.value)}</div><div class="m-dot${v.aboveThreshold ? "" : " good"}" style="left:${p}%"></div>`;
    })
    .join("");
  const threshold = b.threshold
    ? (() => {
        const n = parseFloat(b.threshold!.value);
        const p = Number.isFinite(n) ? pos(n) : 50;
        return `<div class="m-threshold" style="left:${p}%"></div><div class="m-threshold-label" style="left:${p}%">${esc(b.threshold!.label)}</div>`;
      })()
    : "";
  return `
  <div class="measurement-dots">
    <div class="m-label">${esc(b.label)}</div>
    <div class="m-track">${dots}${threshold}</div>
    <div class="m-edge-labels"><span>${esc(b.rangeLoLabel)}</span><span>${esc(b.rangeHiLabel)}</span></div>
    <div class="note">${esc(b.note)}</div>
  </div>`;
}

function renderSystemsMap(b: Extract<BlockT, { type: "systemsMap" }>): string {
  const sequence = b.sequence
    .map(
      (s) => `<div class="map-arrow">&darr;</div><div class="map-box"><div class="t">${esc(s.title)}</div>${s.subtitle ? `<div class="s">${esc(s.subtitle)}</div>` : ""}</div>`
    )
    .join("");
  const chips = (list: string[]) => `<div class="chip-row">${list.map((c) => `<span class="chip">${esc(c)}</span>`).join("")}</div>`;
  return `
  <div class="systems-map">
    ${b.feedbackLeft ? `<div class="map-feedback-label" style="left:0;top:38%">${esc(b.feedbackLeft)}</div>` : ""}
    ${b.feedbackRight ? `<div class="map-feedback-label" style="right:0;top:38%">${esc(b.feedbackRight)}</div>` : ""}
    <div class="map-col">
      <div class="map-box dark"><div class="t">${esc(b.start.kicker)}</div><div class="s">${esc(b.start.title)}</div></div>
      ${sequence}
      <div class="map-arrow">&darr;</div>
      <div class="map-split">
        <div class="map-axis"><div class="h">${icon("zap")} ${esc(b.split.left.title)}</div><div class="b">${esc(b.split.left.body)}</div>${chips(b.split.left.chips)}</div>
        <div class="map-axis"><div class="h">${icon("activity")} ${esc(b.split.right.title)}</div><div class="b">${esc(b.split.right.body)}</div>${chips(b.split.right.chips)}</div>
      </div>
      <div class="map-arrow">&darr;</div>
      <div class="map-box"><div class="t">${esc(b.merge.title)}</div>${b.merge.subtitle ? `<div class="s">${esc(b.merge.subtitle)}</div>` : ""}</div>
    </div>
  </div>`;
}

function renderReferenceColumns(b: Extract<BlockT, { type: "referenceColumns" }>): string {
  return `
  <div class="reference-columns">
    <div class="rc-body">
      ${b.groups
        .map(
          (g) => `<div class="rc-group">${g.heading ? `<h4>${esc(g.heading)}</h4>` : ""}${g.items
            .map((it) => `<div class="rc-item"><span class="n" data-chrome>${esc(it.n)}</span><div class="md">${md(it.text, true)}</div></div>`)
            .join("")}</div>`
        )
        .join("")}
    </div>
    ${b.footerNote ? `<div class="rc-footer-note">${icon("link")} <div class="md">${md(b.footerNote, true)}</div></div>` : ""}
  </div>`;
}

function ratioClass(ratio?: string): string {
  if (ratio === "3:2") return "ratio-3-2";
  if (ratio === "2:3") return "ratio-2-3";
  return "ratio-1-1";
}

function renderColumns(b: Extract<BlockT, { type: "columns" }>, doc: ReportDocumentT): string {
  const left = b.left.map((child) => renderBlock(child, doc)).join("");
  const right = b.right.map((child) => renderBlock(child, doc)).join("");
  return `
  <div class="columns-block ${ratioClass(b.ratio)}">
    <div class="columns-col columns-left">${left}</div>
    <div class="columns-col columns-right">${right}</div>
  </div>`;
}

function renderGroupHeader(b: Extract<BlockT, { type: "groupHeader" }>): string {
  // "Phase 1: Weeks 3-4": the words before a short leading colon label read
  // as an eyebrow over the rest (one run of report text either way).
  const m = b.title.match(/^([^:]{1,24}:)\s*(\S.*)$/);
  const title = m ? `<span class="gh-lead">${esc(m[1])}</span> ${esc(m[2])}` : esc(b.title);
  return `<div class="group-header"><div class="gh-title">${title}</div>${b.range ? `<div class="gh-range" data-chrome>${esc(b.range)}</div>` : ""}</div>`;
}

function renderFallbackHeading(b: Extract<BlockT, { type: "fallbackHeading" }>): string {
  const cls = b.level <= 2 ? "fallback-heading-lg" : "fallback-heading-sm";
  return `<div class="fallback-heading ${cls}">${esc(b.text)}</div>`;
}

function renderPreformatted(b: Extract<BlockT, { type: "preformatted" }>): string {
  return `
  <div class="preformatted-panel">
    ${b.heading ? `<div class="section-label">${esc(b.heading)}</div>` : ""}
    <pre>${esc(b.text)}</pre>
  </div>`;
}

export function renderBlock(b: BlockT, doc: ReportDocumentT): string {
  switch (b.type) {
    case "groupHeader":
      return renderGroupHeader(b);
    case "diagram":
      return renderDiagram(b);
    case "fallbackHeading":
      return renderFallbackHeading(b);
    case "preformatted":
      return renderPreformatted(b);
    case "columns":
      return renderColumns(b, doc);
    case "coverPage":
      return renderCoverPage(doc.meta);
    case "contents":
      // Rendered separately once pagination has run; see renderContents().
      return "";
    case "howToRead":
      return renderHowToRead(b);
    case "pageTitle":
      return renderPageTitle(b);
    case "lead":
      return renderLead(b);
    case "darkPanel":
      return renderDarkPanel(b);
    case "card":
      return renderCard(b);
    case "cardRow":
      return renderCardRow(b);
    case "numberedChips":
      return renderNumberedChips(b);
    case "statTiles":
      return renderStatTiles(b);
    case "patternList":
      return renderPatternList(b);
    case "markerPanel":
      return renderMarkerPanel(b);
    case "symptomRatings":
      return renderSymptomRatings(b);
    case "testReadings":
      return renderTestReadings(b);
    case "stepFlow":
      return renderStepFlow(b);
    case "findingCards":
      return renderFindingCards(b);
    case "calloutWarning":
      return renderCallout(b);
    case "decisionQuestions":
      return renderDecisionQuestions(b);
    case "diagnosticCard":
      return renderDiagnosticCard(b);
    case "codeList":
      return renderCodeList(b);
    case "checklist":
      return renderChecklist(b);
    case "macroTargets":
      return renderMacroTargets(b);
    case "chipGroups":
      return renderChipGroups(b);
    case "dayTimeline":
      return renderDayTimeline(b);
    case "schedule":
      return renderSchedule(b);
    case "supplementCard":
      return renderSupplementCard(b);
    case "keepApartCallout":
      return renderKeepApart(b);
    case "measurementDots":
      return renderMeasurementDots(b);
    case "systemsMap":
      return renderSystemsMap(b);
    case "referenceColumns":
      return renderReferenceColumns(b);
    default: {
      const _exhaustive: never = b;
      return _exhaustive;
    }
  }
}

// ---------------------------------------------------------------------------
// Read This First (Dalton, 10/1): a fixed page right after the cover of every
// report, before the contents. Its copy is Prism's, not the report's, so the
// whole page is chrome to the verbatim check, like the cover and contents.

// ---------------------------------------------------------------------------
// Page assembly for measured pagination
// ---------------------------------------------------------------------------
//
// By convention doc.sections[0] is the cover, a fixed single-page layout
// rendered directly; the content follows from page-1.
// doc.sections[1..] are the paginated content: generate.ts loads a
// hidden "reservoir" of their blocks plus one hidden template page into
// Chromium, measures real rendered heights, and places blocks onto pages,
// filling in the running header/footer and (afterward) the contents page
// numbers. See paginateInBrowser() in generate.ts for the placement pass.

const PAGE_CONTENT_WIDTH = "7.26in";

export function renderCoverSection(doc: ReportDocumentT): string {
  return `<section class="page cover-page" id="page-0" data-chrome><div class="cover-frame"></div>${renderCoverPage(doc.meta)}</section>`;
}

/** The reusable chrome (frame, header/footer placeholders, empty body) for a content page. */
function pageChromeHtml(): string {
  return `
  <div class="running-header" data-chrome><span class="rh-left"></span><span class="rh-right"></span></div>
  <div class="page-body"></div>
  <div class="running-footer" data-chrome>
    <span>PRISM HEALTH ASSESSMENT &middot; NOT MEDICAL ADVICE</span>
    <span class="page-number rf-num"></span>
  </div>`;
}

/** Hidden page used only as a cloning template inside the browser pagination pass. */
export function renderPageTemplate(): string {
  return `<div class="page" id="page-template" style="position:absolute; top:-30000px; left:0;">${pageChromeHtml()}</div>`;
}

/** Hidden reservoir of every content block, tagged for the pagination pass to consume. */
export function renderReservoir(doc: ReportDocumentT): string {
  const contentSections = doc.sections.slice(1);
  const blocksHtml = contentSections
    .flatMap((s) =>
      s.blocks.map((b) => {
        return `<div class="block" data-section="${esc(s.id)}" data-kind="${b.type}">${renderBlock(b, doc)}</div>`;
      })
    )
    .join("\n");
  return `<div id="reservoir" style="position:absolute; top:-30000px; left:0; width:${PAGE_CONTENT_WIDTH};">${blocksHtml}</div>`;
}

/** Section metadata the browser-side pagination pass needs (id -> chrome/behavior). */
export function sectionMetaForPagination(doc: ReportDocumentT): Record<string, { runningHeader: string; startsNewPage: boolean }> {
  const meta: Record<string, { runningHeader: string; startsNewPage: boolean }> = {};
  for (const s of doc.sections.slice(1)) {
    meta[s.id] = { runningHeader: s.runningHeader, startsNewPage: s.startsNewPage };
  }
  return meta;
}

export function renderDocumentShell(doc: ReportDocumentT): string {
  ReportDocument.parse(doc);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${esc(doc.meta.title)}</title>
<style>${STYLES}</style>
</head>
<body>
<div id="pages-container">${renderCoverSection(doc)}</div>
${renderPageTemplate()}
${renderReservoir(doc)}
</body>
</html>`;
}
