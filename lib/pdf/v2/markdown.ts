// lib/pdf/v2/markdown.ts
//
// Every markdown-derived body field in a ReportDocument holds a markdown
// fragment taken verbatim from the report source (see fromMarkdown.ts). This
// renders one fragment to HTML with the same remark pipeline that parsed the
// report (GFM on), so tables, lists, emphasis, links and inline code keep
// their structure wherever they land in the design.
//
// Safe by construction: the HTML is serialized from the hast tree. Raw HTML
// in the markdown becomes literal text (escaped on output, never live
// markup), images become their alt text (no remote fetch at print time), and
// links keep an href only for http(s) and mailto.
//
// Reference-style links, footnote calls and definitions render as their
// literal source text ("[text][ref]", "[^1]", "[ref]: url"). A fragment is
// rendered without the rest of the document, so a reference may or may not
// resolve inside it; rendering the source literally gives the same text
// either way, and the definitions stay visible instead of vanishing.

import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { toHast } from "mdast-util-to-hast";
import { toHtml } from "hast-util-to-html";
import type { Root as MdRoot, Nodes as MdNodes, Paragraph, RootContent } from "mdast";

type HastNode = { type: string; tagName?: string; properties?: Record<string, unknown>; children?: HastNode[] };

const parser = unified().use(remarkParse).use(remarkGfm);

function sliceOf(source: string, n: MdNodes): string {
  const s = n.position?.start.offset;
  const e = n.position?.end.offset;
  return s === undefined || e === undefined ? "" : source.slice(s, e);
}

function neutralize(node: MdNodes, source: string): void {
  if (!("children" in node)) return;
  const kids = node.children as MdNodes[];
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i];
    if (k.type === "html") kids[i] = { type: "text", value: k.value };
    else if (k.type === "image" || k.type === "imageReference") kids[i] = { type: "text", value: k.alt ?? "" };
    else if (k.type === "linkReference" || k.type === "footnoteReference") kids[i] = { type: "text", value: sliceOf(source, k) };
    else if (k.type === "definition") kids[i] = { type: "paragraph", children: [{ type: "text", value: sliceOf(source, k) }] };
    else if (k.type === "footnoteDefinition") {
      neutralize(k, source);
      const label: Paragraph = { type: "paragraph", children: [{ type: "text", value: `[^${k.label ?? k.identifier}]:` }] };
      const body = k.children as RootContent[];
      if (body[0]?.type === "paragraph") body[0].children.unshift({ type: "text", value: `[^${k.label ?? k.identifier}]: ` });
      else body.unshift(label);
      kids.splice(i, 1, ...(body as MdNodes[]));
      i += body.length - 1;
    } else {
      // A row with more cells than the header would lose the extras in
      // mdast-util-to-hast; pad every row to the widest one instead.
      if (k.type === "table") {
        const width = Math.max(...k.children.map((r) => r.children.length));
        for (const r of k.children) while (r.children.length < width) r.children.push({ type: "tableCell", children: [] });
        const align = k.align ?? [];
        k.align = Array.from({ length: width }, (_, i) => align[i] ?? null); // to-hast cuts rows to align's length
      }
      neutralize(k, source);
    }
  }
}

function safeLinks(node: HastNode): void {
  if (node.type === "element" && node.tagName === "a" && node.properties) {
    const href = String(node.properties.href ?? "");
    if (!/^(https?:|mailto:)/i.test(href)) delete node.properties.href;
  }
  for (const c of node.children ?? []) safeLinks(c);
}

/** Renders a markdown fragment to HTML. `inline` drops the <p> wrapper when
 *  the fragment is a single paragraph, for short cells and list rows. */
export function md(source: string, inline = false): string {
  const tree = parser.parse(source) as MdRoot;
  neutralize(tree, source);
  const hast = toHast(tree);
  safeLinks(hast);
  if (inline && hast.type === "root") {
    const kids = hast.children.filter((c) => !(c.type === "text" && !c.value.trim()));
    if (kids.length === 1 && kids[0].type === "element" && kids[0].tagName === "p") hast.children = kids[0].children;
  }
  return toHtml(hast);
}
