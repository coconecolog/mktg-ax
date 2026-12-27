// ビルド前に実行するスクリプト。Notionの「事例DB」から事例を取得し、.notion-cache/cases.json に書き出す。
// Astro側（src/data/cases.ts）はこのJSONを読むだけ。1社＝1ページ（/cases/{スラッグ}）になる。
//
// 実行方法: npm run fetch-notion-cases （npm run build の中で自動的に呼ばれます）
// 必要な環境変数: NOTION_TOKEN（事例DBのIDは下の既定値を使う）
//
// 出す事例（ステータス）：
//   検討用サイト（DEMO_ONLY=1）＝「照合済み」と「公開」／本番＝「公開」だけ
//
// 本文の項目は、1行に1つを「｜」で区切って書く（例：ラベル｜見出し｜説明）。
// 取得に失敗したときはビルドを止める。理由：事例が全部消えたサイトを出さず、前回の内容を残すため。
// 必須の項目が空の事例は、その1社だけを飛ばす。

import fs from "node:fs/promises";
import path from "node:path";
import { resolveDataSourceId, queryAllPages } from "./lib/notion-client.mjs";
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
const cards = (page, name) => rows(page, name).map(([label = "", title = "", ...body]) => ({ label, title, body: body.join("｜") }));

function toCase(page) {
  const text = (name) => getRichTextPlain(page, name).trim();
  const title = getTitleText(page, "タイトル");
  const need = Object.fromEntries(rows(page, "必要だった人数・費用・期間").map(([k, ...v]) => [k, v.join("｜")]));
  const officialUrl = page.properties?.["公式URL"]?.url || "";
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
    results: rows(page, "成果").map(([label = "", value = "", when = ""]) => ({ label, value, when })),
    tips: cards(page, "マネできるポイント"),
    needs: { people: need["人数"] || "記載なし", cost: need["費用"] || "記載なし", period: need["期間"] || "記載なし" },
    before: cards(page, "取り組む前の課題"),
    did: cards(page, "やったこと"),
    after: cards(page, "得られた変化"),
    flow: rows(page, "実現したしくみ").map(([t = "", note = ""]) => ({ title: t, note })),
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
      return { label: label || href, note, href };
    }),
    description: text("ディスクリプション"),
    publishedAt: getDateISO(page, "公開日") || "",
    checkedAt: (getDateISO(page, "最終確認日") || "").slice(0, 10).replaceAll("-", "."),
  };
  const missing = [
    ["タイトル", c.title],
    ["社名", c.name],
    ["スラッグ", slug !== page.id],
    ["成果", c.results.length],
    ["マネできるポイント", c.tips.length],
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
    cases.push(c);
  }
  // 公開日の新しい順。公開日が空のものは後ろ
  cases.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(CACHE_FILE, JSON.stringify({ generatedAt: new Date().toISOString(), cases }, null, 2));
  console.log(`[fetch-notion-cases] 完了: ${pages.length}件中 ${cases.length}件を .notion-cache/cases.json に書き出しました。`);
}

main().catch((err) => {
  console.error("\n[fetch-notion-cases] 事例DBの取得に失敗しました:");
  console.error(err?.message || err);
  if (err?.status === 404) console.error("事例DBが、サイト用のNotion連携（インテグレーション）に共有されているか確認してください。");
  process.exit(1);
});
