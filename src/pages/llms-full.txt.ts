// llms-full.txt（生成AI向けの全文版、https://llmstxt.org の形式）。2026-12-06 追加。
// llms.txt は「どのページで何がわかるか」の案内、こちらは記事・資料の本文をMarkdownにしてまとめたもの。
// 中身はすべてNotionのキャッシュから作るので、記事や資料を足してもこのファイルの修正は不要。
import type { APIRoute } from "astro";
import { SITE_NAME, SITE_NAME_KANA, SITE_URL, SITE_DESCRIPTION, SITE_TAGLINE } from "@/consts";
import { getAllPosts } from "@/lib/posts";
import { getAllResources } from "@/lib/resources";
import type { BlockNode, RichTextItem } from "@/lib/types";

const oneLine = (text: string | null | undefined) => (text || "").replace(/\s+/g, " ").trim();

function inline(items: RichTextItem[] | undefined, siteUrl: string): string {
  return (items || [])
    .map((r) => {
      let t = r.text;
      if (!t) return "";
      if (r.code) t = `\`${t}\``;
      else if (r.bold) t = `**${t}**`;
      if (r.href) {
        const href = r.href.startsWith("/") ? `${siteUrl}${r.href}` : r.href;
        t = `[${t}](${href})`;
      }
      return t;
    })
    .join("");
}

function blocksToMarkdown(blocks: BlockNode[], siteUrl: string, depth = 0): string[] {
  const out: string[] = [];
  const indent = "  ".repeat(depth);
  let n = 0;
  for (const b of blocks) {
    const text = inline(b.richText, siteUrl);
    const children = b.children && b.children.length > 0 ? b.children : [];
    if (b.type !== "numbered_list_item") n = 0;
    switch (b.type) {
      case "heading_1":
      case "heading_2":
      case "heading_3":
      case "heading_4": {
        // 記事タイトルを「##」にするので、本文の見出しは1段下げる
        const level = Math.min((b.level ?? Number(b.type.slice(-1))) + 2, 6);
        out.push("", `${"#".repeat(level)} ${oneLine(text)}`, "");
        out.push(...blocksToMarkdown(children, siteUrl, depth));
        continue;
      }
      case "bulleted_list_item":
        out.push(`${indent}- ${text}`);
        break;
      case "numbered_list_item":
        n += 1;
        out.push(`${indent}${n}. ${text}`);
        break;
      case "to_do":
        out.push(`${indent}- [${b.checked ? "x" : " "}] ${text}`);
        break;
      case "quote":
      case "callout":
        out.push("", `> ${text}`, "");
        break;
      case "code":
        out.push("", "```" + (b.language || ""), (b.richText || []).map((r) => r.text).join(""), "```", "");
        break;
      case "equation":
        if (b.expression) out.push("", `$$${b.expression}$$`, "");
        break;
      case "table": {
        const rows = (b.rows || []).map((row) => `| ${row.cells.map((c) => oneLine(inline(c, siteUrl))).join(" | ")} |`);
        if (rows.length > 0) {
          const cols = b.rows![0].cells.length;
          out.push("", rows[0], `|${" --- |".repeat(cols)}`, ...rows.slice(1), "");
        }
        continue;
      }
      case "image":
        if (b.alt || b.caption) out.push(`${indent}（図：${oneLine(b.alt || b.caption)}）`);
        break;
      case "divider":
        out.push("", "---", "");
        break;
      default:
        if (text) out.push(depth > 0 ? `${indent}${text}` : `${text}\n`);
    }
    if (children.length > 0) out.push(...blocksToMarkdown(children, siteUrl, depth + 1));
  }
  return out;
}

export const GET: APIRoute = ({ site }) => {
  const siteUrl = site?.toString().replace(/\/$/, "") || SITE_URL;

  const doc = (title: string, path: string, description: string | null | undefined, date: string | undefined, blocks: BlockNode[]) =>
    [
      `## ${oneLine(title)}`,
      "",
      `URL: ${siteUrl}${path}`,
      ...(date ? [`更新日: ${date.slice(0, 10)}`] : []),
      ...(description ? ["", `> ${oneLine(description)}`] : []),
      "",
      ...blocksToMarkdown(blocks || [], siteUrl),
      "",
    ].join("\n");

  const posts = getAllPosts().map((p) => doc(p.title, `/lab/blog/${p.slug}`, p.description, p.updatedAt || p.publishedAt, p.blocks));
  const resources = getAllResources().map((r) =>
    doc(r.title, `/lab/whitepapers/${r.slug}`, r.metaDescription || r.description, r.updatedAt, r.blocks),
  );

  const body = `# ${SITE_NAME}（${SITE_NAME_KANA}）全文

> ${SITE_TAGLINE.replace(/\s+/g, "")}。${SITE_DESCRIPTION}。記事とダウンロード資料のページ本文をまとめたものです。ページの一覧は ${siteUrl}/llms.txt にあります。

# 記事

${posts.join("\n")}
# 無料ダウンロード資料

${resources.join("\n")}`;

  return new Response(body.replace(/\n{3,}/g, "\n\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
