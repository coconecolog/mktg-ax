// ビルド前に実行するスクリプト。Notionの「事例DB」から事例を取得し、.notion-cache/cases.json に書き出す。
// Astro側（src/data/cases.ts）はこのJSONを読むだけ。1社＝1ページ（/cases/{スラッグ}）になる。
//
// 実行方法: npm run fetch-notion-cases （npm run build の中で自動的に呼ばれます）
// 必要な環境変数: NOTION_TOKEN（事例DBのIDは下の既定値を使う）
//
// 出す事例（記事DBと同じ決まり。2026-12-30 運営者決定）：
//   本番＝ステータスが「公開」のもの。「公開後の編集中」は、前回公開した内容のまま出す（cases-status-snapshot.json）。「未公開」は出さない
//   検討用サイト（DEMO_ONLY=1）＝「デモ用」に✅があるもの。ステータスに関係なく最新の内容を出す
//
// 会社の事実と、検索・一覧に使うものは項目に、編集部が書く文章はページの本文に書く（2026-12-29 運営者決定）。
// 向いている会社・取り組む前の課題・やったことは、1行に1文。成果は1行に1つ、「項目｜数字｜いつの数字か｜補足」（補足は省略できる）。
// ページの本文は「編集部の見解」の記事。最初の見出し2＝記事のタイトル、その下＝リード文、見出し3＝章（01、02の番号は自動。手で付けた番号は外す）、2つめからの見出し2＝番号なしの章。
// 本文のブロックは、記事で出せるものをすべて出す（変換は lib/transform.mjs、見た目は NotionBlocks.astro を記事と共有。2026-12-29 運営者決定）。
// 事例だけの見た目：番号付きリスト＝施策の枠（1行目が見出し、2行目から説明）。見出しに「落とし穴」を含む章のコールアウト＝注意の枠。
// 本文が空なら、編集部の見解は枠ごと出さない。
// 取得に失敗したときはビルドを止める。理由：事例が全部消えたサイトを出さず、前回の内容を残すため。
// 必須の項目が空の事例は、その1社だけを飛ばす。

import fs from "node:fs/promises";
import path from "node:path";
import { resolveDataSourceId, queryAllPages, fetchBlockChildrenRecursive } from "./lib/notion-client.mjs";
import {
  getTitleText,
  getRichTextPlain,
  getSelectName,
  getStatusOrSelectName,
  getMultiSelectNames,
  getDateISO,
  isScheduledForFuture,
  POST_STATUS,
  resolveSlug,
  makeAnchorFactory,
  transformBlocks,
  buildNotionLinkMap,
} from "./lib/transform.mjs";

const DEFAULT_CASES_DATABASE_ID = "44316da1dade81e6a01edbfaa509f6e0";
const DEMO_ONLY = process.env.DEMO_ONLY === "1";

const CACHE_DIR = path.resolve(process.cwd(), ".notion-cache");
const CACHE_FILE = path.join(CACHE_DIR, "cases.json");
// 「公開後の編集中」の事例を前回公開した内容のまま出すための控え。GitHub Actionsのキャッシュでビルドをまたいで持ち越す（deploy.yml）
const SNAPSHOT_FILE = path.join(CACHE_DIR, "cases-status-snapshot.json");

/** 前回公開した内容（NotionのページID → 事例）。控えがなければ空 */
async function readSnapshot() {
  try {
    const { cases } = JSON.parse(await fs.readFile(SNAPSHOT_FILE, "utf-8"));
    return new Map((cases ?? []).map((c) => [c.id, c]));
  } catch {
    return new Map();
  }
}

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
  const m = v.match(/^(\D*)(\d[\d,.]*(?:\s*[〜～]\s*\d[\d,.]*|分の\d+)?[万億千]?[割%％倍]?)(.*)$/);
  return m ? { pre: m[1].trim(), value: m[2], unit: m[3].trim() } : { pre: "", value: v, unit: "" };
}

/** 「A→B」「AからB」の形なら、前と後に分ける（例：ほぼなし→1,000件超、約100件から約200件）。「→」は数字がなくても分ける。「から」は「導入から3か月」と区別するため、前が数字か「ほぼなし」「ゼロ」などのときだけ分ける */
export function splitChange(v) {
  const m = v.match(/^(.+?)\s*[→⇒]\s*(.+)$/) ?? v.match(/^(.*\d.*?|(?:ほぼ|ほとんど)?(?:なし|ゼロ))\s*から\s*(.*\d.*)$/);
  return m ? [splitValue(m[1]), splitValue(m[2])] : null;
}

const plainOf = (node) => (node.richText ?? []).map((t) => t.text).join("").trim();

/** ページの本文を記事の形にする。ブロックの変換は記事（transformBlocks）と同じ。書かれていなければ null */
export async function toArticle(rawBlocks, name = "", idHint = "case", linkMap) {
  const article = { heading: "", lead: [], sections: [] };
  const makeAnchor = makeAnchorFactory();
  const add = (nodes) => {
    for (const node of nodes) {
      const plain = plainOf(node);
      const level = Number(node.type.match(/^heading_([123])$/)?.[1] ?? 0);
      if (level > 0) {
        // 最初の見出し2＝記事のタイトル。2つめからの見出し2（と見出し1）は番号なし、見出し3と「1.」などの番号を書いた見出しは番号つきの章
        if (plain && level < 3 && !article.heading) article.heading = plain;
        else if (plain) article.sections.push({ level: level < 3 && !/^\d+\s*[.．、]/.test(plain) ? 2 : 3, heading: plain.replace(/^\d+\s*[.．、]\s*/, "").replace(/。$/, ""), blocks: [] });
        add(node.children ?? []);
        continue;
      }
      const target = article.sections.at(-1)?.blocks ?? article.lead;
      // 空の行・空のコールアウトは出さない
      if (["paragraph", "callout"].includes(node.type) && !plain && !node.children?.length) continue;
      if (node.type === "paragraph") {
        if (plain) target.push({ ...node, children: [] });
        add(node.children ?? []);
      } else target.push(node);
    }
  };
  for (const block of rawBlocks) {
    const nodes = await transformBlocks([block], makeAnchor, idHint, linkMap);
    if (nodes.length === 0 && block.type !== "table_of_contents") console.warn(`::warning::事例「${name}」の本文に、記事でも出せないブロックがあります：${block.type}`);
    add(nodes);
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
      // いつの記事か。説明の中の年月（なければ「公開日不明」）を取り出し、媒体名の横に出す。更新日もあるときは「公開」の年月を使う。日は出さない
      const date = (note.match(/\d{4}年\d{1,2}月(?:\d{1,2}日)?(?=公開)/)?.[0] ?? note.match(/\d{4}年(?:\d{1,2}月)?(?:\d{1,2}日)?(?:頃|確認)?|公開日不明/g)?.at(-1) ?? "").replace(/\d{1,2}日/, "");
      return { label: label || href, note, date, href };
    }),
    // 情報元の掲載日。DBは「〇年〇月1日」で入れ、サイトには年月だけを出す（2026-12-30 運営者決定）
    sourceMonth: (getDateISO(page, "情報元の掲載日") || "").replace(/^(\d{4})-0?(\d{1,2}).*$/, "$1年$2月"),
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

  const previous = DEMO_ONLY ? new Map() : await readSnapshot();
  const cases = [];
  const kept = new Set(); // 前回公開した内容のまま出す事例。本文を取り直さない
  for (const page of pages) {
    const status = getStatusOrSelectName(page, "ステータス");
    if (DEMO_ONLY) {
      if (page.properties?.["デモ用"]?.checkbox !== true) continue;
    } else {
      if (status !== POST_STATUS.published && status !== POST_STATUS.editing) continue;
      if (isScheduledForFuture(page, "公開日")) continue;
    }
    if (!DEMO_ONLY && status === POST_STATUS.editing) {
      const prev = previous.get(page.id);
      if (!prev) console.warn(`::warning::「公開後の編集中」の事例に、前回公開した内容がないため飛ばしました。一度「公開」にしてから編集中にしてください：${page.url}`);
      else if (cases.some((x) => x.slug === prev.slug)) console.warn(`::warning::事例「${prev.name}」を飛ばしました。スラッグ「${prev.slug}」がほかの事例と重なっています`);
      else {
        kept.add(prev);
        cases.push(prev);
      }
      continue;
    }
    const { c, missing } = toCase(page);
    if (missing.length > 0) {
      console.warn(`::warning::事例「${c.name || c.title || page.id}」を飛ばしました。空か不正な項目：${missing.join("、")}`);
      continue;
    }
    if (cases.some((x) => x.slug === c.slug)) {
      console.warn(`::warning::事例「${c.name}」を飛ばしました。スラッグ「${c.slug}」がほかの事例と重なっています`);
      continue;
    }
    cases.push({ id: page.id, ...c });
  }
  // 本文の「@」で選んだページを、サイト内のURLにする（記事・資料に、事例も足す）
  const linkMap = await buildNotionLinkMap(token);
  for (const c of cases) linkMap.set(c.id, `/cases/${c.slug}`);
  for (const c of cases) if (!kept.has(c)) c.article = await toArticle(await fetchBlockChildrenRecursive(token, c.id), c.name, c.id, linkMap);
  // 公開日の新しい順。公開日が空のものは後ろ
  cases.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  await fs.mkdir(CACHE_DIR, { recursive: true });
  const output = JSON.stringify({ generatedAt: new Date().toISOString(), cases }, null, 2);
  await fs.writeFile(CACHE_FILE, output);
  if (!DEMO_ONLY) await fs.writeFile(SNAPSHOT_FILE, output);
  console.log(`[fetch-notion-cases] 完了: ${pages.length}件中 ${cases.length}件を .notion-cache/cases.json に書き出しました。`);
}

if (process.argv[1]?.endsWith("fetch-notion-cases.mjs")) main().catch((err) => {
  console.error("\n[fetch-notion-cases] 事例DBの取得に失敗しました:");
  console.error(err?.message || err);
  if (err?.status === 404) console.error("事例DBが、サイト用のNotion連携（インテグレーション）に共有されているか確認してください。");
  process.exit(1);
});
