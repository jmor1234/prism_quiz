// lib/pdf/v2/schema.ts
//
// Structured document schema for the client health report PDF.
// The document is a fixed vocabulary of Blocks; all case-specific text lives
// in the data, never in the code that renders it.
//
// Body fields (bodies, notes, doses, list rows, provider and field cells) hold a
// markdown fragment copied verbatim from the report source and are rendered
// by markdown.ts, so tables, lists, emphasis and links keep their structure.
// Titles, labels, kickers and marker cells (name, value, range) are plain text.

import { z } from "zod";

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

const tone = z.enum(["neutral", "good", "warning", "danger", "info"]);

const severity = z.enum([
  "primary",
  "major",
  "contributing",
  "needsTesting",
]);

/** A lab marker as it is written on a lab report: value and range as text. */
const Marker = z.object({
  name: z.string(),
  /** Range exactly as the lab writes it, e.g. "<50", "44-121", ">1.0e1", "0.2-3.0". */
  range: z.string(),
  /** Unit shown after the range, e.g. "µg/g". */
  unit: z.string().optional(),
  /** Result value exactly as written, e.g. "193", "4.47e4", "<dl", "Positive". */
  value: z.string(),
  /** Editorial override for the note under the value (e.g. "Collapsed ratio").
   *  When absent, the note is computed from the parsed range/value. */
  note: z.string().optional(),
  /** For markers whose value can't be placed on a bar (e.g. "Positive"/"Negative"). */
  textOnly: z.boolean().optional(),
});
export type MarkerT = z.infer<typeof Marker>;

const Chip = z.string();

/** A table column beyond the two a designed card uses: header text as the
 *  label, the cell's markdown as the value. */
const Field = z.object({ label: z.string(), value: z.string() });

/** A further row of a card table that lists several items (markdown cells). */
const CardRowItem = z.object({ title: z.string(), provider: z.string(), fields: z.array(Field).optional() });

const SimpleCard = z.object({
  kicker: z.string().optional(),
  icon: z.string().optional(),
  title: z.string().optional(),
  body: z.string(),
  tone: tone.optional(),
});

// ---------------------------------------------------------------------------
// Block vocabulary
// ---------------------------------------------------------------------------

const CoverPage = z.object({ type: z.literal("coverPage") });

const Contents = z.object({ type: z.literal("contents") });

const HowToRead = z.object({
  type: z.literal("howToRead"),
  markerStatus: z.array(z.object({ label: z.string(), tone })),
  markerBarNote: z.string(),
  blackPanelLabel: z.string(),
  blackPanelNote: z.string(),
});

const PageTitle = z.object({
  type: z.literal("pageTitle"),
  icon: z.string().optional(),
  /** Large faded numeral on Key Patterns pages: the pattern index ("1") or
   *  the heading's own number ("1."); one digit is shown padded ("01"). */
  bigNumber: z.string().optional(),
  /** The big numeral is the heading's own leading number with its
   *  punctuation ("1." in "1. Gut Barrier"), taken out of the title and
   *  shown as report text. */
  numberFromHeading: z.boolean().optional(),
  tag: z.object({ label: z.string(), severity }).optional(),
  eyebrow: z.string().optional(),
  title: z.string(),
  subtitle: z.string().optional(),
  metric: z.string().optional(),
  metricLabel: z.string().optional(),
});

/** Generic markdown flow content: a paragraph, list, table or quote from the
 *  report, rendered as-is. The fallback for anything not recognized. */
const Lead = z.object({
  type: z.literal("lead"),
  body: z.string(),
});

const DarkPanel = z.object({
  type: z.literal("darkPanel"),
  icon: z.string().optional(),
  kicker: z.string(),
  title: z.string().optional(),
  body: z.string(),
});

const Card = z.object({
  type: z.literal("card"),
  ...SimpleCard.shape,
  footerLink: z.string().optional(),
  /** A list shown one step per line with an icon (Draw Instructions); each
   *  body is the list item's markdown. Shown before `body`. */
  steps: z.array(z.object({ icon: z.string(), body: z.string() })).optional(),
});

/** A heading that groups the supplement cards under it ("Phase 1: Weeks
 *  3-4"); `range` is made-up text ("Items 4 to 6 of 13"). */
const GroupHeader = z.object({
  type: z.literal("groupHeader"),
  title: z.string(),
  range: z.string().optional(),
});

const CardRow = z.object({
  type: z.literal("cardRow"),
  columns: z.number().int().min(2).max(4).optional(),
  cards: z.array(SimpleCard),
});

const NumberedChips = z.object({
  type: z.literal("numberedChips"),
  heading: z.string().optional(),
  items: z.array(z.object({ number: z.string(), label: z.string() })),
  dark: z.boolean().optional(),
});

const StatTiles = z.object({
  type: z.literal("statTiles"),
  heading: z.string().optional(),
  tiles: z.array(
    z.object({
      value: z.string(),
      unit: z.string().optional(),
      label: z.string(),
      tone: tone.optional(),
      dark: z.boolean().optional(),
    })
  ),
});

const PatternList = z.object({
  type: z.literal("patternList"),
  heading: z.string().optional(),
  items: z.array(
    z.object({
      icon: z.string(),
      number: z.string(),
      title: z.string(),
      oneLiner: z.string(),
      severity,
      severityLabel: z.string(),
      metric: z.string(),
    })
  ),
});

const MarkerPanel = z.object({
  type: z.literal("markerPanel"),
  legend: z.boolean().optional(),
  /** The source table's column order. Each row's cells are emitted in this
   *  order (CSS places them), so the text keeps its source order. */
  columns: z.array(z.enum(["name", "value", "range"])).optional(),
  groups: z.array(
    z.object({
      label: z.string().optional(),
      markers: z.array(Marker),
    })
  ),
});

const SymptomRatings = z.object({
  type: z.literal("symptomRatings"),
  heading: z.string().optional(),
  /** `note`: the words that follow the rating in its bullet (markdown). */
  items: z.array(z.object({ label: z.string(), score: z.number().int().min(0).max(5), note: z.string().optional() })),
  notes: z.array(z.string()).optional(),
});

const TestReadings = z.object({
  type: z.literal("testReadings"),
  heading: z.string().optional(),
  items: z.array(
    z.object({
      name: z.string(),
      value: z.string(),
      note: z.string().optional(),
      bar: z.object({ range: z.string(), value: z.string() }).optional(),
      chip: z.object({ label: z.string(), tone }).optional(),
    })
  ),
});

const StepFlow = z.object({
  type: z.literal("stepFlow"),
  heading: z.string().optional(),
  steps: z.array(z.object({ label: z.string(), body: z.string() })),
  result: z.object({
    label: z.string(),
    body: z.string(),
    tone: z.enum(["danger", "dark"]).default("danger"),
  }),
});

/** Icon + title + status pill + an ordered list of labelled sections.
 *  Used for the breath/OAT/mycotoxin/microbiome test summaries, where each
 *  item is "what it showed / what it means for you / does it change the plan". */
const FindingCards = z.object({
  type: z.literal("findingCards"),
  columns: z.number().int().min(1).max(4).optional(),
  items: z.array(
    z.object({
      icon: z.string(),
      title: z.string(),
      status: z.object({ label: z.string(), tone }),
      sections: z.array(z.object({ label: z.string(), body: z.string() })),
    })
  ),
});

const CalloutWarning = z.object({
  type: z.literal("calloutWarning"),
  icon: z.string().optional(),
  kicker: z.string().optional(),
  title: z.string().optional(),
  body: z.string(),
  tone: tone.default("warning"),
});

const DecisionQuestions = z.object({
  type: z.literal("decisionQuestions"),
  heading: z.string().optional(),
  items: z.array(
    z.object({
      qNumber: z.string(),
      question: z.string(),
      ifYes: z.object({ label: z.string(), body: z.string() }),
      ifNo: z.object({ label: z.string(), body: z.string() }),
    })
  ),
});

const DiagnosticCard = z.object({
  type: z.literal("diagnosticCard"),
  icon: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  priority: z.string().optional(),
  provider: z.string(),
  triggeredBy: z.string().optional(),
  fields: z.array(Field).optional(),
  /** Rows after the first of a multi-row Diagnostic table: one card lists
   *  every row, then the shared body. */
  more: z.array(CardRowItem).optional(),
  body: z.string(),
  note: z.string().optional(),
  outcomes: z
    .array(z.object({ label: z.string(), body: z.string(), tone }))
    .optional(),
});

const CodeList = z.object({
  type: z.literal("codeList"),
  intro: z.string(),
  codes: z.array(z.object({ code: z.string(), label: z.string() })),
});

const Checklist = z.object({
  type: z.literal("checklist"),
  title: z.string().optional(),
  items: z.array(z.object({ icon: z.string().optional(), body: z.string() })),
});

const MacroTargets = z.object({
  type: z.literal("macroTargets"),
  heading: z.string().optional(),
  tiles: z.array(z.object({ value: z.string(), label: z.string() })),
  highlight: z.object({ value: z.string(), label: z.string() }).optional(),
});

const ChipGroups = z.object({
  type: z.literal("chipGroups"),
  columns: z.array(
    z.object({
      heading: z.string(),
      tone: z.enum(["good", "hold"]),
      groups: z.array(z.object({ label: z.string(), chips: z.array(Chip) })),
      note: z.string().optional(),
    })
  ),
});

const DayTimeline = z.object({
  type: z.literal("dayTimeline"),
  heading: z.string().optional(),
  items: z.array(z.object({ time: z.string(), body: z.string() })),
});

const Schedule = z.object({
  type: z.literal("schedule"),
  columns: z.array(
    z.object({
      icon: z.string(),
      label: z.string(),
      sublabel: z.string().optional(),
      items: z.array(z.object({ name: z.string(), detail: z.string() })),
    })
  ),
});

const SupplementCard = z.object({
  type: z.literal("supplementCard"),
  icon: z.string(),
  name: z.string(),
  subtitle: z.string().optional(),
  provider: z.object({
    name: z.string(),
    linkText: z.string().optional(),
    code: z.string().optional(),
  }),
  fields: z.array(Field).optional(),
  /** Rows after the first of a multi-row Supplement table (as for diagnostics). */
  more: z.array(CardRowItem).optional(),
  /** The source's own label for the dose field (e.g. "Dosage and Timing"). */
  doseLabel: z.string().optional(),
  dose: z.string().optional(),
  timing: z.string().optional(),
  targets: z.string().optional(),
  /** The source's own label for the body (e.g. "Notes"), shown above it. */
  notesLabel: z.string().optional(),
  body: z.string(),
  evidence: z.array(z.string()).optional(),
  escalation: z
    .array(z.object({ label: z.string(), body: z.string(), tone }))
    .optional(),
});

const KeepApartCallout = z.object({
  type: z.literal("keepApartCallout"),
  title: z.string().optional(),
  a: z.object({ title: z.string(), note: z.string() }),
  b: z.object({ title: z.string(), note: z.string() }),
});

const MeasurementDots = z.object({
  type: z.literal("measurementDots"),
  label: z.string(),
  values: z.array(z.object({ value: z.string(), aboveThreshold: z.boolean().optional() })),
  rangeLoLabel: z.string(),
  rangeHiLabel: z.string(),
  threshold: z.object({ value: z.string(), label: z.string() }).optional(),
  note: z.string(),
});

const SystemsMap = z.object({
  type: z.literal("systemsMap"),
  heading: z.string().optional(),
  subtitle: z.string().optional(),
  start: z.object({ kicker: z.string(), title: z.string() }),
  sequence: z.array(z.object({ title: z.string(), subtitle: z.string().optional() })),
  split: z.object({
    left: z.object({ icon: z.string(), title: z.string(), body: z.string(), chips: z.array(Chip) }),
    right: z.object({ icon: z.string(), title: z.string(), body: z.string(), chips: z.array(Chip) }),
  }),
  merge: z.object({ title: z.string(), subtitle: z.string().optional() }),
  feedbackLeft: z.string().optional(),
  feedbackRight: z.string().optional(),
});

/** Generic fallback blocks (with `lead`): rendered whenever a markdown
 *  structure isn't recognized by fromMarkdown.ts, so nothing is ever
 *  silently dropped. */
const FallbackHeading = z.object({
  type: z.literal("fallbackHeading"),
  level: z.number().int().min(1).max(6),
  text: z.string(),
});

const Preformatted = z.object({
  type: z.literal("preformatted"),
  heading: z.string().optional(),
  text: z.string(),
});

/** A ```mermaid block: drawn as a flowchart in the print browser, or left
 *  as its source when it cannot be drawn. `labels` are the node and edge
 *  labels the drawing must show (the in-page check). */
const Diagram = z.object({
  type: z.literal("diagram"),
  source: z.string(),
  labels: z.array(z.string()),
});

const ReferenceColumns = z.object({
  type: z.literal("referenceColumns"),
  heading: z.string(),
  count: z.string(),
  intro: z.string().optional(),
  groups: z.array(
    z.object({
      heading: z.string(),
      items: z.array(z.object({ n: z.string(), text: z.string() })),
    })
  ),
  footerNote: z.string().optional(),
});

const LeafBlock = z.discriminatedUnion("type", [
  GroupHeader,
  Diagram,
  CoverPage,
  Contents,
  HowToRead,
  PageTitle,
  Lead,
  DarkPanel,
  Card,
  CardRow,
  NumberedChips,
  StatTiles,
  PatternList,
  MarkerPanel,
  SymptomRatings,
  TestReadings,
  StepFlow,
  FindingCards,
  CalloutWarning,
  DecisionQuestions,
  DiagnosticCard,
  CodeList,
  Checklist,
  MacroTargets,
  ChipGroups,
  DayTimeline,
  Schedule,
  SupplementCard,
  KeepApartCallout,
  MeasurementDots,
  SystemsMap,
  ReferenceColumns,
  FallbackHeading,
  Preformatted,
]);
export type LeafBlockT = z.infer<typeof LeafBlock>;

/** Generic two-column layout: an arbitrary run of (non-columns) blocks on
 *  each side, laid out as a grid and moved by the paginator as one atomic
 *  unit. Used wherever the design puts two things side by side (a narrative
 *  pair, a dark panel next to stat tiles, two findings, two chip groups)
 *  without a dedicated block type for that pairing. Not itself nestable. */
const Columns = z.object({
  type: z.literal("columns"),
  left: z.array(LeafBlock),
  right: z.array(LeafBlock),
  ratio: z.enum(["1:1", "3:2", "2:3"]).optional(),
});

export const Block = z.discriminatedUnion("type", [...LeafBlock.options, Columns]);
export type BlockT = z.infer<typeof Block>;

// ---------------------------------------------------------------------------
// Page / document
// ---------------------------------------------------------------------------

const Toc = z.object({
  title: z.string(),
  level: z.union([z.literal(1), z.literal(2)]),
  number: z.string().optional(),
});

// A Section is a run of blocks that is measured and paginated at print time
// (see generate.ts): a small pagination pass places blocks onto
// 8.5x11in pages in order, starting a new page when a block doesn't fit, or
// when a section says startsNewPage. `lead` and `referenceColumns` blocks
// split to fill the rest of a page; every other block moves whole, and is
// split only if it is taller than a whole page. Running headers, footers and
// contents page numbers are derived from that pass, not authored.
const Section = z.object({
  id: z.string(),
  /** Running header label shown on every page this section lands on, e.g. "KEY PATTERNS". */
  runningHeader: z.string(),
  startsNewPage: z.boolean().default(true),
  // Usually one entry; a section that opens both a numbered top-level
  // section and its first sub-section (e.g. "04 Assessment Findings" plus
  // "Stool Testing (GI-MAP)") lists both, in order, so contents shows both
  // lines pointing at the same page.
  toc: z.array(Toc).optional(),
  blocks: z.array(Block),
});
export type SectionT = z.infer<typeof Section>;

const Meta = z.object({
  clientFullName: z.string(),
  clientShortName: z.string(),
  /** The assessment's name, e.g. "Prism Health Assessment". */
  title: z.string(),
  reportDate: z.string(),
  preparedBy: z.string(),
  tagline: z.string(),
  analysisFramework: z.string(),
  disclaimer: z.string(),
});
export type MetaT = z.infer<typeof Meta>;

export const ReportDocument = z.object({
  meta: Meta,
  sections: z.array(Section),
});
export type ReportDocumentT = z.infer<typeof ReportDocument>;
