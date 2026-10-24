// lib/pdf/v2/markers.ts
//
// The in-range call for one lab marker, shown to the client: parses the
// range and value text as the lab (or clinician) wrote them and returns the
// bar geometry, a status and a short note. This is the only place a status
// is decided; render.ts just draws it.
//
// Rules:
//  - Digit-group commas are ignored ("150,000").
//  - Ranges: "lo-hi" (separator "-", "–", "—" or "to", bounds may be
//    negative), "<X"/">X", "<=X"/">=X", "≤X"/"≥X", "below X"/"above X".
//    "N x 10^k" and e-notation both parse as exponents and put the bar on a
//    log scale.
//  - Status, the same for every bound form, as Dalton's mock applies it
//    (HbA1c 5.7 against "Below 5.7%" is amber): beyond a bound is out of
//    range (danger), exactly at a bound is "At the threshold" (warning),
//    anything else is in range (good). No proximity zone: nobody has made
//    that clinical call.
//  - "<dl" and "below detection" sit at zero: in range against "<X", out of
//    range against ">X" or "lo-hi" with lo above zero. Note: "Undetectable".
//  - Word results: positive, detected, present are bad; negative, not
//    detected, absent are good; any other non-numeric value (Normal, High,
//    N/A, Trace) is neutral: no bar, no tone, no note.
//  - A range that does not parse is neutral: the value shows, no bar, no note.

export type MarkerStatus = "good" | "warning" | "danger" | "neutral";

export interface ParsedMarker {
  /** 0-1 position of the low edge of the green band, or null if open-ended low. */
  bandLo: number | null;
  /** 0-1 position of the high edge of the green band, or null if open-ended high. */
  bandHi: number | null;
  /** 0-1 position of the result tick, or null when there is no bar. */
  resultPos: number | null;
  /** False when there is nothing to draw a bar for (word result or unparseable range). */
  bar: boolean;
  /** True for a word result (Positive, Normal): shown as a chip, never on a bar. */
  text: boolean;
  status: MarkerStatus;
  note: string;
  isLog: boolean;
}

const NUM = String.raw`-?(?:\d+\.?\d*|\.\d+)(?:\s*[x×*]\s*10\s*\^\s*[-+]?\d+|e[-+]?\d+)?`;
const LOG = /\d\s*e[-+]?\d|10\s*\^/i;

function stripCommas(s: string): string {
  return s.replace(/(\d),(?=\d{3}(?!\d))/g, "$1");
}

function toNum(s: string): number {
  const m = s.match(/^(.+?)\s*[x×*]\s*10\s*\^\s*([-+]?\d+)$/);
  return m ? parseFloat(m[1]) * Math.pow(10, parseInt(m[2], 10)) : parseFloat(s);
}

type Range =
  | { kind: "below"; hi: number }
  | { kind: "above"; lo: number }
  | { kind: "between"; lo: number; hi: number }
  | { kind: "unknown" };

function parseRange(rangeText: string): Range {
  const t = stripCommas(rangeText).trim();
  let m = t.match(new RegExp(`^(<=|>=|≤|≥|<|>)\\s*(${NUM})`, "i"));
  if (m) {
    const x = toNum(m[2]);
    if (m[1] === "<" || m[1] === "<=" || m[1] === "≤") return { kind: "below", hi: x };
    return { kind: "above", lo: x };
  }
  m = t.match(new RegExp(`^(below|above)\\s+(${NUM})`, "i"));
  if (m) {
    const x = toNum(m[2]);
    return m[1].toLowerCase() === "below" ? { kind: "below", hi: x } : { kind: "above", lo: x };
  }
  m = t.match(new RegExp(`(${NUM})\\s*(?:-|–|—|to)\\s*(${NUM})`, "i"));
  if (m) {
    const lo = toNum(m[1]);
    const hi = toNum(m[2]);
    if (lo <= hi) return { kind: "between", lo, hi };
  }
  return { kind: "unknown" };
}

/** Reads a word result, or null when the value is numeric (or "<dl"). */
function wordResult(v: string): MarkerStatus | null {
  if (/^(not detected|negative|absent)\b/i.test(v)) return "good";
  if (/^(positive|detected|present)\b/i.test(v)) return "danger";
  return new RegExp(NUM).test(v) ? null : "neutral";
}

function above(value: number, bound: number): string {
  const ratio = bound > 0 ? value / bound : 0;
  if (ratio >= 2) return `${Math.round(ratio)}x above range`;
  if (ratio >= 1.3) return `${ratio.toFixed(1)}x above range`;
  return "Above range";
}

/** Places a value on [scaleLo, scaleHi] and clamps to [0, 1]. */
function place(value: number, scaleLo: number, scaleHi: number, isLog: boolean): number {
  const v = isLog ? Math.log10(Math.max(value, 1e-9)) : value;
  const lo = isLog ? Math.log10(Math.max(scaleLo, 1e-9)) : scaleLo;
  const hi = isLog ? Math.log10(Math.max(scaleHi, 1e-9)) : scaleHi;
  if (hi === lo) return 0.5;
  return Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
}

const NO_BAR = { bandLo: null, bandHi: null, resultPos: null, bar: false } as const;

export function parseMarker(rangeText: string, valueText: string): ParsedMarker {
  const valueClean = stripCommas(valueText).trim();
  const undetectable = /^<\s*dl\b|below detection/i.test(valueClean);
  const isLog = LOG.test(rangeText) || LOG.test(valueClean);

  if (!undetectable) {
    const word = wordResult(valueClean);
    if (word) return { ...NO_BAR, text: true, status: word, note: "", isLog: false };
  }

  const range = parseRange(rangeText);
  if (range.kind === "unknown") {
    return { ...NO_BAR, text: false, status: "neutral", note: undetectable ? "Undetectable" : "", isLog };
  }
  const v = undetectable ? 0 : toNum((valueClean.match(new RegExp(NUM, "i")) as RegExpMatchArray)[0]);

  // Scale padding: give the band room on either side so the tick isn't at the edge.
  let scaleLo: number;
  let scaleHi: number;
  if (range.kind === "between") {
    const span = range.hi - range.lo || Math.abs(range.hi) || 1;
    scaleLo = range.lo >= 0 ? Math.max(0, range.lo - span * 0.6) : range.lo - span * 0.6;
    scaleHi = range.hi + span * 0.6;
  } else if (range.kind === "below") {
    scaleLo = 0;
    scaleHi = range.hi * (isLog ? 100 : 1.8);
  } else {
    scaleLo = range.lo * (isLog ? 0.01 : 0.4);
    scaleHi = range.lo * (isLog ? 1000 : 1.8);
  }
  if (isLog && scaleLo <= 0) scaleLo = (range.kind === "below" ? range.hi : range.lo) * 1e-4 || 1e-2;

  const bandLo = range.kind === "below" ? null : place(range.lo, scaleLo, scaleHi, isLog);
  const bandHi = range.kind === "above" ? null : place(range.hi, scaleLo, scaleHi, isLog);
  const resultPos = place(v, scaleLo, scaleHi, isLog);

  let status: MarkerStatus;
  let note: string;
  const lo = range.kind === "below" ? undefined : range.lo;
  const hi = range.kind === "above" ? undefined : range.hi;
  if (lo !== undefined && v < lo) [status, note] = ["danger", "Below range"];
  else if (hi !== undefined && v > hi) [status, note] = ["danger", above(v, hi)];
  else if (v === lo || v === hi) [status, note] = ["warning", "At the threshold"];
  else [status, note] = ["good", "In range"];
  if (undetectable) note = "Undetectable";

  return { bandLo, bandHi, resultPos, bar: true, text: false, status, note, isLog };
}
