// lib/pdf/v2/pdfFonts.ts
//
// Lists the fonts a printed PDF embeds, so generate.ts can fail a render
// where Chromium fell back to a non-Plex font for some character. Reads the
// /BaseFont and /FontName entries from the raw bytes and from any compressed
// object streams. /FontName matters for Type3 fonts, which have no /BaseFont:
// serverless Chromium prints CFF fonts (such as its Fira Mono fallback) and
// color emoji that way, naming them only in their font descriptor.

import { inflateSync } from "node:zlib";

export function pdfFontNames(pdf: Uint8Array): string[] {
  const raw = Buffer.from(pdf).toString("latin1");
  const texts = [raw];
  for (let i = raw.indexOf("/ObjStm"); i >= 0; i = raw.indexOf("/ObjStm", i + 1)) {
    const start = raw.indexOf("stream", i) + "stream".length;
    const body = raw.slice(start, raw.indexOf("endstream", start)).replace(/^\r?\n/, "");
    try {
      texts.push(inflateSync(Buffer.from(body, "latin1")).toString("latin1"));
    } catch {
      texts.push("/BaseFont /unreadable-object-stream");
    }
  }
  const names = new Set<string>();
  for (const t of texts) {
    for (const m of t.matchAll(/\/(?:BaseFont|FontName)\s*\/([^\s/<>[\]()]+)/g)) names.add(m[1].replace(/^[A-Z]{6}\+/, ""));
  }
  return [...names].sort();
}

/** Embedded fonts that are not IBM Plex; empty when the PDF is all Plex. */
export function nonPlexFonts(pdf: Uint8Array): string[] {
  return pdfFontNames(pdf).filter((n) => !n.startsWith("IBMPlex"));
}
