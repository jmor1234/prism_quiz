// lib/pdf/v2/styles.ts
//
// One CSS string for the v2 report. Design tokens as custom properties,
// then styles for the page frame and every block type.

export const STYLES = `
:root {
  --page-bg: #f6f1e8;
  --ink: #24211b;
  --ink-soft: #3f392e;
  --ink-faint: #7a7061;
  --hairline: #e3dac8;
  --panel-fill: #fbf8f2;
  --panel-border: #e7ddc9;
  --chip-fill: #ece3d0;
  --chip-border: #e0d4b9;
  --black: #1c1914;
  --black-soft: #2a2620;
  --accent: #d35b34;
  --accent-soft: #f3ddce;
  --accent-soft-border: #e8c3ab;
  --good: #6f9463;
  --good-fill: #c8d9b8;
  --good-soft: #e2ead6;
  --good-soft-border: #cddcb9;
  --warn: #bd8a2e;
  --warn-soft: #f4e6c6;
  --warn-soft-border: #e7cd8f;
  --danger: #c14a2e;
  --danger-soft: #f5ddd2;
  --danger-soft-border: #e8b79e;
  /* Every character must land in a Plex face (generate.ts fails the render
     otherwise), so each stack falls back through the other Plex faces. */
  --serif-italic: "IBM Plex Serif", "IBM Plex Sans", "IBM Plex Mono", "IBM Plex Math", serif;
  --sans: "IBM Plex Sans", "IBM Plex Mono", "IBM Plex Math", sans-serif;
  --mono: "IBM Plex Mono", "IBM Plex Math Mono", "IBM Plex Sans", "IBM Plex Math", monospace;
}

* { box-sizing: border-box; }
.icon-svg { width: 9pt; height: 9pt; flex: 0 0 auto; display: inline-block; vertical-align: middle; }
html, body { margin: 0; padding: 0; background: var(--page-bg); }
body { font-family: var(--sans); color: var(--ink); }
code, pre { font-family: var(--mono); }

.page {
  position: relative;
  width: 8.5in;
  height: 11in;
  background: var(--page-bg);
  overflow: hidden;
  page-break-after: always;
  padding: 0.62in 0.62in 0.7in 0.62in;
  display: flex;
  flex-direction: column;
}
.page:last-child { page-break-after: avoid; }

.running-header {
  display: flex;
  justify-content: space-between;
  font-family: var(--mono);
  font-size: 7.6pt;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--ink-faint);
  padding-bottom: 10pt;
  margin-bottom: 14pt;
  border-bottom: 0.75pt solid var(--hairline);
  flex: 0 0 auto;
}

.page-body { flex: 1 1 auto; min-height: 0; }

/* Each content block is wrapped for the measured-pagination pass (see
   generate.ts). overflow:hidden stops the wrapper's margin from
   collapsing with its child's, so getBoundingClientRect() on the wrapper
   gives the block's true vertical footprint including its own bottom gap. */
.block { overflow: hidden; }

.running-footer {
  flex: 0 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-family: var(--mono);
  font-size: 7.2pt;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ink-faint);
  padding-top: 8pt;
  margin-top: 14pt;
  border-top: 0.75pt solid var(--hairline);
}
.running-footer .page-number { font-weight: 600; color: var(--ink-soft); }

/* ---------------- cover ---------------- */
.cover-page { padding: 0; }
.cover-frame { position: absolute; inset: 0; border: 2pt solid var(--black); }
.cover-body { position: relative; height: 100%; padding: 0.55in; display: flex; flex-direction: column; }
.cover-logo { display: flex; align-items: center; gap: 8pt; }
.cover-logo .cover-mark { height: 30pt; width: auto; display: block; }
.cover-logo .word { font-family: var(--mono); font-weight: 600; font-size: 15pt; letter-spacing: 0.28em; }
.cover-badge {
  position: absolute; top: 0.55in; right: 0.55in;
  width: 84pt; height: 84pt; border-radius: 50%;
  background: var(--accent-soft);
  display: flex; align-items: center; justify-content: center;
  font-family: var(--mono); font-size: 7.4pt; letter-spacing: 0.08em; text-transform: uppercase;
  color: var(--accent); text-align: center; line-height: 1.35;
}
.cover-arcs { position: absolute; top: 0; right: 0; width: 260pt; height: 260pt; opacity: 0.5; }
.cover-mid { flex: 1 1 auto; }
.cover-bottom { margin-top: auto; }
.cover-report-date { font-family: var(--mono); font-size: 7.6pt; letter-spacing: 0.1em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 6pt; }
.cover-title { font-size: 34pt; line-height: 1.08; font-weight: 500; margin: 0 0 8pt; }
.cover-tagline { font-family: var(--serif-italic); font-style: italic; font-size: 12.5pt; color: var(--ink-soft); margin-bottom: 16pt; }
.cover-meta { display: grid; grid-template-columns: repeat(4, 1fr); border-top: 0.75pt solid var(--hairline); padding-top: 12pt; gap: 10pt; }
.cover-meta .label { font-family: var(--mono); font-size: 6.8pt; letter-spacing: 0.09em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 3pt; }
.cover-meta .value { font-size: 10pt; }
.cover-foot { display: grid; grid-template-columns: 1fr 1fr; gap: 10pt; margin-top: 12pt; padding-top: 12pt; border-top: 0.75pt solid var(--hairline); }
.cover-foot .label { font-family: var(--mono); font-size: 6.8pt; letter-spacing: 0.09em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 3pt; }
.cover-foot .value { font-size: 8.6pt; color: var(--ink-soft); line-height: 1.4; }

/* ---------------- contents ---------------- */
.contents-title { font-size: 27pt; font-weight: 500; margin: 2pt 0 4pt; }
.contents-sub { font-family: var(--serif-italic); font-style: italic; color: var(--ink-soft); font-size: 10.5pt; }
.contents-head-row { display: flex; justify-content: space-between; align-items: baseline; }
.contents-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 0 26pt; margin-top: 16pt; }
.toc-entry { display: flex; align-items: baseline; gap: 6pt; font-size: 9.3pt; padding: 3.4pt 0; }
.toc-entry.level-1 { font-weight: 600; }
.toc-entry.level-2 { padding-left: 14pt; color: var(--ink-soft); font-size: 8.8pt; }
.toc-num { font-family: var(--mono); color: var(--accent); font-size: 8pt; width: 14pt; flex: 0 0 auto; }
.toc-dots { flex: 1 1 auto; border-bottom: 0.75pt dotted var(--ink-faint); height: 6pt; margin: 0 4pt; }
.toc-page { font-family: var(--mono); font-size: 8.2pt; color: var(--ink-soft); }

.how-to-read { margin-top: auto; border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 10pt; padding: 14pt 16pt; display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16pt; }
.how-to-read .col-label { font-family: var(--mono); font-size: 6.8pt; letter-spacing: 0.09em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 7pt; }
.legend-row { display: flex; align-items: center; gap: 6pt; font-size: 8.4pt; margin-bottom: 4pt; }
.legend-dot { width: 6.5pt; height: 6.5pt; border-radius: 50%; flex: 0 0 auto; }
.mini-bar-track { position: relative; height: 5pt; border-radius: 3pt; background: var(--chip-fill); margin-bottom: 6pt; }
.mini-bar-band { position: absolute; top: 0; bottom: 0; background: var(--good-fill); border-radius: 3pt; }
.mini-bar-tick { position: absolute; top: -2pt; bottom: -2pt; width: 1.6pt; background: var(--accent); }
.how-to-read .note { font-size: 8pt; color: var(--ink-soft); line-height: 1.4; }
.black-pill { display: inline-flex; align-items: center; gap: 5pt; background: var(--black); color: #fff; font-family: var(--mono); font-size: 6.8pt; letter-spacing: 0.08em; text-transform: uppercase; padding: 4pt 8pt; border-radius: 5pt; margin-bottom: 7pt; }

/* ---------------- page title ---------------- */
.page-title-block { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 8pt; gap: 12pt; }
.page-title-left { display: flex; align-items: center; gap: 10pt; }
.page-title-icon { width: 22pt; height: 22pt; border-radius: 6pt; background: var(--accent-soft); display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.page-title-icon svg { width: 13pt; height: 13pt; stroke: var(--accent); }
.eyebrow { font-family: var(--mono); font-size: 8pt; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 2pt; }
.page-title-block h1 { font-size: 19pt; font-weight: 500; margin: 0; line-height: 1.15; }
.page-title-right { text-align: right; flex: 0 0 auto; }
.page-title-metric { font-size: 20pt; font-weight: 600; color: var(--accent); }
.page-title-metric-label { font-family: var(--mono); font-size: 6.6pt; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-faint); }
.page-subtitle { font-family: var(--serif-italic); font-style: italic; color: var(--accent-ink, var(--ink-soft)); font-size: 10.3pt; }

.page-title-block.pattern-head { align-items: flex-start; }
.pattern-num-big { font-size: 34pt; font-weight: 600; color: var(--panel-border); line-height: 1; }
.tag-row { display: flex; align-items: center; gap: 8pt; margin-bottom: 5pt; }
.eyebrow.inline { margin-bottom: 0; }
/* Pattern head: the markup is eyebrow, numeral, title (reading order); the
   grid puts the numeral in a left column beside the other two. */
.pattern-head .page-title-left { display: grid; grid-template-columns: auto 1fr; column-gap: 10pt; align-items: start; }
.pattern-head .tag-row { grid-column: 2; grid-row: 1; }
.pattern-head .pattern-num-big { grid-column: 1; grid-row: 1 / span 2; align-self: center; }
.pattern-head h1 { grid-column: 2; grid-row: 2; }

.lead { font-size: 9pt; line-height: 1.42; color: var(--ink-soft); margin-bottom: 9pt; max-width: 100%; }

.section-label { font-family: var(--mono); font-size: 6.8pt; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 6pt; }

/* ---------------- dark panel ---------------- */
.dark-panel { background: var(--black); color: #efe9dd; border-radius: 14pt; padding: 16pt 18pt; margin-bottom: 12pt; }
.dark-panel .kicker { display: flex; align-items: center; gap: 5pt; font-family: var(--mono); font-size: 7pt; letter-spacing: 0.1em; text-transform: uppercase; color: var(--accent); margin-bottom: 8pt; }
.dark-panel h2 { font-size: 13.5pt; font-weight: 500; margin: 0 0 6pt; color: #fff; }
.dark-panel .md { font-size: 9pt; line-height: 1.5; color: #d8d1c2; }
.dark-panel .md th, .dark-panel .md td { border-color: #3a352c; }
.dark-panel .md th { color: #9a9080; }
.dark-panel .md strong { color: #efe9dd; }
.dark-panel .md code { background: var(--black-soft); border: 0.75pt solid #3a352c; border-radius: 5pt; padding: 1pt 5pt; color: #fff; }
/* A code block (a text diagram) is one panel, not a pill per line. */
.dark-panel .md pre { background: var(--black-soft); border-color: #3a352c; border-radius: 8pt; padding: 10pt 12pt; margin: 8pt 0; line-height: 1.45; }
.dark-panel .md pre code { background: none; border: 0; padding: 0; border-radius: 0; color: #d8d1c2; }

/* ---------------- card / cardRow ---------------- */
.card { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 10pt; padding: 10pt 12pt; margin-bottom: 8pt; }
.card .kicker { font-family: var(--mono); font-size: 6.6pt; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 5pt; display: flex; align-items: center; gap: 5pt; }
.card h3 { font-size: 9.6pt; font-weight: 600; margin: 0 0 4pt; }
.card .md { font-size: 8.4pt; line-height: 1.45; color: var(--ink-soft); }
.card .footer-link { display: block; margin-top: 6pt; font-size: 7.8pt; color: var(--accent); }
.card.tone-good { background: var(--good-soft); border-color: var(--good-soft-border); }
.card.tone-warning { background: var(--warn-soft); border-color: var(--warn-soft-border); }
.card.tone-danger { background: var(--danger-soft); border-color: var(--danger-soft-border); }
.card-icon { width: 20pt; height: 20pt; border-radius: 6pt; background: var(--accent-soft); display: flex; align-items: center; justify-content: center; margin-bottom: 6pt; }
.card-icon svg { width: 10pt; height: 10pt; stroke: var(--accent); }
.card-head { display: flex; align-items: center; gap: 8pt; margin-bottom: 6pt; }
.card-head .card-icon { margin-bottom: 0; flex: 0 0 auto; }
.card-head h3 { margin: 0; }

/* A card listing several items (a multi-row Diagnostic or Supplement table). */
.card-rows { display: grid; gap: 7pt; margin-bottom: 8pt; padding-bottom: 8pt; border-bottom: 0.75pt solid var(--hairline); }
.card-row-item { display: grid; grid-template-columns: 22pt 1fr minmax(0, 45%); gap: 9pt; align-items: center; }
.card-row-item h3 { font-size: 10.5pt; font-weight: 600; margin: 0; }
.cri-provider { font-size: 7.8pt; line-height: 1.45; color: var(--ink-soft); text-align: right; }
.cri-provider a { color: var(--accent); text-decoration: underline; }
.card-steps { display: grid; gap: 6pt; margin-bottom: 4pt; }
.card-step { display: flex; gap: 7pt; align-items: baseline; font-size: 8.4pt; line-height: 1.45; color: var(--ink-soft); }
.card-step .step-icon { flex: 0 0 auto; position: relative; top: 1.5pt; }
.card-step .step-icon svg { width: 9pt; height: 9pt; stroke: var(--ink-faint); }

/* Supplement group header ("Phase 1: Weeks 3-4"), as in the design's
   "Group 2 of 5" band. */
.group-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 12pt; margin: 14pt 0 9pt; padding-bottom: 6pt; border-bottom: 0.75pt solid var(--hairline); }
.gh-title { font-size: 12.5pt; font-weight: 500; line-height: 1.25; }
.gh-lead { display: block; font-family: var(--mono); font-size: 7pt; letter-spacing: 0.1em; text-transform: uppercase; color: var(--accent); margin-bottom: 3pt; }
.gh-range { flex: 0 0 auto; font-family: var(--mono); font-size: 6.8pt; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-faint); }

/* Icon tile colours: one tint per icon (icons.ts tintOf). Accent is the
   tiles' own default. */
.icon-tile.tint-neutral { background: var(--chip-fill); }
.icon-tile.tint-neutral svg { stroke: var(--ink-soft); }
.icon-tile.tint-good { background: var(--good-soft); }
.icon-tile.tint-good svg { stroke: var(--good); }
.icon-tile.tint-warn { background: var(--warn-soft); }
.icon-tile.tint-warn svg { stroke: var(--warn); }

.card-row { display: grid; gap: 8pt; margin-bottom: 8pt; }
.card-row.cols-2 { grid-template-columns: 1fr 1fr; }
.card-row.cols-3 { grid-template-columns: 1fr 1fr 1fr; }
.card-row.cols-4 { grid-template-columns: 1fr 1fr 1fr 1fr; }
.card-row .card { margin-bottom: 0; }

/* ---------------- numbered chips ---------------- */
.numbered-chips { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8pt; margin-bottom: 12pt; }
.numbered-chips.six { grid-template-columns: repeat(6, 1fr); }
.chip-step { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 8pt; padding: 8pt; }
.chip-step .num { font-family: var(--mono); color: var(--ink-faint); font-size: 7.5pt; margin-bottom: 4pt; }
.chip-step .label { font-size: 7.6pt; line-height: 1.35; font-weight: 500; }
.numbered-chips.dark .chip-step { background: var(--black-soft); border-color: #3a352c; }
.numbered-chips.dark .chip-step .num { color: var(--accent); }
.numbered-chips.dark .chip-step .label { color: #eee7d9; }

/* ---------------- stat tiles ---------------- */
.stat-tiles { display: grid; gap: 8pt; margin-bottom: 12pt; }
.stat-tile { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 9pt; padding: 10pt 11pt; }
.stat-tile .value { font-size: 17pt; font-weight: 600; line-height: 1.1; }
.stat-tile .value .unit { font-size: 8pt; font-weight: 500; margin-left: 2pt; }
.stat-tile .label { font-family: var(--mono); font-size: 6.6pt; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-faint); margin-top: 3pt; }
.stat-tile.tone-danger .value { color: var(--danger); }
.stat-tile.tone-warning .value { color: var(--warn); }
.stat-tile.tone-good .value { color: var(--good); }
.stat-tile.dark { background: var(--black); border-color: var(--black); }
.stat-tile.dark .value, .stat-tile.dark .label { color: #efe9dd; }
.stat-tile.dark .label { color: var(--accent); }

/* ---------------- pattern list ---------------- */
.pattern-list { border: 0.75pt solid var(--panel-border); border-radius: 10pt; overflow: hidden; margin-bottom: 10pt; }
.pattern-row { display: flex; align-items: center; gap: 10pt; padding: 9pt 12pt; border-bottom: 0.75pt solid var(--hairline); background: var(--panel-fill); }
.pattern-row:last-child { border-bottom: none; }
.pattern-icon { width: 22pt; height: 22pt; border-radius: 6pt; background: var(--accent-soft); display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.pattern-icon svg { width: 11pt; height: 11pt; stroke: var(--accent); }
.pattern-num { font-family: var(--mono); font-size: 8pt; color: var(--ink-faint); width: 14pt; flex: 0 0 auto; }
.pattern-body { flex: 1 1 auto; min-width: 0; }
.pattern-body .title { font-size: 9.4pt; font-weight: 600; margin-bottom: 1pt; }
.pattern-body .one-liner { font-size: 8pt; color: var(--ink-soft); }
.pattern-right { text-align: right; flex: 0 0 auto; }
.severity-tag { display: inline-block; font-family: var(--mono); font-size: 6.4pt; letter-spacing: 0.06em; text-transform: uppercase; padding: 2.5pt 6pt; border-radius: 5pt; margin-bottom: 3pt; }
.severity-tag.primary { background: var(--danger-soft); color: var(--danger); }
.severity-tag.major { background: var(--danger-soft); color: var(--danger); }
.severity-tag.contributing { background: var(--warn-soft); color: var(--warn); }
.severity-tag.needsTesting { background: var(--warn-soft); color: var(--warn); }
.pattern-metric { font-size: 7.6pt; color: var(--ink-soft); }

/* ---------------- marker panel ---------------- */
.marker-panel { margin-bottom: 10pt; }
.marker-legend { display: flex; gap: 16pt; font-family: var(--mono); font-size: 7pt; text-transform: uppercase; letter-spacing: 0.05em; color: var(--ink-faint); margin-bottom: 6pt; justify-content: flex-end; }
.marker-group-label { font-family: var(--mono); font-size: 7pt; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-faint); background: var(--chip-fill); padding: 4pt 12pt; margin-top: 4pt; }
.marker-row { display: grid; grid-template-columns: 130pt 1fr 90pt; grid-template-areas: "name bar value" "range bar note"; column-gap: 10pt; align-items: center; padding: 4.5pt 4pt; border-bottom: 0.75pt solid var(--hairline); }
.m-name { grid-area: name; font-size: 8.6pt; font-weight: 600; align-self: end; }
.m-range { grid-area: range; font-size: 7pt; color: var(--ink-faint); align-self: start; }
.m-bar { grid-area: bar; }
.m-value { grid-area: value; text-align: right; align-self: end; }
.m-value .value { font-size: 9pt; font-weight: 600; }
.m-note { grid-area: note; text-align: right; font-size: 7pt; align-self: start; }
.m-note.good { color: var(--good); }
.m-note.warning { color: var(--warn); }
.m-note.danger { color: var(--danger); }
.marker-bar-track { position: relative; height: 6pt; border-radius: 3pt; background: var(--chip-fill); }
.marker-bar-band { position: absolute; top: 0; bottom: 0; background: var(--good-fill); border-radius: 3pt; }
.marker-bar-tick { position: absolute; top: -2.5pt; bottom: -2.5pt; width: 1.8pt; border-radius: 1pt; }
.marker-bar-tick.good { background: var(--good); }
.marker-bar-tick.warning { background: var(--warn); }
.marker-bar-tick.danger { background: var(--danger); }
.marker-text-chip { display: inline-block; padding: 3pt 9pt; border-radius: 5pt; font-size: 8pt; font-weight: 600; background: var(--chip-fill); }
.marker-text-chip.danger { background: var(--danger-soft); color: var(--danger); }
.marker-text-chip.good { background: var(--good-soft); color: var(--good); }

/* ---------------- symptom ratings ---------------- */
.symptom-ratings { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 10pt; padding: 12pt 13pt; margin-bottom: 10pt; }
.symptom-row { display: flex; justify-content: space-between; align-items: center; padding: 4pt 0; }
.symptom-row .label { font-size: 8.6pt; font-weight: 600; }
.symptom-row-note { font-size: 7.8pt; color: var(--ink-soft); line-height: 1.45; margin: -2pt 0 3pt; }
.dot-row { display: flex; gap: 2.5pt; align-items: center; }
.dot { width: 6pt; height: 6pt; border-radius: 50%; background: var(--chip-border); }
.dot.filled { background: var(--danger); }
.dot-score { font-family: var(--mono); font-size: 7.5pt; color: var(--ink-faint); margin-left: 4pt; }
.symptom-notes { margin-top: 8pt; padding-top: 8pt; border-top: 0.75pt solid var(--hairline); font-size: 7.8pt; color: var(--ink-soft); line-height: 1.5; }
.symptom-notes div { margin-bottom: 2pt; }
.symptom-notes:first-child { margin-top: 0; padding-top: 0; border-top: none; }

/* ---------------- test readings ---------------- */
.test-readings { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 10pt; padding: 12pt 13pt; margin-bottom: 10pt; }
.test-reading-row { padding: 6pt 0; border-bottom: 0.75pt solid var(--hairline); }
.test-reading-row:last-child { border-bottom: none; }
.test-reading-top { display: flex; justify-content: space-between; align-items: baseline; }
.test-reading-top .name { font-size: 8.6pt; font-weight: 600; }
.test-reading-top .value { font-size: 10.5pt; font-weight: 600; }
.test-reading-row .note { font-size: 7.6pt; color: var(--ink-soft); margin-top: 2pt; }
.test-reading-row.text-row { padding: 4pt 0; }
.test-reading-row.text-row .name { font-weight: 400; line-height: 1.4; }

/* ---------------- step flow ---------------- */
.step-flow { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 8pt; margin-bottom: 12pt; align-items: stretch; }
.step-box { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 9pt; padding: 9pt 10pt; }
.step-box .step-label { font-family: var(--mono); font-size: 6.6pt; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 4pt; }
.step-box .step-body { font-size: 8pt; line-height: 1.4; }
.step-box.result.danger { background: var(--danger-soft); border-color: var(--danger-soft-border); }
.step-box.result.danger .step-label { color: var(--danger); }
.step-box.result.dark { background: var(--black); border-color: var(--black); }
.step-box.result.dark .step-label { color: var(--accent); }
.step-box.result.dark .step-body { color: #efe9dd; }

/* ---------------- finding cards ---------------- */
.finding-cards { display: grid; gap: 10pt; margin-bottom: 10pt; }
.finding-cards.cols-2 { grid-template-columns: 1fr 1fr; }
.finding-cards.cols-1 { grid-template-columns: 1fr; }
.finding-card { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 10pt; padding: 11pt 13pt; }
.finding-head { display: flex; align-items: center; gap: 8pt; margin-bottom: 7pt; }
.finding-icon { width: 20pt; height: 20pt; border-radius: 6pt; background: var(--accent-soft); display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.finding-icon svg { width: 10pt; height: 10pt; stroke: var(--accent); }
.finding-head h3 { font-size: 9.6pt; margin: 0; flex: 1 1 auto; }
.finding-status { font-family: var(--mono); font-size: 6.2pt; letter-spacing: 0.05em; text-transform: uppercase; padding: 2.5pt 6pt; border-radius: 5pt; }
.finding-status.tone-danger { background: var(--danger-soft); color: var(--danger); }
.finding-status.tone-good { background: var(--good-soft); color: var(--good); }
.finding-status.tone-warning { background: var(--warn-soft); color: var(--warn); }
.finding-status.tone-info { background: var(--chip-fill); color: var(--ink-soft); }
.finding-section { margin-bottom: 5pt; }
.finding-section .label { font-family: var(--mono); font-size: 6.2pt; letter-spacing: 0.05em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 1pt; }
.finding-section .md { font-size: 7.8pt; line-height: 1.4; color: var(--ink-soft); }

/* ---------------- callout ---------------- */
.callout { border-radius: 9pt; padding: 11pt 13pt; margin-bottom: 10pt; border: 0.75pt solid; }
.callout .kicker { font-family: var(--mono); font-size: 6.8pt; letter-spacing: 0.07em; text-transform: uppercase; display: flex; align-items: center; gap: 5pt; margin-bottom: 4pt; }
.callout h3 { font-size: 9pt; margin: 0 0 3pt; }
.callout .md { font-size: 8.2pt; line-height: 1.45; }
.callout.warning { background: var(--danger-soft); border-color: var(--danger-soft-border); color: var(--ink); }
.callout.warning .kicker { color: var(--danger); }
.callout.good { background: var(--good-soft); border-color: var(--good-soft-border); }
.callout.good .kicker { color: var(--good); }
.callout.info { background: var(--chip-fill); border-color: var(--chip-border); }
.callout.info .kicker { color: var(--ink-soft); }
.callout.neutral { background: var(--panel-fill); border-color: var(--panel-border); }

/* ---------------- decision questions ---------------- */
.decision-q { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 10pt; padding: 11pt 13pt; margin-bottom: 8pt; }
.decision-q .q-label { display: flex; gap: 6pt; align-items: baseline; font-size: 9.2pt; font-weight: 600; margin-bottom: 7pt; }
.decision-q .q-num { font-family: var(--mono); color: var(--accent); }
.decision-answers { display: grid; grid-template-columns: 1fr 1fr; gap: 8pt; }
.decision-answer { border-radius: 7pt; padding: 8pt 9pt; }
.decision-answer .a-label { font-family: var(--mono); font-size: 6.4pt; letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 3pt; }
.decision-answer .md { font-size: 7.8pt; line-height: 1.4; }
.decision-answer.if-yes { background: var(--danger-soft); }
.decision-answer.if-yes .a-label { color: var(--danger); }
.decision-answer.if-no { background: var(--good-soft); }
.decision-answer.if-no .a-label { color: var(--good); }

/* ---------------- diagnostic card ---------------- */
.diagnostic-card { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 10pt; padding: 13pt 14pt; margin-bottom: 10pt; }
.diagnostic-head { display: flex; align-items: flex-start; gap: 10pt; margin-bottom: 8pt; }
.diagnostic-icon { width: 24pt; height: 24pt; border-radius: 7pt; background: var(--accent-soft); display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.diagnostic-icon svg { width: 12pt; height: 12pt; stroke: var(--accent); }
.diagnostic-title-wrap { flex: 1 1 auto; }
.diagnostic-title-wrap h3 { font-size: 11pt; margin: 0; }
.diagnostic-title-wrap .subtitle { font-size: 8pt; color: var(--ink-soft); }
.diagnostic-priority { font-family: var(--mono); font-size: 6.8pt; letter-spacing: 0.07em; text-transform: uppercase; color: var(--accent); flex: 0 0 auto; }
.diagnostic-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 10pt; margin-bottom: 8pt; padding-bottom: 8pt; border-bottom: 0.75pt solid var(--hairline); }
.diagnostic-meta .label { font-family: var(--mono); font-size: 6.4pt; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 2pt; }
.diagnostic-meta .value { font-size: 8.4pt; }
.diagnostic-card > .body { font-size: 8.4pt; line-height: 1.5; color: var(--ink-soft); }
.diagnostic-note { display: flex; gap: 6pt; align-items: baseline; background: var(--chip-fill); border-radius: 6pt; padding: 6pt 9pt; font-size: 7.8pt; }
.diagnostic-outcomes { display: grid; grid-template-columns: 1fr 1fr; gap: 8pt; margin-top: 8pt; }

/* ---------------- code list ---------------- */
.code-list { background: var(--black); color: #efe9dd; border-radius: 10pt; padding: 13pt 14pt; margin-bottom: 10pt; }
.code-list .intro { font-family: var(--mono); font-size: 7pt; letter-spacing: 0.07em; text-transform: uppercase; color: var(--accent); margin-bottom: 9pt; }
.code-row { display: flex; align-items: center; gap: 10pt; padding: 5pt 0; }
.code-pill { font-family: var(--mono); font-size: 8pt; font-weight: 600; background: #3a352c; padding: 4pt 9pt; border-radius: 5pt; }
.code-row .label { font-size: 8.2pt; color: #d8d1c2; }

/* ---------------- checklist ---------------- */
.checklist { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10pt; margin-bottom: 10pt; }
.checklist-item { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 8pt; padding: 9pt; font-size: 7.8pt; line-height: 1.4; }
.checklist-item .icon { margin-bottom: 5pt; }

/* ---------------- macro targets ---------------- */
.macro-targets { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8pt; margin-bottom: 10pt; }
.macro-tile { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 9pt; padding: 10pt; text-align: left; }
.macro-tile .value { font-size: 16pt; font-weight: 600; }
.macro-tile .label { font-family: var(--mono); font-size: 6.4pt; letter-spacing: 0.05em; text-transform: uppercase; color: var(--ink-faint); margin-top: 3pt; }
.macro-tile.highlight { background: var(--black); }
.macro-tile.highlight .value, .macro-tile.highlight .label { color: #efe9dd; }
.macro-tile.highlight .label { color: var(--accent); }

/* ---------------- chip groups ---------------- */
.chip-groups { display: grid; grid-template-columns: 1fr 1fr; gap: 10pt; margin-bottom: 10pt; }
.chip-col { border-radius: 10pt; padding: 12pt 13pt; border: 0.75pt solid; }
.chip-col.good { background: var(--good-soft); border-color: var(--good-soft-border); }
.chip-col.hold { background: var(--danger-soft); border-color: var(--danger-soft-border); }
.chip-col .col-title { display: flex; align-items: center; gap: 5pt; font-size: 9pt; font-weight: 600; margin-bottom: 8pt; }
.chip-col .group-label { font-family: var(--mono); font-size: 6.4pt; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-faint); margin: 7pt 0 4pt; }
.chip-row { display: flex; flex-wrap: wrap; gap: 4pt; }
.chip { background: rgba(255,255,255,0.55); border: 0.75pt solid rgba(0,0,0,0.08); border-radius: 5pt; padding: 2.5pt 7pt; font-size: 7.4pt; }
.chip-col .note { font-size: 7.6pt; margin-top: 8pt; line-height: 1.4; color: var(--ink-soft); }

/* ---------------- day timeline ---------------- */
.day-timeline { margin-bottom: 12pt; }
.day-timeline .heading { font-family: var(--mono); font-size: 7pt; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 10pt; text-align: center; }
.timeline-track { position: relative; display: grid; grid-template-columns: repeat(6, 1fr); }
.timeline-track::before { content: ""; position: absolute; top: 4pt; left: 4%; right: 4%; height: 1pt; background: var(--accent-soft-border); }
.timeline-item { position: relative; text-align: center; padding: 0 4pt; }
.timeline-dot { width: 8pt; height: 8pt; border-radius: 50%; background: var(--accent); margin: 0 auto 6pt; position: relative; z-index: 1; }
.timeline-item .time { font-family: var(--mono); font-size: 6.6pt; letter-spacing: 0.05em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 3pt; }
.timeline-item .body { font-size: 7.4pt; line-height: 1.4; }
/* A longer day: a vertical rail, the time label beside each entry. */
.day-timeline.vertical .timeline-track { display: block; }
.day-timeline.vertical .timeline-track::before { top: 4pt; bottom: 4pt; left: 3.5pt; right: auto; width: 1pt; height: auto; }
.day-timeline.vertical .timeline-item { display: grid; grid-template-columns: 8pt 92pt 1fr; column-gap: 10pt; align-items: baseline; text-align: left; padding: 0 0 10pt; }
.day-timeline.vertical .timeline-dot { margin: 0; align-self: start; top: 2pt; }
.day-timeline.vertical .timeline-item .time { margin: 0; color: var(--accent); }
.day-timeline.vertical .timeline-item .body { font-size: 8.6pt; line-height: 1.5; color: var(--ink-soft); }

/* A flowchart (a mermaid code block): drawn in the print browser; until then,
   and whenever it cannot be drawn, its source shows as a panel. */
.diagram { margin: 4pt 0 12pt; }
.diagram-src { font-family: var(--mono); font-size: 7.4pt; line-height: 1.45; white-space: pre-wrap; margin: 0; background: var(--panel-fill); border: 0.75pt solid var(--panel-border); border-radius: 8pt; padding: 10pt 12pt; color: var(--ink-soft); }
.diagram-svg svg { display: block; margin: 0 auto; max-width: 100%; height: auto; max-height: 8.4in; }

/* ---------------- schedule ---------------- */
.schedule { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9pt; margin-bottom: 10pt; }
.schedule-col { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 10pt; padding: 10pt 11pt; }
.schedule-col-head { display: flex; align-items: center; gap: 6pt; margin-bottom: 8pt; padding-bottom: 6pt; border-bottom: 0.75pt solid var(--hairline); }
.schedule-icon { width: 16pt; height: 16pt; border-radius: 5pt; background: var(--accent-soft); display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.schedule-icon svg { width: 8.5pt; height: 8.5pt; stroke: var(--accent); }
.schedule-col-head .label { font-family: var(--mono); font-size: 6.8pt; letter-spacing: 0.05em; text-transform: uppercase; color: var(--ink-faint); }
.schedule-col-head .sublabel { font-size: 7pt; color: var(--ink-soft); }
.schedule-item { margin-bottom: 7pt; }
.schedule-item .name { font-size: 8.2pt; font-weight: 600; }
.schedule-item .detail { font-size: 7.4pt; color: var(--ink-soft); line-height: 1.35; }

/* ---------------- supplement card ---------------- */
.supplement-card { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 10pt; padding: 13pt 14pt; margin-bottom: 10pt; }
.supplement-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8pt; }
.supplement-head { gap: 14pt; }
.supplement-head-left { display: flex; gap: 9pt; align-items: flex-start; flex: 1 1 50%; min-width: 0; }
.supplement-icon { width: 22pt; height: 22pt; border-radius: 6pt; background: var(--accent-soft); display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.supplement-icon svg { width: 11pt; height: 11pt; stroke: var(--accent); }
.supplement-head h3 { font-size: 11pt; margin: 0; }
.supplement-head .subtitle { font-size: 7.8pt; color: var(--ink-soft); font-style: italic; }
.supplement-provider { font-size: 7.8pt; line-height: 1.45; color: var(--ink-soft); flex: 0 1 auto; max-width: 50%; text-align: right; }
.supplement-provider a, .supplement-provider .link { color: var(--accent); text-decoration: underline; }
.supplement-triple { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10pt; padding: 8pt 0; margin-bottom: 8pt; border-top: 0.75pt solid var(--hairline); border-bottom: 0.75pt solid var(--hairline); }
.supplement-triple .label { font-family: var(--mono); font-size: 6.4pt; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 2pt; }
.supplement-triple .value { font-size: 8pt; line-height: 1.35; }
.supplement-card .body { font-size: 8.2pt; line-height: 1.5; color: var(--ink-soft); }
.supplement-notes-label { font-family: var(--mono); font-size: 6.4pt; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 2pt; }
.evidence-row { display: flex; flex-wrap: wrap; gap: 5pt; }
.evidence-chip { display: flex; align-items: baseline; gap: 4pt; background: var(--chip-fill); border-radius: 5pt; padding: 3pt 8pt; font-size: 7.2pt; }
.evidence-chip::before { content: "\\2022"; color: var(--accent); }
.escalation-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8pt; margin-top: 8pt; }
.escalation-box { border-radius: 7pt; padding: 7pt 9pt; }
.escalation-box .label { font-family: var(--mono); font-size: 6.4pt; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 3pt; }
.escalation-box .md { font-size: 7.4pt; line-height: 1.35; }

/* ---------------- keep apart ---------------- */
.keep-apart { border-radius: 9pt; padding: 11pt 13pt; margin-bottom: 10pt; background: var(--danger-soft); border: 0.75pt solid var(--danger-soft-border); }
.keep-apart .kicker { display: flex; align-items: center; gap: 5pt; font-family: var(--mono); font-size: 6.8pt; letter-spacing: 0.07em; text-transform: uppercase; color: var(--danger); margin-bottom: 7pt; }
.keep-apart-row { display: flex; align-items: center; gap: 10pt; }
.keep-apart-row .item { flex: 1 1 0; }
.keep-apart-row .item .t { font-size: 8.8pt; font-weight: 600; }
.keep-apart-row .item .n { font-size: 7.6pt; color: var(--ink-soft); }
.keep-apart-row .arrow { font-family: var(--mono); font-size: 7.5pt; color: var(--danger); flex: 0 0 auto; }

/* ---------------- measurement dots ---------------- */
.measurement-dots { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 9pt; padding: 10pt 12pt; margin-bottom: 10pt; }
.measurement-dots .m-label { font-size: 9pt; font-weight: 600; margin-bottom: 8pt; }
.m-track { position: relative; height: 6pt; border-radius: 3pt; background: var(--good-fill); margin: 14pt 4pt 4pt; }
.m-dot { position: absolute; top: -3pt; width: 8pt; height: 8pt; border-radius: 50%; background: var(--danger); border: 1.4pt solid var(--page-bg); transform: translateX(-50%); }
.m-dot.good { background: var(--good); }
.m-value-label { position: absolute; top: -14pt; font-size: 6.8pt; font-family: var(--mono); transform: translateX(-50%); color: var(--ink-soft); }
.m-threshold { position: absolute; top: -4pt; bottom: -4pt; width: 1pt; background: var(--ink-faint); }
.m-threshold-label { position: absolute; top: 10pt; font-size: 6.4pt; color: var(--ink-faint); transform: translateX(-50%); white-space: nowrap; }
.m-edge-labels { display: flex; justify-content: space-between; font-size: 6.8pt; color: var(--ink-faint); margin-top: 12pt; }
.measurement-dots .note { font-size: 7.6pt; color: var(--ink-soft); margin-top: 6pt; line-height: 1.4; }

/* ---------------- systems map ---------------- */
.systems-map { margin-bottom: 10pt; position: relative; }
.map-col { display: flex; flex-direction: column; align-items: center; gap: 8pt; }
.map-box { width: 100%; max-width: 460pt; border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 9pt; padding: 9pt 12pt; text-align: center; }
.map-box.dark { background: var(--black); color: #fff; border-color: var(--black); }
.map-box .t { font-size: 8.6pt; font-weight: 600; }
.map-box .s { font-size: 7.4pt; color: var(--ink-soft); margin-top: 2pt; }
.map-box.dark .s { color: #cfc8b8; }
.map-arrow { font-size: 9pt; color: var(--ink-faint); }
.map-split { display: grid; grid-template-columns: 1fr 1fr; gap: 12pt; width: 100%; max-width: 460pt; }
.map-axis { border: 0.75pt solid var(--panel-border); background: var(--panel-fill); border-radius: 9pt; padding: 9pt 11pt; text-align: left; }
.map-axis .h { display: flex; align-items: center; gap: 5pt; font-family: var(--mono); font-size: 6.8pt; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent); margin-bottom: 5pt; }
.map-axis .b { font-size: 7.6pt; line-height: 1.4; margin-bottom: 6pt; }
.map-axis .chip-row { display: flex; flex-wrap: wrap; gap: 4pt; }
.map-feedback-label { position: absolute; font-family: var(--mono); font-size: 6.4pt; letter-spacing: 0.05em; color: var(--accent); writing-mode: vertical-rl; text-transform: uppercase; }

/* ---------------- fallback blocks ---------------- */
.fallback-heading { font-weight: 600; margin-bottom: 8pt; }
.fallback-heading.fallback-heading-lg { font-size: 13pt; }
.fallback-heading.fallback-heading-sm { font-size: 9.5pt; color: var(--ink-soft); text-transform: uppercase; letter-spacing: 0.04em; font-family: var(--mono); font-weight: 500; }
.preformatted-panel { background: var(--black); color: #efe9dd; border-radius: 10pt; padding: 13pt 14pt; margin-bottom: 10pt; }
.preformatted-panel pre { margin: 0; font-family: var(--mono); font-size: 7.4pt; line-height: 1.5; white-space: pre-wrap; color: #d8d1c2; }
.preformatted-panel .section-label { color: var(--accent); }

/* ---------------- columns (generic two-up layout) ---------------- */
.columns-block { display: grid; grid-template-columns: 1fr 1fr; gap: 14pt; margin-bottom: 10pt; align-items: start; }
.columns-block.ratio-3-2 { grid-template-columns: 3fr 2fr; }
.columns-block.ratio-2-3 { grid-template-columns: 2fr 3fr; }
.columns-col > *:last-child { margin-bottom: 0; }

/* ---------------- reference columns ---------------- */
.reference-columns .rc-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4pt; }
.reference-columns .rc-intro { font-size: 8.2pt; color: var(--ink-soft); line-height: 1.45; margin-bottom: 12pt; }
.rc-body { column-count: 2; column-gap: 22pt; }
.rc-group { margin-bottom: 10pt; }
.rc-group h4 { break-after: avoid; font-family: var(--mono); font-size: 7pt; letter-spacing: 0.05em; text-transform: uppercase; color: var(--accent); margin: 0 0 5pt; line-height: 1.4; }
.rc-item { break-inside: avoid; display: flex; gap: 5pt; font-size: 7.4pt; line-height: 1.4; margin-bottom: 5pt; }
.rc-item .n { font-family: var(--mono); color: var(--ink-faint); flex: 0 0 auto; }
.rc-footer-note { display: flex; align-items: baseline; gap: 6pt; background: var(--chip-fill); border-radius: 8pt; padding: 8pt 11pt; margin-top: 8pt; font-size: 7.8pt; }

/* ---------------- markdown content (see markdown.ts) ---------------- */
.md { overflow-wrap: break-word; }
.md > :first-child { margin-top: 0; }
.md > :last-child { margin-bottom: 0; }
.md p { margin: 0 0 5pt; }
.md h1, .md h2, .md h3, .md h4, .md h5, .md h6 { font-size: 1em; font-weight: 600; margin: 0 0 4pt; }
.md ul, .md ol { margin: 2pt 0 5pt; padding-left: 13pt; }
.md li { margin: 0 0 2pt; }
.md li > p { margin: 0 0 2pt; }
.md li > ul, .md li > ol { margin: 2pt 0 0; }
.md a { color: var(--accent); text-decoration: underline; text-decoration-thickness: 0.5pt; text-underline-offset: 1.5pt; overflow-wrap: anywhere; }
.md code { font-family: var(--mono); font-size: 0.9em; background: var(--chip-fill); border-radius: 3pt; padding: 0.5pt 3pt; }
.md pre { font-family: var(--mono); font-size: 0.9em; line-height: 1.45; white-space: pre-wrap; margin: 0 0 8pt; background: var(--panel-fill); border: 0.75pt solid var(--panel-border); border-radius: 8pt; padding: 10pt 12pt; }
.md pre code { background: none; padding: 0; }
.md blockquote { margin: 0 0 5pt; padding-left: 8pt; border-left: 1.5pt solid var(--hairline); }
.md table { width: 100%; border-collapse: collapse; margin: 3pt 0 6pt; font-size: 0.94em; line-height: 1.35; }
.md th, .md td { text-align: left; vertical-align: top; padding: 2.5pt 10pt 2.5pt 0; border-bottom: 0.5pt solid var(--hairline); }
.md th { font-family: var(--mono); font-size: 6.4pt; font-weight: 500; letter-spacing: 0.05em; text-transform: uppercase; color: var(--ink-faint); border-bottom-color: var(--panel-border); }
.md tr:last-child td { border-bottom: none; }

/* Read This First (render.ts): set a touch tighter than content pages so it fits one page, as in Dalton's design */
.rtf .lead { font-size: 8.6pt; line-height: 1.4; margin-bottom: 7pt; }
.rtf .dark-panel { padding: 13pt 16pt; margin-bottom: 10pt; }
.rtf .dark-panel .md { font-size: 8.5pt; line-height: 1.45; }
.rtf .card .md { font-size: 8.2pt; line-height: 1.4; }
.rtf-required { display: flex; align-items: center; gap: 5pt; color: var(--accent); }
.rtf-required::before { content: ""; width: 5pt; height: 5pt; border-radius: 50%; background: var(--accent); }
.rtf-asks { list-style: none; margin: 0 0 10pt; padding: 0; border-top: 0.75pt solid var(--hairline); }
.rtf-asks li { display: flex; gap: 12pt; padding: 4.5pt 0; border-bottom: 0.75pt solid var(--hairline); font-size: 8.4pt; line-height: 1.4; color: var(--ink-soft); }
.rtf-asks .rtf-num { flex: 0 0 16pt; font-family: var(--mono); font-size: 7.4pt; color: var(--accent); padding-top: 1pt; }
.rtf-asks strong { color: var(--ink); font-weight: 600; }
.rtf-commitment .md p { margin: 0; }
.rtf-sign { font-family: var(--serif-italic); font-style: italic; font-size: 10.5pt; color: var(--ink); margin-top: 6pt; }
`;
