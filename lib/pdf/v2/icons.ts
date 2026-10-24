// lib/pdf/v2/icons.ts
//
// Small inline line icons (lucide-style, hand-written) used across blocks.
// Not exact matches to any icon set; placement and size are what matter.

const ICONS: Record<string, string> = {
  heart: `<path d="M12 21s-7.5-4.6-10-9.2C.4 8.6 2 5 5.5 5c2 0 3.5 1.2 4.5 2.7C11 6.2 12.5 5 14.5 5 18 5 19.6 8.6 22 11.8 19.5 16.4 12 21 12 21z"/>`,
  droplet: `<path d="M12 2s6 7 6 11.5A6 6 0 0 1 6 13.5C6 9 12 2 12 2z"/>`,
  zap: `<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/>`,
  wind: `<path d="M3 8h11a3 3 0 1 0-3-3M3 16h14a3 3 0 1 1-3 3M3 12h17a2.5 2.5 0 1 0-2.5-2.5"/>`,
  thermometer: `<path d="M10 14V4a2 2 0 1 1 4 0v10a4 4 0 1 1-4 0z"/>`,
  activity: `<path d="M2 12h4l2-7 4 14 2-7h8"/>`,
  flask: `<path d="M9 2h6M10 2v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-3.5L14 8V2"/>`,
  search: `<circle cx="10.5" cy="10.5" r="6.5"/><path d="M21 21l-5-5"/>`,
  "alert-triangle": `<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>`,
  "check-circle": `<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>`,
  check: `<path d="M4 12l5 5 11-11"/>`,
  x: `<path d="M5 5l14 14M19 5L5 19"/>`,
  sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M4 12H1M23 12h-3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>`,
  moon: `<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>`,
  footprints: `<circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/><path d="M8 10v4M16 20v-1"/>`,
  leaf: `<path d="M4 20c8 0 16-6 16-16-10 0-16 8-16 16z"/><path d="M7 17c3-3 6-6 9-11"/>`,
  sparkle: `<path d="M12 2l2 7 7 2-7 2-2 7-2-7-7-2 7-2 2-7z"/>`,
  package: `<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>`,
  shield: `<path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5l8-3z"/>`,
  pill: `<rect x="3" y="10" width="18" height="8" rx="4" transform="rotate(-30 12 14)"/><path d="M8.5 9.5l6 6"/>`,
  clock: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>`,
  refresh: `<path d="M21 12a9 9 0 1 1-3-6.7M21 4v5h-5"/>`,
  link: `<path d="M9 15l6-6M8 13l-2 2a3.5 3.5 0 0 0 5 5l3-3M16 11l2-2a3.5 3.5 0 0 0-5-5l-3 3"/>`,
  info: `<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>`,
  map: `<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/>`,
  bug: `<path d="M8 2l2 2M16 2l-2 2M12 8v11M6 12H3M21 12h-3M7 8l-2-2M17 8l2-2M5 16l-2 2M19 16l2 2"/><rect x="7" y="7" width="10" height="12" rx="5"/>`,
  scale: `<path d="M12 3v18M5 7h14M5 7l-3 6a3 3 0 0 0 6 0L5 7zM19 7l-3 6a3 3 0 0 0 6 0L19 7z"/>`,
  utensils: `<path d="M6 2v7a2 2 0 0 0 4 0V2M8 9v13M18 2c-2 0-3 2-3 5v3h3v10"/>`,
  scale2: `<path d="M4 21h16"/>`,
  layers: `<path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5"/>`,
  loop: `<path d="M17 2l4 4-4 4M7 22l-4-4 4-4M21 6H8a5 5 0 0 0-5 5v1M3 18h13a5 5 0 0 0 5-5v-1"/>`,
  cup: `<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9zM17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 2.5v3M12 2.5v3"/>`,
};

const FALLBACK = `<circle cx="12" cy="12" r="8"/>`;

export function icon(name: string | undefined, cls = ""): string {
  const body = (name && ICONS[name]) || FALLBACK;
  // width/height="1em" keeps the SVG from falling back to the browser's
  // default replaced-element size (300x150 CSS px) wherever no stylesheet
  // rule matches it; every actual on-page size still comes from CSS.
  return `<svg class="icon-svg${cls ? ` ${cls}` : ""}" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}

// ---------------------------------------------------------------------------
// Per-item icons. A card's icon is picked from its title by keyword, first
// match wins, so every card in a section does not wear the same glyph. The
// tile colour follows the icon (one tint per icon, as in the design).
// ---------------------------------------------------------------------------

export type IconKind = "diagnostic" | "supplement" | "lifestyle" | "drawStep";

const RULES: Record<IconKind, [RegExp, string][]> = {
  diagnostic: [
    [/\b(ekg|ecg|holter|cardio|cardiac|heart|arrhythm|echocardio|electrophysiolog)/i, "heart"],
    [/\b(sleep|polysomno)/i, "moon"],
    [/\b(breath test|breath testing|sibo|lactulose|glucose breath)/i, "wind"],
    [/\b(stool|gi-map|gi effects|calprotectin|lactoferrin|zoomer|parasit|pylori|microbiome)/i, "bug"],
    [/\b(urine|urinary|indican|dipstick|microalbumin)/i, "droplet"],
    [/\b(thyroid|tsh|t3|t4|tpo)\b/i, "thermometer"],
    [/\b(cortisol|dhea|testosterone|estradiol|progesterone|prolactin|hormone|shbg)/i, "activity"],
    [/\b(colonoscop|endoscop|x-ray|panoramic|imaging|ultrasound|scan|mri|dexa|evaluation|referral|screening|consult|psychotherap)/i, "search"],
  ],
  supplement: [
    [/\b(magnesium|mag\+|zinc|selenium|iron|mineral|salt|calcium|boron|potassium|copper|iodine|electrolyte)/i, "layers"],
    [/\b(probiotic|biotic|boulardii|spore|flora|akkermansia|butyr|fiber|guar|psyllium|glutamine|pendulum)/i, "leaf"],
    [/\b(enzyme|zymes|betaine|digest|bile|tudca|artichoke|ginger|triphala|gastro|cascara)/i, "utensils"],
    [/\b(microcidin|cidal|dysbiocide|pau d|caprylic|garlic|allicin|berberine|oregano|interfase|lactoferrin|mastic|histamin)/i, "shield"],
    [/\b(thyroid|t3|t4|tyro|liothyronine|progesterone|pregnenolone|dhea)/i, "thermometer"],
    [/\b(vitamin|b-complex|b complex|thiamine|thiamin|thiamax|benfotiamine|b12|folate|multivitamin|acerola|ubiquinol|coq10|energi|basic nutrients)/i, "sparkle"],
    [/\b(glycine|theanine|gaba|melatonin|rhodiola|phosphatidylserine|inositol|ashwagandha)/i, "moon"],
    [/\b(omega|fish oil|krill|proomega)/i, "droplet"],
    [/\b(nattokinase|aspirin)/i, "heart"],
  ],
  drawStep: [
    [/\b(exercise|workout|strenuous|training)/i, "x"],
    [/\b(biotin|multivitamin|supplements?)\b/i, "pill"],
    [/\b(fast|fasting|calories|water only|coffee|caffeine|thyroid|medication)/i, "clock"],
  ],
  lifestyle: [
    [/\b(ground|beach|barefoot|earthing)/i, "leaf"],
    [/\b(sleep|bedtime|circadian|night|evening|melatonin|blue light|screen)/i, "moon"],
    [/\b(sun|light|morning|infrared|nir)/i, "sun"],
    [/\b(walk|movement|exercise|training|strength|resistance|steps|activity|mobility)/i, "footprints"],
    [/\b(coffee|tea|caffeine)\b/i, "cup"],
    [/\b(gluten|food|diet|meal|eat|calori|protein|carb|nutri|restaurant|fruit|carrot|dairy|milk|breakfast|fasting)/i, "utensils"],
    [/\b(pufa|fats?\b|oils?\b|seed oil|omega)/i, "droplet"],
    [/\b(salt|sodium|electrolyte|hydrat|water)/i, "droplet"],
    [/\b(vagal|vagus|breath|stress|relax|meditat|nervous system|gargl|hum)/i, "wind"],
    [/\b(thyroid)/i, "thermometer"],
    [/\b(donate|blood donation|dental|teeth|oral)/i, "heart"],
  ],
};

const DEFAULT_ICON: Record<IconKind, string> = { diagnostic: "flask", supplement: "pill", lifestyle: "sparkle", drawStep: "check" };

/** The icon for a card of `kind` titled `title`. */
export function iconFor(kind: IconKind, title: string): string {
  for (const [re, name] of RULES[kind]) if (re.test(title)) return name;
  return DEFAULT_ICON[kind];
}

const TINT: Record<string, "accent" | "neutral" | "good" | "warn"> = {
  moon: "neutral",
  flask: "neutral",
  pill: "neutral",
  layers: "neutral",
  leaf: "good",
  wind: "good",
  droplet: "good",
  footprints: "warn",
  utensils: "warn",
  sparkle: "warn",
  cup: "warn",
  activity: "warn",
  check: "good",
};

/** The icon tile's colour class for an icon: accent unless listed. */
export function tintOf(name: string | undefined): string {
  return `tint-${(name && TINT[name]) || "accent"}`;
}
