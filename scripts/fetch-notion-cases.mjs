// ビルド前に実行するスクリプト。Notionの「事例DB」から事例を取得し、.notion-cache/cases.json に書き出す。
// Astro側（src/data/cases.ts）はこのJSONを読むだけ。1社＝1ページ（/cases/{スラッグ}）になる。
//
// 実行方法: npm run fetch-notion-cases （npm run build の中で自動的に呼ばれます）
// 必要な環境変数: NOTION_TOKEN（事例DBのIDは下の既定値を使う）
//
// 出す事例（ステータス）：
//   検討用サイト（DEMO_ONLY=1）＝「照合済み」と「公開」／本番＝「公開」だけ
//
// 会社の事実と、検索・一覧に使うものは項目に、編集部が書く文章はページの本文に書く（2026-12-29 運営者決定）。
// 向いている会社・取り組む前の課題・やったことは、1行に1文。成果は1行に1つ、「項目｜数字｜いつの数字か｜補足」（補足は省略できる）。
// ページの本文は「編集部の見解」の記事。見出し2＝記事のタイトル、段落＝リード文、見出し3＝章（01、02の番号は自動。手で付けた番号は外す）、その下＝章の本文。
// 番号付きリスト＝施策の枠（1行目が見出し、2行目から説明）。コールアウト＝記事と同じ見た目（2行以上なら1行目が見出し）。見出しに「落とし穴」を含む章のコールアウトは、注意の枠になる。
// ほかの種類のブロックは出さずに警告する。本文が空なら、編集部の見解は枠ごと出さない。
// 取得に失敗したときはビルドを止める。理由：事例が全部消えたサイトを出さず、前回の内容を残すため。
// 必須の項目が空の事例は、その1社だけを飛ばす。

import fs from "node:fs/promises";
import path from "node:path";
import { resolveDataSourceId, queryAllPages, fetchBlockChildrenRecursive } from "./lib/notion-client.mjs";
import {
  getTitleText,
  getRichTextPlain,
  getSelectName,
  getMultiSelectNames,
  getDateISO,
  isScheduledForFuture,
  resolveSlug,
} from "./lib/transform.mjs";

const DEFAULT_CASES_DATABASE_ID = "44316da1dade81e6a01edbfaa509f6e0";
const DEMO_ONLY = process.env.DEMO_ONLY === "1";
const VISIBLE = DEMO_ONLY ? ["照合済み", "公開"] : ["公開"];

const CACHE_DIR = path.resolve(process.cwd(), ".notion-cache");
const CACHE_FILE = path.join(CACHE_DIR, "cases.json");

/** 1行に1つ、「｜」区切り。空の行は飛ばす。半角の | も同じに扱う */
function rows(page, name) {
  return getRichTextPlain(page, name)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(/[｜|]/).map((v) => v.trim()));
}
/** 1行に1文。前の書き方（ラベル｜見出し｜説明）が残っていたら、見出しだけを使う */
const lines = (page, name) => rows(page, name).map((v) => v[1] || v[0]);
/** 数字を、前の言葉・数字・単位に分ける（例：約100社 → 約 / 100 / 社）。数字がなければ、そのまま大きく出す */
export function splitValue(v) {
  const m = v.match(/^(\D*)([\d,.]+[万億千]?[割%％倍]?)(.*)$/);
  return m ? { pre: m[1].trim(), value: m[2], unit: m[3].trim() } : { pre: "", value: v, unit: "" };
}

/** 「AからB」「A→B」の形なら、前と後の数字に分ける（例：約100件から約200件）。両方に数字がなければ null */
export function splitChange(v) {
  const m = v.match(/^(.*\d.*?)\s*(?:から|→|⇒)\s*(.*\d.*)$/);
  return m ? [splitValue(m[1]), splitValue(m[2])] : null;
}

const escapeHtml = (v) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const toHtml = (richText = []) =>
  richText
    .map((t) => t.plain_text.split("\n").map((v) => (t.annotations?.bold && v ? `<strong>${escapeHtml(v)}</strong>` : escapeHtml(v))).join("<br>"))
    .join("");

/** コールアウト。1行目を見出し、残りを本文にする（1行だけなら本文）。中の段落・箇条書きも出す。空なら null */
function toCallout(block, name) {
  const lines = toHtml(block.callout.rich_text).split("<br>");
  for (const child of block._children ?? []) {
    const richText = child[child.type]?.rich_text;
    if (!richText) {
      console.warn(`::warning::事例「${name}」のコールアウトに、出せないブロックがあります：${child.type}`);
      continue;
    }
    lines.push((child.type.endsWith("list_item") ? "・" : "") + toHtml(richText));
  }
  const filled = lines.filter((v) => v.replace(/<[^>]+>|・/g, "").trim());
  if (filled.length === 0) return null;
  return filled.length === 1 ? { head: "", body: filled } : { head: filled[0], body: filled.slice(1) };
}

/** 番号付きリストの1項目。1行目が見出し、残りの行と中の段落が説明 */
function toStep(block) {
  const [title, ...body] = toHtml(block.numbered_list_item.rich_text).split("<br>");
  for (const child of block._children ?? []) body.push(toHtml(child[child.type]?.rich_text));
  return { title: title.replace(/<[^>]+>/g, "").trim(), body: body.filter((v) => v.replace(/<[^>]+>/g, "").trim()) };
}

/** ページの本文（ブロック）を記事の形にする。書かれていなければ null */
export function toArticle(blocks, name = "") {
  const article = { heading: "", lead: [], sections: [] };
  for (const block of blocks) {
    const richText = block[block.type]?.rich_text;
    const plain = (richText ?? []).map((t) => t.plain_text).join("").trim();
    if (block.type === "heading_2" && plain) article.heading ||= plain;
    else if (block.type === "heading_3" && plain) article.sections.push({ heading: plain.replace(/^\d+\s*[.．、]\s*/, "").replace(/。$/, ""), paragraphs: [] });
    else if (block.type === "paragraph") {
      if (plain) (article.sections.at(-1)?.paragraphs ?? article.lead).push(toHtml(richText));
    } else if (block.type === "numbered_list_item") {
      const target = article.sections.at(-1)?.paragraphs ?? article.lead;
      const last = target.at(-1);
      if (plain) last?.steps ? last.steps.push(toStep(block)) : target.push({ steps: [toStep(block)] });
    } else if (block.type === "callout") {
      const callout = toCallout(block, name);
      if (callout) (article.sections.at(-1)?.paragraphs ?? article.lead).push(callout);
    } else console.warn(`::warning::事例「${name}」の本文に、出せないブロックがあります：${block.type}`);
  }
  return article.sections.length > 0 || article.lead.length > 0 ? article : null;
}

export function toCase(page) {
  const text = (name) => getRichTextPlain(page, name).trim();
  const title = getTitleText(page, "タイトル");
  // 「未確認」など、URLでない値はリンクにしない
  const officialUrl = (page.properties?.["公式URL"]?.url || "").match(/^https?:\/\/.+/)?.[0] ?? "";
  const slug = resolveSlug(text("スラッグ"), page.id, title);
  const pref = getSelectName(page, "都道府県") || "";
  const c = {
    slug,
    title,
    name: text("社名"),
    industry: getSelectName(page, "業種") || "",
    size: getSelectName(page, "社員規模") || "",
    pref,
    deal: getSelectName(page, "取引先") || "",
    issues: getMultiSelectNames(page, "課題"),
    measures: getMultiSelectNames(page, "施策"),
    summary: text("要約"),
    fits: lines(page, "向いている会社"),
    results: rows(page, "成果").map(([label = "", value = "", when = "", note = ""]) => ({ label, ...splitValue(value), change: splitChange(value), when, note })),
    before: lines(page, "取り組む前の課題"),
    did: lines(page, "やったこと"),
    profile: [
      { label: "事業内容", value: text("事業内容") || "未確認" },
      { label: "所在地", value: pref || "未確認" },
      { label: "創業", value: text("創業年") || "未確認" },
      { label: "社員数", value: text("社員数") || "未確認" },
      { label: "年商", value: text("年商") || "未確認" },
      ...(officialUrl
        ? [{ label: "公式サイト", value: officialUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), href: officialUrl }]
        : []),
    ],
    sources: rows(page, "出典").map((parts) => {
      const href = parts.find((v) => /^https?:\/\//.test(v)) || "";
      const [label = "", note = ""] = parts.filter((v) => v !== href);
      // いつの記事か。説明の中の年月（なければ「公開日不明」）を取り出し、媒体名の横に出す
      const date = note.match(/\d{4}年(?:\d{1,2}月)?(?:\d{1,2}日)?(?:頃|確認)?|公開日不明/g)?.at(-1) ?? "";
      return { label: label || href, note, date, href };
    }),
    // 関連する記事・資料に出す記事（記事DBのページID。選んだ順）。空なら自動で選ぶ
    ctaPostIds: (page.properties?.["CTA記事"]?.relation ?? []).map((r) => r.id),
    description: text("ディスクリプション"),
    publishedAt: getDateISO(page, "公開日") || "",
    checkedAt: (getDateISO(page, "最終確認日") || "").slice(0, 10).replaceAll("-", "."),
  };
  // 1項目4行まで
  for (const [name, key] of [["向いている会社", "fits"], ["成果", "results"], ["取り組む前の課題", "before"], ["やったこと", "did"]]) {
    if (c[key].length > 4) console.warn(`::warning::事例「${c.name}」の「${name}」は${c[key].length}行あります。先の4行だけを出します`);
    c[key] = c[key].slice(0, 4);
  }
  const missing = [
    ["タイトル", c.title],
    ["社名", c.name],
    ["スラッグ", slug !== page.id],
    ["成果", c.results.length],
    ["出典", c.sources.length],
  ].filter(([, v]) => !v).map(([k]) => k);
  return { c, missing };
}

async function main() {
  const token = process.env.NOTION_TOKEN;
  if (!token) throw new Error("NOTION_TOKEN が設定されていません（.env / GitHub Secrets を確認してください）。");

  const dataSourceId = await resolveDataSourceId(token, process.env.NOTION_CASES_DATABASE_ID || DEFAULT_CASES_DATABASE_ID);
  const pages = await queryAllPages(token, dataSourceId);

  const cases = [];
  for (const page of pages) {
    if (!VISIBLE.includes(getSelectName(page, "ステータス"))) continue;
    if (!DEMO_ONLY && isScheduledForFuture(page, "公開日")) continue;
    const { c, missing } = toCase(page);
    if (missing.length > 0) {
      console.warn(`::warning::事例「${c.name || c.title || page.id}」を飛ばしました。空か不正な項目：${missing.join("、")}`);
      continue;
    }
    if (cases.some((x) => x.slug === c.slug)) {
      console.warn(`::warning::事例「${c.name}」を飛ばしました。スラッグ「${c.slug}」がほかの事例と重なっています`);
      continue;
    }
    c.article = toArticle(await fetchBlockChildrenRecursive(token, page.id), c.name);
    cases.push(c);
  }
  // 公開日の新しい順。公開日が空のものは後ろ
  cases.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(CACHE_FILE, JSON.stringify({ generatedAt: new Date().toISOString(), cases }, null, 2));
  console.log(`[fetch-notion-cases] 完了: ${pages.length}件中 ${cases.length}件を .notion-cache/cases.json に書き出しました。`);
}

if (process.argv[1]?.endsWith("fetch-notion-cases.mjs")) main().catch((err) => {
  console.error("\n[fetch-notion-cases] 事例DBの取得に失敗しました:");
  console.error(err?.message || err);
  if (err?.status === 404) console.error("事例DBが、サイト用のNotion連携（インテグレーション）に共有されているか確認してください。");
  process.exit(1);
});
