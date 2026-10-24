// Renders an assessment markdown file in the v2 PDF design and writes
// assessment.pdf plus one PNG per page, then checks every word made it in:
// npx tsx scripts/render-assessment-pdf.ts <assessment.md> <outDir> [name]
import { promises as fs } from "node:fs";
import path from "node:path";
import { markdownToDocument } from "@/lib/pdf/v2/fromMarkdown";
import { renderDocument } from "@/lib/pdf/v2/generate";
import { checkVerbatim } from "@/lib/pdf/v2/verbatim";

async function main() {
  const [mdPath, outDir, name] = process.argv.slice(2);
  if (!mdPath || !outDir) throw new Error("Usage: npx tsx scripts/render-assessment-pdf.ts <assessment.md> <outDir> [name]");
  const markdown = await fs.readFile(mdPath, "utf-8");
  await fs.mkdir(outDir, { recursive: true });
  const doc = markdownToDocument(markdown, { reportDate: new Date().toISOString().slice(0, 10), clientName: name });
  const { pdf, pages, html } = await renderDocument(doc, async (page) => {
    const els = await page.$$(".page");
    for (const [i, el] of els.entries()) await el.screenshot({ path: path.join(outDir, `page-${String(i).padStart(2, "0")}.png`) });
  });
  await fs.writeFile(path.join(outDir, "assessment.pdf"), pdf);
  const { units, misses } = checkVerbatim(markdown, html);
  console.log(`${pages} pages · ${units} units · ${misses.length} verbatim misses`);
  for (const m of misses) console.log("  miss:", JSON.stringify(m).slice(0, 200));
}

main();
