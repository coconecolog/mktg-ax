import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolveDataSourceId, queryAllPages } from "./notion-client.mjs";
import zlib from "node:zlib";

const execFileAsync = promisify(execFile);

// ============================================================
// Notionのプロパティ名（このサイトの仕様書どおりの名称）
// ここを変えるとNotion側のプロパティ名を変更したときに対応できます。
// ============================================================
export const PROP = {
  title: "タイトル",
  tags: "タグ",
  // カテゴリは「マスターカテゴリ」DBとのリレーションプロパティ（複数選択可）。
  // 値の解決には getRelationNames（notion-client.mjs）を使う。
  category: "カテゴリ",
  // 2026-10-12追加: マスターサブカテゴリDBとのリレーション（複数選択可）。
  // 記事のカテゴリは、このサブカテゴリの親カテゴリから自動で決まる（上の「カテゴリ」は移行期間用で、削除してよい）。
  subcategory: "サブカテゴリ",
  publishedAt: "公開日",
  updatedAt: "更新日",
  // 通常は未入力のままでOK。ここに画像をアップロードした記事だけ、その画像がサムネイルとして
  // 優先的に使われる（未入力の記事は generateFallbackThumbnail() が自動生成した画像になる）。
  thumbnail: "サムネイル画像",
  // 旧「公開」チェックボックス（boolean）を、同じプロパティ名のまま3値のセレクトに変更したもの。
  // 選択肢は POST_STATUS を参照。値はNotion側で完全一致させること。
  status: "公開",
  slug: "Slug",
  description: "ディスクリプション",
  // サムネイル画像が未設定の記事で、自動生成サムネイルに乗せる文言。「テキスト」プロパティ。
  // 未入力の場合はタイトルをそのまま使う。
  thumbnailTitle: "サムネ用タイトル",
  // 自動生成サムネイルの補足文言（1行）。「テキスト」プロパティ。未入力なら表示しない。
  thumbnailSubtitle: "サムネ用サブタイトル",
  // 「執筆者リスト」DBとのリレーションプロパティ（単一選択想定）。値の解決には
  // getFirstRelationName（notion-client.mjs）を使う。複数選択されていても先頭1件だけを使う。
  author: "執筆者",
  // 2026-12-17追加: 分類は「課題」（マルチセレクト、6つ）と「施策」（記事DBはマルチセレクト、資料DBは業務クラスターからのロールアップ。14個）。
  // 旧カテゴリ・タグはサイト改修の移行期間だけ残す。
  issues: "課題",
  measures: "施策",
};

// 記事DBの「ステータス」セレクトプロパティの選択肢名。Notion側もこの文字列と完全一致させる。
// 運用イメージ: 未公開 → 公開（新規公開／編集完了のタイミング） → 公開後の編集中（編集中はサイトを更新しない） → 公開 → …
export const POST_STATUS = {
  unpublished: "未公開",
  published: "公開",
  editing: "公開後の編集中",
};

// 「マスターカテゴリ」DB（記事DB・資料DBの「カテゴリ」リレーション先）自体のプロパティ名。
// カテゴリ名（タイトル）・説明文・代表記事のスラッグを、カテゴリ一覧・カテゴリページ表示のために取得する。
export const CATEGORY_PROP = {
  name: "カテゴリ",
  description: "説明文",
  // 2026-09-08にNotion側のプロパティ名を「代表記事（Slug）」から「代表記事」に変更したため追従。
  representativeSlug: "代表記事",
  // 自動生成サムネイルの背景画像。「テキスト」プロパティとして追加し、GitHubリポジトリの
  // public/images/category-backgrounds/ にアップロードした画像のファイル名を入力する運用にする
  // （資料ファイル・資料サムネイルと同じ方式。差し替えたい時は同じファイル名で再アップロードするだけでよい）。
  backgroundImage: "背景画像ファイル名",
  // 上の画像が未設定・見つからない場合のフォールバック用の背景色。「セレクト」プロパティとして追加し、
  // Notion標準の色から選ぶ（選択肢名は何でもよい。実際に使うのは getSelectColor() で取れる色そのもの）。
  // どちらも未設定のカテゴリ・該当カテゴリが無い記事はグレー系の既定色になる。
  themeColor: "テーマカラー",
  // カテゴリ一覧・サイドバー等での表示順（数値、小さい順）。マスターカテゴリDBのこの数値を
  // 変更するだけで、サイト側の並び順がそのまま追従する（2026-09-08追加。経緯はrunbook参照）。
  order: "並び順",
  // 2026-09-25追加: カテゴリページのURL用英字Slug（テキスト。半角英小文字・数字・ハイフンのみ）。
  // 未設定・不正・重複の場合は従来どおりカテゴリ名そのものがURLになる（タグの「Slug」と同じ考え方）。
  slug: "Slug",
};

// 2026-10-12追加: 「マスターサブカテゴリ」DB（記事DB・資料DBの「サブカテゴリ」リレーション先）自体のプロパティ名。
// カテゴリページ・ライブラリページで、カテゴリの中をテーマ（サブカテゴリ）ごとに分けて表示するために使う。
// サブカテゴリ専用のページ（URL）は作らず、カテゴリページ内のアンカー（#Slug）で各テーマへ移動する。
export const SUBCATEGORY_PROP = {
  // タイトル列。サブカテゴリ名（例: 方向性を決める）
  name: "サブカテゴリ",
  // 親カテゴリ。マスターカテゴリDBへのリレーション（1件だけ選ぶ）
  category: "カテゴリ",
  // カテゴリページ内のアンカー用英字Slug（テキスト。半角英小文字・数字・ハイフンのみ）。未設定なら #sub-01 のような番号になる
  slug: "Slug",
  // カテゴリ内での表示順（数値、小さい順）
  order: "並び順",
  // カードに出す短い説明（テキスト。例: 投資の根拠・配分・費用の目安）
  summary: "要約",
  // 各テーマの見出し下に出す「ここでできること」（テキスト）
  description: "説明文",
  // 「まずはこの記事から」に出す記事。記事DBへのリレーション（1件）。未設定なら最新の記事
  representativePost: "代表記事",
  // 右側「資料で実践する」に大きく出す資料。資料DBへのリレーション（1件）。未設定なら最新の資料
  representativeResource: "代表資料",
  // 記事一覧の下に出す関連ツールのリンク。ツールDBへのリレーション（複数可）
  tools: "ツール",
  // サムネイル画像が未設定の記事の、自動生成サムネイルの背景画像（マスターカテゴリDBの同名プロパティと同じ使い方）。
  // public/images/category-backgrounds/ にアップロードした画像のファイル名（テキスト）。
  // 未設定なら背景色を自動で決める（「並び順」が奇数のサブカテゴリは黒、偶数は白。DBへの入力は不要）。
  backgroundImage: "背景画像ファイル名",
};

// 「マスタータグ」DB（記事DB・資料DBの「タグ」リレーション先）自体のプロパティ名。
// マスターカテゴリDBと同じ構成（タグ名・説明文・代表記事のスラッグ）で、タグページ表示のために取得する。
export const TAG_PROP = {
  name: "タグ",
  description: "説明文",
  // 2026-09-08にNotion側のプロパティ名を「代表記事（Slug）」から「代表記事」に変更したため追従。
  representativeSlug: "代表記事",
  // 2026-09-21追加: タグページのURL用英字Slug（テキスト。半角英小文字・数字・ハイフンのみ）と、
  // タグページ専用のtitleタグ（テキスト。「| MeerKitLab」はサイト側で自動付与するので書かない）。
  slug: "Slug",
  seoTitle: "SEOタイトル",
  // 2026-10-15追加: タグページのmeta description（テキスト。120字前後）。
  // 「説明文」はH1直下に出す200〜500字の定義文になったため、検索結果用の説明文は別欄にした。未入力なら説明文の先頭120字を使う。
  metaDescription: "ディスクリプション",
  // 2026-11-06追加: タグページの最初の画面に出すテンプレート（資料DBとのリレーション。1件）。空欄ならテンプレートの枠を出さない。
  representativeResource: "代表資料",
  // 2026-11-07追加: マスターサブカテゴリDBとのリレーション（複数可）。記事ページ・タグページのフッター手前の
  // 「関連するタグ」は、このサブカテゴリが記事（タグページはそのタグ）と重なるタグだけを出す。空欄のタグはどこにも出ない。
  subcategory: "サブカテゴリ",
};

// 「執筆者リスト」DB（記事DB・資料DBの「執筆者」リレーション先）自体のプロパティ名。
export const AUTHOR_PROP = {
  name: "名前",
  // 2026-12-04 執筆者ページのURL（/authors/{スラッグ}）。空なら名前をそのまま使う。名前を変えてもURLを変えないためのもの
  slug: "スラッグ",
  title: "肩書",
  expertise: "主な経験分野",
  bio: "執筆者紹介文",
  image: "執筆者画像",
  // 執筆者一覧・「運営について」等での表示順（数値、小さい順）。マスターカテゴリDBの「並び順」と同じ考え方
  // （Notion APIには手動並び順を取得する手段が無いため、この専用プロパティを正としてソートする）。
  order: "並び順",
  // 2026-10-29 執筆者ページ（プロフィール）用に追加
  catchcopy: "キャッチコピー", // 名前の下の一文
  tags: "専門タグ", // マルチセレクト。Notionで並べた順に表示
  career: "経歴", // 経歴の長文。段落は空行で区切る
  achievements: "主な実績", // 1行に1つ（先頭の「•」「・」は外す）
  policyHeading: "方針の見出し", // 「EDITORIAL POLICY（執筆・検証スタンス）」の形なら、英字と日本語に分けて表示
  policy1Title: "方針1の見出し",
  policy1Body: "方針1の本文",
  policy2Title: "方針2の見出し",
  policy2Body: "方針2の本文",
  message: "メッセージ",
};

// ------------------------------------------------------------
// プロパティ抽出ヘルパー
// ------------------------------------------------------------

function getProperty(page, name) {
  return page.properties?.[name];
}

export function getTitleText(page, name) {
  const prop = getProperty(page, name);
  if (!prop || prop.type !== "title") return "";
  return (prop.title || []).map((t) => t.plain_text).join("").trim();
}

export function getRichTextPlain(page, name) {
  const prop = getProperty(page, name);
  if (!prop || prop.type !== "rich_text") return "";
  return (prop.rich_text || []).map((t) => t.plain_text).join("");
}
/**
 * buildNotionLinkMap() の結果（NotionページID → サイト内URL）から、記事DBの公開記事を
 * 指しているページIDだけを「/lab/blog/xxxx」のxxxx部分（スラッグ）に変換する。該当しなければ""。
 */
function resolveBlogSlugFromLinkMap(pageId, linkMap) {
  if (!pageId) return "";
  const url = linkMap?.get(pageId);
  const prefix = "/lab/blog/";
  return url && url.startsWith(prefix) ? url.slice(prefix.length) : "";
}

/**
 * マスターカテゴリDB・マスタータグDBの「代表記事」プロパティを解決する。
 *
 * このプロパティは運用の変遷により、実際には3通りの書き方がありうる。
 *   (a) 記事の「Slug」をそのまま手入力したプレーンテキスト（旧「代表記事（Slug）」運用）
 *   (b) テキストプロパティ内でNotionの「@」から記事ページを直接選んでメンションしたもの
 *   (c) プロパティ自体を記事DBとの「リレーション」型に変更し、直接記事ページを選ぶもの
 *       （プロパティ名が2026-09-08に「代表記事（Slug）」→「代表記事」に変わったのは、
 *       スラッグを手入力する運用から、記事を直接指定する運用への移行を示唆している）
 * (b)・(c)のどちらも、単純に getRichTextPlain() 相当でプレーンテキストだけを抜き出すと
 * 「メンション・関連先の記事のタイトル」が返ってしまい、記事の「Slug」プロパティ値とは
 * 一致しないため getPostBySlug() が常にヒットせず、代表記事ブロックが表示されない不具合に
 * なっていた（2026-09-10発覚）。
 *
 * ここではプロパティの実際の型を見て、メンション先／リレーション先のページIDを
 * buildNotionLinkMap() の結果（NotionページID → サイト内URL）で引き、"/lab/blog/xxxx" 形式の
 * URLからスラッグ部分を取り出す。解決できない場合（リンク先が記事DBの公開記事でない、
 * プロパティが空、など）は、可能な範囲で従来通りプレーンテキストとして扱う（後方互換）。
 */
export function resolveRepresentativeSlug(page, name, linkMap) {
  const prop = getProperty(page, name);
  if (!prop) return "";

  // (c) リレーション型（記事DBと直接リレーションを組んで選ぶ運用）。単一選択想定で先頭の1件を使う。
  if (prop.type === "relation") {
    const relatedId = (prop.relation || [])[0]?.id;
    return resolveBlogSlugFromLinkMap(relatedId, linkMap);
  }

  // (a)(b) テキスト型。
  if (prop.type === "rich_text") {
    const richText = prop.rich_text || [];
    const mention = richText.find(
      (t) => t.type === "mention" && t.mention?.type === "page" && t.mention.page?.id,
    );
    if (mention) {
      const resolved = resolveBlogSlugFromLinkMap(mention.mention.page.id, linkMap);
      if (resolved) return resolved;
    }
    return richText.map((t) => t.plain_text).join("");
  }

  return "";
}
export function getCheckbox(page, name) {
  const prop = getProperty(page, name);
  if (!prop || prop.type !== "checkbox") return false;
  return !!prop.checkbox;
}

/** 数値プロパティを取得する。未入力・プロパティ自体が無い場合は null を返す。 */
/**
 * relation型プロパティの関連ページIDを、名前に解決せずにそのまま配列で返す（APIを呼ばない）。
 * サブカテゴリのように「名前ではなくIDで突き合わせたい」リレーションに使う。プロパティが無い・型が違う場合は空配列。
 */
export function getRelationIds(page, name) {
  const prop = getProperty(page, name);
  if (!prop || prop.type !== "relation") return [];
  return (prop.relation || []).map((r) => r.id).filter(Boolean);
}

export function getNumber(page, name) {
  const prop = getProperty(page, name);
  if (!prop || prop.type !== "number") return null;
  return typeof prop.number === "number" ? prop.number : null;
}

/**
 * ロールアップ（セレクト・マルチセレクトを集めたもの）の名前を重複なしで返す。
 * 「施策」（業務クラスター→マスタークラスターの「施策」）用。2026-12-17追加。
 */
export function getRollupSelectNames(page, name) {
  const prop = getProperty(page, name);
  if (!prop || prop.type !== "rollup" || prop.rollup?.type !== "array") return [];
  const names = [];
  for (const item of prop.rollup.array || []) {
    if (item.type === "select" && item.select?.name) names.push(item.select.name);
    if (item.type === "multi_select") names.push(...(item.multi_select || []).map((o) => o.name));
  }
  return [...new Set(names)];
}

export function getMultiSelectNames(page, name) {
  const prop = getProperty(page, name);
  if (!prop || prop.type !== "multi_select") return [];
  return (prop.multi_select || []).map((o) => o.name);
}

/** 施策。記事DBは手で選ぶマルチセレクト（課題と同じ）、資料DBは業務クラスターからのロールアップ。どちらの型でも読む。 */
export function getMeasureNames(page, prop) {
  return [...new Set([...getMultiSelectNames(page, prop.measures), ...getRollupSelectNames(page, prop.measures)])];
}

/**
 * 日付系プロパティを柔軟に取得する。
 * date / created_time / last_edited_time / formula(date) のいずれでも拾える。
 * 見つからない場合は null を返す（呼び出し側でページ自体の created_time 等にフォールバックする）。
 */
export function getDateISO(page, name) {
  const prop = getProperty(page, name);
  if (!prop) return null;
  if (prop.type === "date") return prop.date?.start || null;
  if (prop.type === "created_time") return prop.created_time || null;
  if (prop.type === "last_edited_time") return prop.last_edited_time || null;
  if (prop.type === "formula" && prop.formula?.type === "date") {
    return prop.formula.date?.start || null;
  }
  return null;
}

/**
 * 予約公開：公開日が今より未来なら true（2026-11-05追加）。
 * 日付だけ（例 2026-11-06）は日本時間のその日の0:00、時刻つきはその時刻から公開。
 * ビルドは30分ごとに自動で走るため、公開日時から30分以内に公開される。
 */
export function isScheduledForFuture(page, name, now = new Date()) {
  const iso = getDateISO(page, name);
  if (!iso) return false;
  const at = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00+09:00`) : new Date(iso);
  if (Number.isNaN(at.getTime())) return false;
  return at.getTime() > now.getTime();
}

/** files プロパティの先頭のURLを取得する（Notionアップロード / 外部URLどちらも対応）。 */
export function getFirstFileUrl(page, name) {
  const prop = getProperty(page, name);
  if (!prop || prop.type !== "files") return null;
  const file = (prop.files || [])[0];
  if (!file) return null;
  if (file.type === "external") return file.external.url;
  if (file.type === "file") return file.file.url;
  return null;
}

// ------------------------------------------------------------
// スラッグ
// ------------------------------------------------------------

const SAFE_SLUG_RE = /^[a-zA-Z0-9-_]+$/;

/**
 * カスタムスラッグが安全な形式（半角英数・ハイフン・アンダースコアのみ）ならそれを使い、
 * 空欄・不正な形式の場合はNotionのページID（ハイフン付き32桁）を使う。
 */
export function resolveSlug(customSlug, pageId, titleForWarning) {
  const trimmed = (customSlug || "").trim();
  if (trimmed === "") return pageId;
  if (!SAFE_SLUG_RE.test(trimmed)) {
    console.warn(
      `  [notion] 「${titleForWarning}」のスラッグ「${trimmed}」は半角英数・ハイフン・アンダースコア以外の文字を含むため、ページIDを代わりに使用します。`,
    );
    return pageId;
  }
  return trimmed;
}

// ------------------------------------------------------------
// 見出しの目次アンカーID
// ------------------------------------------------------------

export function makeAnchorFactory() {
  const used = new Map();
  return function makeAnchor(text) {
    let base = (text || "heading")
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "");
    if (base === "") base = "heading";
    const count = used.get(base) || 0;
    used.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };
}

// ------------------------------------------------------------
// リッチテキスト → シンプルな構造に変換
// ------------------------------------------------------------

/**
 * linkMap を渡すと、Notionの「@」メンションでページを選んで貼ったリンクを、
 * Notion内部のURLではなくサイト内の実URL（/lab/blog/xxx, /lab/whitepapers/xxx）に変換する
 * （buildNotionLinkMap() の返り値である Map<NotionページID, サイト内URL> を渡す）。
 * メンション先がマップに無い（未公開・対象外のページ等）場合はリンクなしの単なるテキストにする。
 */
// 2026-10-29 URL構造の変更：本文に直接書かれた旧パスのリンク（/blog/…・/resources/…・/library、
// https://meerkitlab.com/blog/… のような絶対URLも含む）を新しいパスへ置き換える。
// 旧URLは public/_redirects で301転送しているのでリンク切れにはならないが、転送を挟まない正しいURLにしておく。
const SITE_HOSTS = new Set(["meerkitlab.com", "www.meerkitlab.com", "mktg.ax", "www.mktg.ax", "mktg-ax.pages.dev"]);
const CANONICAL_HOST = "meerkitlab.com";
const LEGACY_PATH_RULES = [
  [/^\/blog\/category(?=\/|$)/, "/lab/category"],
  [/^\/blog\/tag(?=\/|$)/, "/lab/tag"],
  [/^\/blog(?=\/|$)/, "/lab/blog"],
  [/^\/resources(?=\/|$)/, "/lab/whitepapers"],
  [/^\/library(?=\/|$)/, "/lab"],
];
function rewriteLegacyPath(pathname) {
  for (const [rx, to] of LEGACY_PATH_RULES) {
    if (rx.test(pathname)) return pathname.replace(rx, to);
  }
  return pathname;
}
export function rewriteLegacySiteHref(href) {
  if (!href || typeof href !== "string") return href;
  if (href.startsWith("/") && !href.startsWith("//")) {
    const m = href.match(/^([^?#]*)(.*)$/);
    return rewriteLegacyPath(m[1]) + m[2];
  }
  try {
    const u = new URL(href);
    if (!SITE_HOSTS.has(u.hostname)) return href;
    const next = rewriteLegacyPath(u.pathname);
    // 2026-10-30 ドメイン変更：旧ドメイン（mktg.ax など）の絶対URLは新ドメインに置き換える
    // （サイト内リンクとして扱われ、Cloudflareの転送も挟まなくなる）
    const nextHost = CANONICAL_HOST;
    if (next === u.pathname && u.hostname === nextHost && u.protocol === "https:") return href;
    u.protocol = "https:";
    u.hostname = nextHost;
    u.pathname = next;
    return u.toString();
  } catch {
    return href;
  }
}

// 2026-11-01：本文にNotionページへの普通のリンク（「/p/{ID}?pvs=25」「/{ID}」「https://www.notion.so/…-{ID}」など）が
// 貼られていると、そのまま「https://meerkitlab.com/p/{ID}」のような存在しないURLになっていた。
// リンク先のNotionページIDを取り出し、@メンションと同じく linkMap でサイト内のURL（/lab/blog/…・/lab/whitepapers/…）に変換する。
// 変換できない（未公開・対象外のページ）場合はリンクなしにする。
function notionPageIdFromHref(href) {
  if (!href || typeof href !== "string") return null;
  let hex = null;
  if (href.startsWith("/") && !href.startsWith("//")) {
    const m = href.match(/^\/(?:p\/)?([0-9a-f]{32})(?:[?#].*)?$/i);
    if (m) hex = m[1];
  } else {
    try {
      const u = new URL(href);
      if (!/(^|\.)notion\.(so|com|site)$/i.test(u.hostname)) return null;
      const m = u.pathname.match(/([0-9a-f]{32})\/?$/i);
      if (m) hex = m[1];
    } catch {
      return null;
    }
  }
  if (!hex) return null;
  const h = hex.toLowerCase();
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function transformRichText(richText, linkMap) {
  if (!Array.isArray(richText)) return [];
  return richText.map((t) => {
    const a = t.annotations || {};
    const rawHref = t.href || t.text?.link?.url || null;
    const notionPageId = notionPageIdFromHref(rawHref);
    let href = notionPageId ? linkMap?.get(notionPageId) || null : rewriteLegacySiteHref(rawHref);
    if (t.type === "mention" && t.mention?.type === "page" && t.mention.page?.id) {
      href = linkMap?.get(t.mention.page.id) || null;
    }
    return {
      text: t.plain_text || "",
      href,
      bold: !!a.bold,
      italic: !!a.italic,
      strikethrough: !!a.strikethrough,
      underline: !!a.underline,
      code: !!a.code,
      color: a.color && a.color !== "default" ? a.color : null,
    };
  });
}

export function richTextToPlain(richText) {
  if (!Array.isArray(richText)) return "";
  return richText.map((t) => t.plain_text || "").join("");
}

// ------------------------------------------------------------
// 記事本文への「一番最初のタグ」自動リンク
// ------------------------------------------------------------

// /lab/tag/[tag] のURL変換ルール（src/lib/routeSlug.tsのtoRouteSlug()と同じロジック）。
// scripts側（.mjs）からTSファイルをimportできないため、ここに同じ1行だけ複製している。「/」を含むタグ名でも
// ビルドが壊れないよう、URL上だけ全角スラッシュ「／」に置き換える。
function toRouteSlugForAutoLink(name) {
  return name.replaceAll("/", "／");
}

/**
 * 記事本文中に、その記事の「一番最初のタグ」（tags[0]）と完全一致する文言が出てきたら、
 * 本文全体でちょうど1箇所だけ、自動的にそのタグページ（/lab/tag/タグ名）へのリンクに変換する。
 *
 * - 見出し（H1〜H4）自身の文言は対象外（見出しブロックの下の子ブロックは対象内）。
 * - コードブロックの中も対象外（コードの意味を壊さないため）。
 * - 既に別のリンク（メンションリンク等、richTextのrunに既にhrefが付いている部分）の中は対象外。
 * - 2箇所目以降には付けない（最初の1箇所が見つかった時点で探索を打ち切る）。
 * - テーブルのセル内は対象外（tableブロックはrichTextではなくrowsという別構造のため未対応）。
 *
 * blocks（transformBlocksの戻り値）を直接書き換える。呼び出し側は
 * `autoLinkFirstTagKeyword(blocks, post.tags[0])` のように、tags[0]が存在する記事にだけ呼ぶ想定
 * （tags[0]が無い＝タグ未設定の記事は呼ばなくてよい。呼んでも何も起きない）。
 */
export function autoLinkFirstTagKeyword(blocks, tagName) {
  const keyword = (tagName || "").trim();
  if (!keyword) return blocks;

  const tagHref = `/lab/tag/${encodeURIComponent(toRouteSlugForAutoLink(keyword))}`;
  const state = { done: false };

  const HEADING_TYPES = new Set(["heading_1", "heading_2", "heading_3", "heading_4"]);

  const walk = (nodes) => {
    if (state.done || !Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (state.done) return;

      // 見出し自身の文言・コードブロックの中身にはリンクを張らない
      // （見出しブロックの子ブロック自体は下のwalk(node.children)で対象内のまま探索される）。
      const skipOwnText = HEADING_TYPES.has(node.type) || node.type === "code";

      if (!skipOwnText && Array.isArray(node.richText)) {
        for (let i = 0; i < node.richText.length; i++) {
          const run = node.richText[i];
          if (run.href) continue; // 既にリンクが付いている部分は対象外
          const idx = run.text.indexOf(keyword);
          if (idx === -1) continue;

          const before = run.text.slice(0, idx);
          const middle = run.text.slice(idx, idx + keyword.length);
          const after = run.text.slice(idx + keyword.length);

          const replacement = [];
          if (before) replacement.push({ ...run, text: before });
          replacement.push({ ...run, text: middle, href: tagHref });
          if (after) replacement.push({ ...run, text: after });

          node.richText.splice(i, 1, ...replacement);
          state.done = true;
          break;
        }
      }

      if (state.done) return;
      if (Array.isArray(node.children)) walk(node.children);
    }
  };

  walk(blocks);
  return blocks;
}

// ------------------------------------------------------------
// 画像キャプション/altの3パターン判定
//   1) 空欄            → alt無し・キャプション非表示
//   2) "alt:" で始まる  → 残りの文をaltとしてのみ使用（画面には非表示）
//   3) それ以外（空でない） → altとしても画面表示キャプションとしても使用
// ------------------------------------------------------------

export function resolveImageCaption(captionRichText) {
  const raw = richTextToPlain(captionRichText).trim();
  if (raw === "") {
    return { alt: "", visibleCaption: null };
  }
  if (raw.toLowerCase().startsWith("alt:")) {
    const alt = raw.slice(4).trim();
    return { alt, visibleCaption: null };
  }
  return { alt: raw, visibleCaption: raw };
}

// ------------------------------------------------------------
// 画像ダウンロード（Notionの署名付きURLは数時間で失効するため、
// ビルド時にすべてローカルへ保存して public/ 配下から配信する）
// ------------------------------------------------------------

const CONTENT_TYPE_EXT = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "image/avif": "avif",
};

function guessExtFromUrl(url) {
  const clean = url.split("?")[0];
  const ext = path.extname(clean).replace(".", "").toLowerCase();
  if (["jpg", "jpeg", "png", "gif", "webp", "svg", "avif"].includes(ext)) {
    return ext === "jpeg" ? "jpg" : ext;
  }
  return null;
}

const IMAGE_OUT_DIR = path.resolve(process.cwd(), "public/images/notion");

// 同一URLの重複ダウンロードを避けるためのキャッシュ
const downloadCache = new Map();

/**
 * 画像をダウンロードして public/images/notion/ に保存し、
 * サイト内から参照できる絶対パス（例: /images/notion/xxxx.jpg）を返す。
 * 失敗した場合は null を返し、呼び出し側でフォールバック表示にする。
 *
 * ファイル名は idHint（ページID・ブロックIDなど、画像ごとに一意で安定した値）だけから決める。
 * 以前はここにURL全体のsha1ハッシュも含めていたが、Notionが発行する署名付きURLはクエリ文字列
 * （署名・有効期限）がビルドのたびに変わるため、同じ画像でもビルドごとに毎回別のファイル名に
 * なってしまっていた。「公開後の編集中」記事はNotionへの再アクセス・再ダウンロードを一切行わず
 * 前回ビルド時点のファイル名（JSONスナップショット内の古いパス文字列）をそのまま使い回す設計の
 * ため、GitHub Actionsが毎回まっさらな状態からチェックアウトする仕組みと組み合わさると、編集中の
 * 記事が参照する画像の実体ファイルがそのビルドのpublic/images/notion/に一つも存在せず、
 * デプロイのたびに画像が消える不具合になっていた（2026-09-10発覚）。ファイル名を安定させたことで、
 * .github/workflows/deploy.ymlでpublic/images/notion/自体をビルドをまたいでキャッシュ復元/保存
 * するようにした変更と合わせて、編集中の記事の画像も前回ダウンロード済みの実体ファイルがそのまま
 * 存在し続けるようになる。
 */
export async function downloadImage(url, idHint) {
  if (!url) return null;
  if (downloadCache.has(url)) return downloadCache.get(url);

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get("content-type")?.split(";")[0]?.trim();
    const ext = CONTENT_TYPE_EXT[contentType] || guessExtFromUrl(url) || "jpg";

    const filename = `${idHint}.${ext}`;
    const outPath = path.join(IMAGE_OUT_DIR, filename);

    await fs.mkdir(IMAGE_OUT_DIR, { recursive: true });
    const buffer = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(outPath, buffer);

    const publicPath = `/images/notion/${filename}`;
    downloadCache.set(url, publicPath);
    return publicPath;
  } catch (err) {
    console.warn(`  [notion] 画像のダウンロードに失敗しました (${idHint}): ${err.message}`);
    downloadCache.set(url, null);
    return null;
  }
}

/**
 * 保存済みの記事画像（/images/notion/…）から縦横のサイズ（px）を読む。
 * 読み込み中に本文がずれないよう、<img> に width・height を出すために使う。
 * PNG・JPEG・SVGだけに対応し、読めないときは null を返す（サイズなしで表示され、ビルドは止まらない）。
 */
export async function readImageSize(publicPath) {
  if (!publicPath) return null;
  try {
    const buf = await fs.readFile(path.join(IMAGE_OUT_DIR, path.basename(publicPath)));
    // PNG
    if (buf.length > 24 && buf.toString("latin1", 1, 4) === "PNG") {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    // JPEG（Exifの回転で縦横が入れかわる画像は、読み違えないようサイズなしにする）
    if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i + 9 < buf.length && buf[i] === 0xff) {
        const marker = buf[i + 1];
        if (marker === 0xe1 && buf.toString("latin1", i + 4, i + 8) === "Exif") return null;
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
        }
        i += 2 + buf.readUInt16BE(i + 2);
      }
      return null;
    }
    // SVG
    const tag = buf.toString("utf8", 0, 4096).match(/<svg\b[^>]*>/i)?.[0];
    const box = tag?.match(/\bviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
    const width = Math.round(Number(box?.[1]));
    const height = Math.round(Number(box?.[2]));
    return width > 0 && height > 0 ? { width, height } : null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------
// サムネイル画像未設定の記事用に、カテゴリの色＋記事タイトルから
// その場でSVG画像を自動生成する（画像アップロード・外部サービス・追加npm依存いずれも不要）。
// ------------------------------------------------------------

// Notionのセレクトプロパティが持つ色キーワード → 背景グラデーション（開始色・終了色）。
// 「テーマカラー」プロパティで選べる色はすべてここに用意してあるので、
// 新しいカテゴリを追加したときはNotion側で色を選ぶだけでよい（コード変更不要）。
const CATEGORY_COLOR_GRADIENTS = {
  default: ["#5c5c5c", "#1a1a1a"],
  gray: ["#5c5c5c", "#1a1a1a"],
  brown: ["#5c5c5c", "#1a1a1a"],
  orange: ["#5c5c5c", "#1a1a1a"],
  yellow: ["#5c5c5c", "#1a1a1a"],
  green: ["#5c5c5c", "#1a1a1a"],
  blue: ["#5c5c5c", "#1a1a1a"],
  purple: ["#5c5c5c", "#1a1a1a"],
  pink: ["#5c5c5c", "#1a1a1a"],
  red: ["#5c5c5c", "#1a1a1a"],
  // サブカテゴリの自動配色（2026-10-12〜）: 並び順が奇数のサブカテゴリは黒、偶数は白（fetch-notion.mjs参照）
  black: ["#1c1d21", "#0b0b12"],
  white: ["#ffffff", "#f2f2f2"],
};

function escapeXml(text) {
  return (text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// 半角英数字は0.55文字分、それ以外（全角文字）は1文字分として幅を見積もる簡易ロジック。
// きちんとしたフォント計測はできないが、日本語主体の見出しをそれっぽく折り返すには十分。
function estimateCharWidth(ch) {
  return /[ -~]/.test(ch) ? 0.55 : 1;
}

function wrapText(text, maxWidth, maxLines) {
  const chars = Array.from((text || "").trim());
  const lines = [];
  let current = "";
  let currentWidth = 0;

  for (const ch of chars) {
    const w = estimateCharWidth(ch);
    if (currentWidth + w > maxWidth && current) {
      lines.push(current);
      current = "";
      currentWidth = 0;
      if (lines.length === maxLines) break;
    }
    current += ch;
    currentWidth += w;
  }
  if (current && lines.length < maxLines) lines.push(current);

  // 収まりきらなかった場合は最終行を省略記号にする
  const consumedLength = lines.reduce((sum, l) => sum + l.length, 0);
  if (lines.length === maxLines && consumedLength < chars.length) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && estimateCharWidth("…") + [...last].reduce((s, c) => s + estimateCharWidth(c), 0) > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

const CATEGORY_BACKGROUND_DIR = path.resolve(process.cwd(), "public/images/category-backgrounds");
const categoryBackgroundCache = new Map();

const IMAGE_MIME_BY_EXT = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  // 2026-10-12追加: サブカテゴリの背景画像（Figmaから書き出したSVG）
  ".svg": "image/svg+xml",
};

/**
 * カテゴリの背景画像（GitHubリポジトリの public/images/category-backgrounds/ に
 * アップロードされたファイル）を読み込み、SVGにそのまま埋め込める data: URI にして返す。
 * SVGを<img>タグ経由で表示する場合、そのSVGの中から外部の画像ファイルを参照しても
 * ブラウザ側で読み込みがブロックされてしまうため、data: URIとして埋め込む必要がある
 * （検証済み。相対パス参照では真っ白な画像になってしまう）。
 * ファイルが見つからない場合はnullを返し、呼び出し側は色グラデーションにフォールバックする。
 * 同じファイルを何十記事からも参照するため、一度読み込んだ内容はキャッシュする。
 *
 * @param {string} filename 「背景画像ファイル名」に入力されたファイル名（例: "lead-gen.png"）
 */
export async function resolveCategoryBackgroundDataUri(filename) {
  const trimmed = (filename || "").trim();
  if (!trimmed) return null;
  if (categoryBackgroundCache.has(trimmed)) return categoryBackgroundCache.get(trimmed);

  const ext = path.extname(trimmed).toLowerCase();
  const mime = IMAGE_MIME_BY_EXT[ext];
  if (!mime) {
    console.warn(`  [notion] 背景画像ファイル名「${trimmed}」の拡張子が非対応です（png/jpg/jpeg/webp/svgのみ）。`);
    categoryBackgroundCache.set(trimmed, null);
    return null;
  }

  const absolutePath = path.resolve(CATEGORY_BACKGROUND_DIR, trimmed);
  try {
    const buffer = await fs.readFile(absolutePath);
    const dataUri = `data:${mime};base64,${buffer.toString("base64")}`;
    categoryBackgroundCache.set(trimmed, dataUri);
    return dataUri;
  } catch {
    console.warn(
      `  [notion] 背景画像が見つかりません: public/images/category-backgrounds/${trimmed}（GitHubへのアップロード忘れ、またはファイル名のタイプミスがないか確認してください）`,
    );
    categoryBackgroundCache.set(trimmed, null);
    return null;
  }
}

const GENERATED_THUMBNAIL_OUT_DIR = path.resolve(process.cwd(), "public/images/generated");

/**
 * サムネイル画像が未設定の記事用に、カテゴリの背景（画像 or テーマカラー）を使ってSVG画像を生成する。
 * downloadImage() 同様、失敗してもビルドを止めずに null を返す（呼び出し側は既定画像にフォールバックする）。
 *
 * @param {string} idHint ファイル名の一意性を保つための接頭辞（通常はNotionページID）
 * @param {object} background { dataUri: resolveCategoryBackgroundDataUri()の戻り値, colorKey: CATEGORY_COLOR_GRADIENTSのキー }
 *   dataUriがあればそれを背景画像として使い、無ければcolorKeyのグラデーションを使う。
 * @param {string} title 大きく表示するテキスト（サムネ用タイトル。未入力なら記事タイトルを渡す）
 * @param {string} subtitle 補足として小さく表示するテキスト（空文字なら非表示）
 */
// PNG(8bit・RGB/RGBA・非インターレース)のデータURIから平均の明るさを計算し、
// 読みやすい文字色（白 or ブランドインク色）を選ぶ。想定外の形式やデコード失敗時は
// 安全側として従来通り白を返す。
function pickReadableTextColor(dataUri) {
  try {
    // SVGの背景（2026-10-12〜）: 先頭の全面の四角（width="1200" height="675"）の色で判定する。
    // 白（#fff系）なら黒文字、それ以外（#1C1C20など）なら白文字。
    if (dataUri.startsWith("data:image/svg+xml")) {
      const svg = Buffer.from(dataUri.split(",")[1], "base64").toString("utf-8");
      const bg = svg.match(/<rect[^>]*width="1200"[^>]*height="675"[^>]*fill="([^"]+)"/i)?.[1]?.toLowerCase() || "";
      const isWhite = ["white", "#fff", "#ffffff"].includes(bg) || /^#f[0-9a-f]f[0-9a-f]f[0-9a-f]$/.test(bg);
      return isWhite ? "#1c1c20" : "#ffffff";
    }
    const base64 = dataUri.split(",")[1];
    const buf = Buffer.from(base64, "base64");
    if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) return "#ffffff";

    let offset = 8;
    let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
    const idatChunks = [];

    while (offset < buf.length) {
      const len = buf.readUInt32BE(offset);
      const type = buf.toString("ascii", offset + 4, offset + 8);
      const data = buf.subarray(offset + 8, offset + 8 + len);
      if (type === "IHDR") {
        width = data.readUInt32BE(0);
        height = data.readUInt32BE(4);
        bitDepth = data.readUInt8(8);
        colorType = data.readUInt8(9);
        interlace = data.readUInt8(12);
      } else if (type === "IDAT") {
        idatChunks.push(data);
      } else if (type === "IEND") {
        break;
      }
      offset += 8 + len + 4;
    }

    if (bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
      return "#ffffff";
    }

    const bpp = colorType === 6 ? 4 : 3;
    const raw = zlib.inflateSync(Buffer.concat(idatChunks));
    const stride = width * bpp;
    const pixels = Buffer.alloc(height * stride);

    let inOff = 0, outOff = 0;
    for (let y = 0; y < height; y++) {
      const filterType = raw[inOff];
      inOff += 1;
      for (let x = 0; x < stride; x++) {
        const rawByte = raw[inOff + x];
        const a = x >= bpp ? pixels[outOff + x - bpp] : 0;
        const b = y > 0 ? pixels[outOff - stride + x] : 0;
        const c = x >= bpp && y > 0 ? pixels[outOff - stride + x - bpp] : 0;
        let value;
        switch (filterType) {
          case 0: value = rawByte; break;
          case 1: value = rawByte + a; break;
          case 2: value = rawByte + b; break;
          case 3: value = rawByte + Math.floor((a + b) / 2); break;
          case 4: {
            const p = a + b - c;
            const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
            value = rawByte + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
            break;
          }
          default:
            value = rawByte;
        }
        pixels[outOff + x] = value & 0xff;
      }
      inOff += stride;
      outOff += stride;
    }

    let sum = 0, count = 0;
    for (let y = 0; y < height; y += 3) {
      for (let x = 0; x < width; x += 3) {
        const p = y * stride + x * bpp;
        sum += 0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2];
        count += 1;
      }
    }
    const avgLuma = count > 0 ? sum / count : 0;
    return avgLuma > 150 ? "#0b0b12" : "#ffffff";
  } catch {
    return "#ffffff";
  }
}


// ---- サムネイルのPNG版（OGP・構造化データ用、2026-11-01） ----
// サイト上のサムネイルはSVGのままにし、SNSのシェア画像（og:image）とArticleのimageにはPNGを使う。
// SVGの font-family（ヒラギノ・游ゴシック）はビルド環境（GitHub Actions）に無いため、
// 同梱の Noto Sans JP（src/fonts の 500・700 の静的フォント）で描く。
// 失敗してもビルドは止めない（その記事は og:image が既定の画像になる）。
const THUMBNAIL_FONT_FILES = ["src/fonts/NotoSansJP-500.ttf", "src/fonts/NotoSansJP-700.ttf"].map((f) =>
  path.resolve(process.cwd(), f),
);
let resvgModulePromise = null;
async function renderThumbnailPng(svg, filename) {
  try {
    resvgModulePromise ||= import("@resvg/resvg-js");
    const { Resvg } = await resvgModulePromise;
    const resvg = new Resvg(svg, {
      font: {
        fontFiles: THUMBNAIL_FONT_FILES,
        loadSystemFonts: false,
        defaultFontFamily: "Noto Sans JP",
        sansSerifFamily: "Noto Sans JP",
      },
    });
    await fs.writeFile(path.join(GENERATED_THUMBNAIL_OUT_DIR, filename), resvg.render().asPng());
    return `/images/generated/${filename}`;
  } catch (err) {
    console.warn(`  [notion] サムネイルのPNG版の作成に失敗しました (${filename}): ${err.message}`);
    return null;
  }
}

/** SVGサムネイルのパスから、PNG版のパスを返す（PNGが無ければ null）。 */
export async function thumbnailPngPath(svgPath) {
  if (!svgPath || !svgPath.endsWith(".svg")) return null;
  const pngPath = svgPath.replace(/\.svg$/, ".png");
  try {
    await fs.access(path.join(process.cwd(), "public", pngPath.replace(/^\//, "")));
    return pngPath;
  } catch {
    return null;
  }
}

export async function generateFallbackThumbnail(idHint, background, title, subtitle) {
  try {
const { dataUri, colorKey } = background || {};
const isLight = !dataUri && colorKey === "white";
const textFill = dataUri ? pickReadableTextColor(dataUri) : isLight ? "#0b0b12" : "#ffffff";
const decoFill = isLight ? "#000000" : "#ffffff";

    // 2026-10-12〜: サブカテゴリの背景画像（右側に図、上下に罫線とロゴ）の左側の空きに文字を置く。
    // ① サムネ用サブタイトル（小さめ・1行）→ ② サムネ用タイトル（大きめ・最大3行）。
    // 文字は x=56〜620 に収め、右側の図（x≒650〜）と上下の罫線（y=88・597）にかからないようにする。
    const textX = 56;
    const subtitleFontSize = 30;
    const titleFontSize = 54;
    const titleLineHeight = 72;
    const subtitleWrapWidth = 18; // 全角換算の文字数（564px ÷ 30px ≒ 18）
    const titleWrapWidth = 10; // 全角換算の文字数（564px ÷ 54px ≒ 10）

    const titleLines = wrapText(title, titleWrapWidth, 3);
    const subtitleLines = subtitle ? wrapText(subtitle, subtitleWrapWidth, 1) : [];

    // タイトルの行数に応じて、文字のまとまりが上下の罫線の間（y=88〜597）の中央付近に来るようにする
    const subtitleBlock = subtitleLines.length > 0 ? subtitleFontSize + 28 : 0;
    const blockHeight = subtitleBlock + titleLines.length * titleLineHeight;
    let cursorY = Math.max(150, (88 + 597) / 2 - blockHeight / 2);

    const subtitleTspans = subtitleLines
      .map((line) => `<tspan x="${textX}" y="${(cursorY + subtitleFontSize).toFixed(1)}">${escapeXml(line)}</tspan>`)
      .join("");
    cursorY += subtitleBlock;

    const titleTspans = titleLines
      .map((line) => {
        cursorY += titleLineHeight;
        return `<tspan x="${textX}" y="${(cursorY - (titleLineHeight - titleFontSize)).toFixed(1)}">${escapeXml(line)}</tspan>`;
      })
      .join("");

    // 背景画像があればそれをフルサイズで敷き、文字が読めるよう上に薄暗いオーバーレイを重ねる。
    // 画像が無ければ、これまでどおりカテゴリのテーマカラーのグラデーションにする。
    const backgroundMarkup = dataUri
  ? `<image href="${dataUri}" x="0" y="0" width="1200" height="675" preserveAspectRatio="xMidYMid slice" />`
  : (() => {
          const [colorFrom, colorTo] = CATEGORY_COLOR_GRADIENTS[colorKey] || CATEGORY_COLOR_GRADIENTS.default;
          return `<defs>
    <linearGradient id="grad-${idHint}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${colorFrom}" />
      <stop offset="100%" stop-color="${colorTo}" />
    </linearGradient>
  </defs>
  <rect width="1200" height="675" fill="url(#grad-${idHint})" />
  <circle cx="1080" cy="80" r="220" fill="${decoFill}" opacity="${isLight ? "0.04" : "0.08"}" />
  <circle cx="1160" cy="600" r="140" fill="${decoFill}" opacity="${isLight ? "0.03" : "0.06"}" />`;
        })();

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
  ${backgroundMarkup}
  ${subtitleLines.length > 0 ? `<text font-family="'Hiragino Sans','Yu Gothic',sans-serif" font-size="${subtitleFontSize}" font-weight="500" fill="${textFill}">${subtitleTspans}</text>` : ""}
   <text font-family="'Hiragino Sans','Yu Gothic',sans-serif" font-size="${titleFontSize}" font-weight="700" fill="${textFill}">${titleTspans}</text>
</svg>`;

    await fs.mkdir(GENERATED_THUMBNAIL_OUT_DIR, { recursive: true });
    const filename = `thumb-${idHint}.svg`;
    await fs.writeFile(path.join(GENERATED_THUMBNAIL_OUT_DIR, filename), svg, "utf-8");
    // OGP（SNSのシェア画像）とGoogleの構造化データはSVGに対応していないため、同じ絵柄のPNGも作る（2026-11-01）。
    await renderThumbnailPng(svg, `thumb-${idHint}.png`);
    return `/images/generated/${filename}`;
  } catch (err) {
    console.warn(`  [notion] 自動生成サムネイルの作成に失敗しました (${idHint}): ${err.message}`);
    return null;
  }
}

// ---- 記事ページの最初の画面に出す横長のアイキャッチ（2026-11-16〜） ----
// 16:9のサムネイルは記事の最初の画面の大半を占め、本文が画面の外に押し出されていたため、
// 記事ページだけ横長（1200×280）の帯にする。一覧カード・OGPは今までどおり16:9のサムネイルを使う。
// 左にサムネ用サブタイトル・サムネ用タイトル、右にサブカテゴリの背景画像の図を縮小して置く。
const BANNER_WIDTH = 1200;
const BANNER_HEIGHT = 280;
// サブカテゴリの背景SVG（1200×675）のうち、右側の図がある範囲（上下の罫線・左上のラベルは含めない）
const BACKGROUND_FIGURE_VIEWBOX = "640 130 510 410";

/** 背景SVGの先頭の全面の四角の色を返す（取れなければ null）。 */
function backgroundSvgBaseColor(dataUri) {
  try {
    if (!dataUri?.startsWith("data:image/svg+xml")) return null;
    const svg = Buffer.from(dataUri.split(",")[1], "base64").toString("utf-8");
    return svg.match(/<rect[^>]*width="1200"[^>]*height="675"[^>]*fill="([^"]+)"/i)?.[1] || null;
  } catch {
    return null;
  }
}

/**
 * 記事ページ用の横長のアイキャッチ（SVG）を作る。失敗したら null（記事ページは16:9のサムネイルを出す）。
 * 引数は generateFallbackThumbnail() と同じ。
 */
export async function generateArticleBanner(idHint, background, title, subtitle) {
  try {
    const { dataUri, colorKey } = background || {};
    const isLight = !dataUri && colorKey === "white";
    const textFill = dataUri ? pickReadableTextColor(dataUri) : isLight ? "#0b0b12" : "#ffffff";
    const decoFill = isLight ? "#000000" : "#ffffff";
    const baseColor = backgroundSvgBaseColor(dataUri);

    // 文字は x=56〜780 に収め、右側の図（x≒820〜）にかからないようにする
    const textX = 56;
    const subtitleFontSize = 26;
    const titleFontSize = 50;
    const titleLineHeight = 64;
    const titleLines = wrapText(title, 14, 2); // 全角換算の文字数（724px ÷ 50px ≒ 14）
    const subtitleLines = subtitle ? wrapText(subtitle, 26, 1) : [];

    const subtitleBlock = subtitleLines.length > 0 ? subtitleFontSize + 20 : 0;
    const blockHeight = subtitleBlock + titleLines.length * titleLineHeight - (titleLineHeight - titleFontSize);
    let cursorY = (BANNER_HEIGHT - blockHeight) / 2;

    const subtitleTspans = subtitleLines
      .map((line) => `<tspan x="${textX}" y="${(cursorY + subtitleFontSize * 0.88).toFixed(1)}">${escapeXml(line)}</tspan>`)
      .join("");
    cursorY += subtitleBlock;
    const titleTspans = titleLines
      .map((line, i) => `<tspan x="${textX}" y="${(cursorY + titleFontSize * 0.88 + i * titleLineHeight).toFixed(1)}">${escapeXml(line)}</tspan>`)
      .join("");

    let backgroundMarkup;
    if (dataUri && baseColor) {
      // サブカテゴリの背景SVG：地の色で塗り、右側に図だけを切り出して縮小して置く
      backgroundMarkup = `<rect width="${BANNER_WIDTH}" height="${BANNER_HEIGHT}" fill="${baseColor}" />
  <svg x="820" y="16" width="340" height="${BANNER_HEIGHT - 32}" viewBox="${BACKGROUND_FIGURE_VIEWBOX}" preserveAspectRatio="xMidYMid meet">
    <image href="${dataUri}" x="0" y="0" width="1200" height="675" />
  </svg>`;
    } else if (dataUri) {
      // PNGなどの背景画像：帯の大きさに合わせて切り抜いて敷く
      backgroundMarkup = `<image href="${dataUri}" x="0" y="0" width="${BANNER_WIDTH}" height="${BANNER_HEIGHT}" preserveAspectRatio="xMidYMid slice" />`;
    } else {
      const [colorFrom, colorTo] = CATEGORY_COLOR_GRADIENTS[colorKey] || CATEGORY_COLOR_GRADIENTS.default;
      backgroundMarkup = `<defs>
    <linearGradient id="bgrad-${idHint}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${colorFrom}" />
      <stop offset="100%" stop-color="${colorTo}" />
    </linearGradient>
  </defs>
  <rect width="${BANNER_WIDTH}" height="${BANNER_HEIGHT}" fill="url(#bgrad-${idHint})" />
  <circle cx="1090" cy="40" r="150" fill="${decoFill}" opacity="${isLight ? "0.04" : "0.08"}" />`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${BANNER_WIDTH}" height="${BANNER_HEIGHT}" viewBox="0 0 ${BANNER_WIDTH} ${BANNER_HEIGHT}">
  ${backgroundMarkup}
  ${subtitleLines.length > 0 ? `<text font-family="'Hiragino Sans','Yu Gothic',sans-serif" font-size="${subtitleFontSize}" font-weight="500" fill="${textFill}" opacity="0.8">${subtitleTspans}</text>` : ""}
  <text font-family="'Hiragino Sans','Yu Gothic',sans-serif" font-size="${titleFontSize}" font-weight="700" fill="${textFill}">${titleTspans}</text>
</svg>`;

    await fs.mkdir(GENERATED_THUMBNAIL_OUT_DIR, { recursive: true });
    const filename = `banner-${idHint}.svg`;
    await fs.writeFile(path.join(GENERATED_THUMBNAIL_OUT_DIR, filename), svg, "utf-8");
    return `/images/generated/${filename}`;
  } catch (err) {
    console.warn(`  [notion] 記事用の横長アイキャッチの作成に失敗しました (${idHint}): ${err.message}`);
    return null;
  }
}

// 2026-11-16〜：記事の最初の画面に結論とCTAを置くため、本文の「この記事でわかること」のコールアウトは表示しない。
// Notionの本文は書き換えず、ビルド時に本文の先頭近く（最初のH2より前）にあるものだけを外す。
const ARTICLE_SUMMARY_LABEL = "この記事でわかること";
function plainOf(items) {
  return (items || []).map((t) => t.text || "").join("");
}
export function removeArticleSummaryCallouts(blocks) {
  const firstH2 = blocks.findIndex((b) => b.type === "heading_2");
  const limit = firstH2 === -1 ? blocks.length : firstH2;
  return blocks.filter((b, i) => {
    if (i >= limit || b.type !== "callout") return true;
    const head = (plainOf(b.richText) || plainOf(b.children?.[0]?.richText)).replace(/^[^\p{L}\p{N}]+/u, "");
    return !head.startsWith(ARTICLE_SUMMARY_LABEL);
  });
}

/**
 * ディスクリプションが未入力のときのフォールバック用に、
 * 本文の最初のテキストブロックから抜粋を作る。
 */
export function extractExcerpt(blocks, maxLen = 110) {
  for (const b of blocks) {
    // 見出しはタイトルと重複しがちなので除外し、段落・リストなど本文系のみを対象にする
    if (!b.richText || b.type.startsWith("heading_")) continue;
    const text = b.richText.map((r) => r.text).join("");
    const trimmed = text.trim();
    if (trimmed) {
      return trimmed.length > maxLen ? `${trimmed.slice(0, maxLen)}…` : trimmed;
    }
  }
  return "";
}

// ------------------------------------------------------------
// ブロック本体の変換（再帰）
// ------------------------------------------------------------

/**
 * Notionの生ブロック配列を、Astro側で扱いやすいシンプルな形に変換する。
 * makeAnchor はページ内で一意な見出しアンカーIDを発行する関数（makeAnchorFactory()の返り値）。
 * linkMap は「@メンションでページを選んで貼ったリンク」をサイト内URLに変換するための
 * Map<NotionページID, サイト内URL>（buildNotionLinkMap()の返り値）。未指定なら単にリンクなしになる。
 */
export async function transformBlocks(rawBlocks, makeAnchor, idHint, linkMap) {
  const out = [];
  for (const block of rawBlocks) {
    const node = await transformBlock(block, makeAnchor, idHint, linkMap);
    if (node) out.push(node);
  }
  return out;
}

async function transformBlock(block, makeAnchor, idHint, linkMap) {
  const type = block.type;
  const children = block._children || [];
  const base = { id: block.id, type };

  switch (type) {
    case "heading_1":
    case "heading_2":
    case "heading_3":
    case "heading_4": {
      const level = Number(type.split("_")[1]);
      const text = transformRichText(block[type].rich_text, linkMap);
      const plain = richTextToPlain(block[type].rich_text);
      return {
        ...base,
        level,
        richText: text,
        anchor: makeAnchor(plain),
        toggleable: !!block[type].is_toggleable,
        children: await transformBlocks(children, makeAnchor, idHint, linkMap),
      };
    }

    case "paragraph":
      return {
        ...base,
        richText: transformRichText(block.paragraph.rich_text, linkMap),
        children: await transformBlocks(children, makeAnchor, idHint, linkMap),
      };

    case "bulleted_list_item":
    case "numbered_list_item":
      return {
        ...base,
        richText: transformRichText(block[type].rich_text, linkMap),
        children: await transformBlocks(children, makeAnchor, idHint, linkMap),
      };

    case "to_do":
      return {
        ...base,
        richText: transformRichText(block.to_do.rich_text, linkMap),
        checked: !!block.to_do.checked,
        children: await transformBlocks(children, makeAnchor, idHint, linkMap),
      };

    case "toggle":
      return {
        ...base,
        richText: transformRichText(block.toggle.rich_text, linkMap),
        children: await transformBlocks(children, makeAnchor, idHint, linkMap),
      };

    case "callout": {
      const icon = block.callout.icon;
      return {
        ...base,
        richText: transformRichText(block.callout.rich_text, linkMap),
        emoji: icon?.type === "emoji" ? icon.emoji : null,
        children: await transformBlocks(children, makeAnchor, idHint, linkMap),
      };
    }

    case "quote":
      return {
        ...base,
        richText: transformRichText(block.quote.rich_text, linkMap),
        children: await transformBlocks(children, makeAnchor, idHint, linkMap),
      };

    case "divider":
      return base;

    case "code":
      return {
        ...base,
        richText: transformRichText(block.code.rich_text, linkMap),
        language: block.code.language || "plain text",
        caption: richTextToPlain(block.code.caption),
      };

    case "image": {
      const img = block.image;
      const sourceUrl = img.type === "external" ? img.external.url : img.file.url;
      const localSrc = await downloadImage(sourceUrl, `${idHint}-${block.id}`);
      const { alt, visibleCaption } = resolveImageCaption(img.caption);
      const size = await readImageSize(localSrc);
      return { ...base, src: localSrc || sourceUrl, alt, visibleCaption, ...(size || {}) };
    }

    case "table": {
      const rows = children
        .filter((c) => c.type === "table_row")
        .map((row) => ({
          cells: (row.table_row.cells || []).map((cell) => transformRichText(cell, linkMap)),
        }));
      return {
        ...base,
        hasColumnHeader: !!block.table.has_column_header,
        hasRowHeader: !!block.table.has_row_header,
        rows,
      };
    }

    case "bookmark":
    case "link_preview":
      return { ...base, url: block[type].url, caption: richTextToPlain(block[type]?.caption) };

    case "embed":
      return { ...base, url: block.embed.url };

    case "video":
    case "audio": {
      const media = block[type];
      const url = media.type === "external" ? media.external.url : media.file.url;
      return { ...base, url };
    }

    case "file":
    case "pdf": {
      const media = block[type];
      const url = media.type === "external" ? media.external.url : media.file.url;
      const name = media.name || (type === "pdf" ? "PDFファイル" : "添付ファイル");
      return { ...base, url, name };
    }

    case "equation":
      return { ...base, expression: block.equation.expression };

    case "column_list":
      return { ...base, children: await transformBlocks(children, makeAnchor, idHint, linkMap) };

    case "column":
      return { ...base, children: await transformBlocks(children, makeAnchor, idHint, linkMap) };

    case "table_of_contents":
      // 独自の目次コンポーネントを別途表示するため、インライン展開はしない
      return null;

    case "child_page":
    case "child_database":
    case "synced_block":
    case "breadcrumb":
    case "unsupported":
    default:
      console.warn(`  [notion] 未対応のブロックタイプ "${type}" をスキップしました (id=${block.id})`);
      return null;
  }
}

// ------------------------------------------------------------
// Notionの「@」メンションでページを選んで貼ったリンクを、サイト内の実URLに変換するための
// NotionページID → サイト内URL のマップ作り。
// ------------------------------------------------------------

/**
 * 記事DB・資料DBの「公開」がオンのページを軽くリスト取得し、
 * NotionページID → サイト内URL（/lab/blog/xxx, /lab/whitepapers/xxx）のマップを作る。
 * サムネイル生成や本文取得はせず、スラッグ解決に必要な最小限のプロパティだけを見るため高速。
 * 記事本文中で「@」から他の記事・資料ページをメンションしてリンクを貼れるようにするための下準備。
 */
export async function buildNotionLinkMap(token) {
  const linkMap = new Map();

  const postsDbId = process.env.NOTION_DATABASE_ID;
  if (postsDbId) {
    try {
      const dataSourceId = await resolveDataSourceId(token, postsDbId);
      // 「公開」プロパティは元がチェックボックスで、型変換の選び方次第で「セレクト」「ステータス」
      // どちらの型にもなりうる。Notion側のフィルター指定でどちらの型キーを使うべきか確定できないため、
      // 全件取得してJS側で判定する（記事数が少ないサイト規模なので負荷は問題にならない）。
      const pages = await queryAllPages(token, dataSourceId, {});
      for (const page of pages) {
        const status = getStatusOrSelectName(page, PROP.status);
        if (status !== POST_STATUS.published && status !== POST_STATUS.editing) continue;
        if (isScheduledForFuture(page, PROP.publishedAt)) continue;
        const title = getTitleText(page, PROP.title) || "";
        const slug = resolveSlug(getRichTextPlain(page, PROP.slug), page.id, title);
        linkMap.set(page.id, `/lab/blog/${slug}`);
      }
    } catch (err) {
      console.warn(`  [notion] 記事間リンク用の一覧取得に失敗しました（記事DB）: ${err.message}`);
    }
  }

  const resourcesDbId = process.env.NOTION_RESOURCES_DATABASE_ID;
  if (resourcesDbId) {
    try {
      const dataSourceId = await resolveDataSourceId(token, resourcesDbId);
      const pages = await queryAllPages(token, dataSourceId, {
        filter: { property: RESOURCE_PROP.published, checkbox: { equals: true } },
      });
      for (const page of pages) {
        if (isScheduledForFuture(page, RESOURCE_PROP.publishedAt)) continue;
        const title = getTitleText(page, RESOURCE_PROP.title) || "";
        const slug = resolveSlug(getRichTextPlain(page, RESOURCE_PROP.slug), page.id, title);
        linkMap.set(page.id, `/lab/whitepapers/${slug}`);
      }
    } catch (err) {
      console.warn(`  [notion] 記事間リンク用の一覧取得に失敗しました（資料DB）: ${err.message}`);
    }
  }

  return linkMap;
}

// ============================================================
// 資料ダウンロードページ（/lab/whitepapers）用の追加ヘルパー
// Notion側の「資料DB」（ブログ記事とは別のデータベース）のプロパティ名・変換ロジック。
// ============================================================

export const RESOURCE_PROP = {
  title: "資料名",
  // 2026-12-17追加: 記事DBの PROP.issues・PROP.measures と同じ
  issues: "課題",
  measures: "施策",
  tags: "タグ",
  // メインタグ・カテゴリは「マスタータグ」「マスターカテゴリ」DBとのリレーションプロパティ。
  // 値の解決には getRelationNames / getFirstRelationName（notion-client.mjs）を使う。
  mainTag: "メインタグ",
  category: "カテゴリ",
  // 2026-10-12追加: マスターサブカテゴリDBとのリレーション（複数選択可）。記事DBのPROP.subcategoryと同じ考え方。
  // 資料のカテゴリは、このサブカテゴリの親カテゴリから自動で決まる（上の「カテゴリ」は移行期間用で、削除してよい）。
  subcategory: "サブカテゴリ",
  // 「執筆者リスト」DBとのリレーションプロパティ（単一選択想定）。記事DBのPROP.authorと同じ考え方。
  author: "執筆者",
  publishedAt: "公開日",
  updatedAt: "更新日",
  // 旧「資料サムネイル」プロパティ（手動でPNGをアップロードする運用）は廃止。
  // サムネイルは資料ファイル（PDF）の1ページ目から自動生成する（generateResourcePreviewImages参照）。
  description: "資料説明",
  targetToc: "ターゲット・目次",
  published: "公開",
  slug: "Slug",
  metaDescription: "ディスクリプション",
  // 資料本体ファイル（PDF等）。上のサムネイルと同じ理由で、Notionには
  // 「テキスト」プロパティとしてファイル名だけを入力する。実ファイルは
  // GitHubの public/files/resources/ フォルダにWeb画面から直接アップロードする。
  file: "資料ファイル",
  // 表紙・抜粋ページの自動キャプチャ用。「テキスト」プロパティとしてこの名前で追加してください。
  // 例: "3,7" のようにページ番号をカンマ区切りで入力（全角カンマ・スペース区切りも可）。
  // 未追加・未入力の間は抜粋ページのキャプチャは行われません（表紙のみ自動生成されます）。
  excerptPages: "抜粋ページ",
  // 2026-11-02追加：トップの新着資料に出すファイル形式（テキスト。例：PDF・スプレッドシート/Excel）。未入力なら資料ファイルの拡張子を出す
  fileFormat: "ファイル形式",
};

export function getSelectName(page, name) {
  const prop = getProperty(page, name);
  if (!prop || prop.type !== "select") return null;
  return prop.select?.name || null;
}

/**
 * 「セレクト」プロパティ、またはNotion標準の「ステータス」プロパティ（select/status どちらの型でも）
 * から選択されている名前を取得する。チェックボックスから型変換すると、選んだ変換先によって
 * どちらの型になるか変わる（"ステータス"型にすると自動でTo-do/In progress/Complete風の色分けになる）ため、
 * どちらであっても同じように読めるようにしている。
 */
export function getStatusOrSelectName(page, name) {
  const prop = getProperty(page, name);
  if (!prop) return null;
  if (prop.type === "status") return prop.status?.name || null;
  if (prop.type === "select") return prop.select?.name || null;
  return null;
}

/**
 * セレクトプロパティに設定されている「色」（Notion標準の色キーワード。
 * default/gray/brown/orange/yellow/green/blue/purple/pink/red のいずれか）を取得する。
 * getSelectName() が返す選択肢の表示名（ユーザーが付けた文字列）とは別物なので注意。
 * 自動生成サムネイルの背景色（CATEGORY_COLOR_GRADIENTSのキー）に使う。
 */
export function getSelectColor(page, name) {
  const prop = getProperty(page, name);
  if (!prop || prop.type !== "select") return null;
  return prop.select?.color || null;
}

/**
 * 箇条書き想定のリッチテキスト（複数行テキスト）を改行で分割し、
 * 行頭の記号（・- * • など）を取り除いた配列にする。
 * 「ターゲット・目次」のような項目を画面表示用のリストに変換するために使う。
 */
export function splitBulletLines(text) {
  return (text || "")
    .split("\n")
    .map((line) => line.trim().replace(/^[・\-*•]\s*/, ""))
    .filter((line) => line.length > 0);
}

const RESOURCE_FILE_CONTENT_TYPE_EXT = {
  "application/pdf": "pdf",
  "application/zip": "zip",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
};

function guessResourceFileExt(url) {
  const clean = url.split("?")[0];
  const ext = path.extname(clean).replace(".", "").toLowerCase();
  return ext || null;
}

const RESOURCE_FILE_OUT_DIR = path.resolve(process.cwd(), "public/files/resources");
const resourceFileDownloadCache = new Map();

/**
 * 資料の実ファイル（PDF等）をダウンロードして public/files/resources/ に保存し、
 * サイト内から参照できる絶対パスを返す。downloadImage() の資料ファイル版。
 * 失敗した場合や資料ファイルが未設定の場合は null を返す。
 */
export async function downloadResourceFile(url, idHint) {
  if (!url) return null;
  if (resourceFileDownloadCache.has(url)) return resourceFileDownloadCache.get(url);

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get("content-type")?.split(";")[0]?.trim();
    const ext = RESOURCE_FILE_CONTENT_TYPE_EXT[contentType] || guessResourceFileExt(url) || "pdf";

    const hash = crypto.createHash("sha1").update(url).digest("hex").slice(0, 16);
    const filename = `${idHint}-${hash}.${ext}`;
    const outPath = path.join(RESOURCE_FILE_OUT_DIR, filename);

    await fs.mkdir(RESOURCE_FILE_OUT_DIR, { recursive: true });
    const buffer = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(outPath, buffer);

    const publicPath = `/files/resources/${filename}`;
    resourceFileDownloadCache.set(url, publicPath);
    return publicPath;
  } catch (err) {
    console.warn(`  [notion] 資料ファイルのダウンロードに失敗しました (${idHint}): ${err.message}`);
    resourceFileDownloadCache.set(url, null);
    return null;
  }
}

/**
 * Notionの容量課金を避けるため、資料の実ファイル（PDF・サムネイル画像）はNotionにアップロードせず、
 * GitHubリポジトリの public/ 配下に直接アップロードする運用にしている。
 * Notion側の「テキスト」プロパティにはファイル名だけを入力してもらい、この関数で
 * リポジトリ内に該当ファイルが実在するかを確認したうえで、サイト内から参照できる絶対パスを返す。
 * ファイルが見つからない場合（アップロードし忘れ・ファイル名のタイプミス等）はnullを返し、警告を出す。
 *
 * @param {string} relativeDir public/ からの相対フォルダ（例: "files/resources"）
 * @param {string} filename Notionのテキストプロパティに入力されたファイル名（例: "roas-guide.pdf"）
 */
export async function resolveLocalRepoFile(relativeDir, filename) {
  const trimmed = (filename || "").trim();
  if (!trimmed) return null;

  const dirPath = path.resolve(process.cwd(), "public", relativeDir);
  const absolutePath = path.join(dirPath, trimmed);
  try {
    await fs.access(absolutePath);
    return `/${relativeDir}/${trimmed}`;
  } catch {
    // 完全一致で見つからない場合、Unicode正規化の違いを疑って再チェックする。
    // 日本語ファイル名は、Macで作成・アップロードされた場合にNFD（濁点等が分解された形）で
    // 保存されることがあり、Notionのテキストプロパティ（通常NFC）と見た目は同じでも
    // バイト列が異なるため、Linux（GitHub Actions）上の単純な完全一致チェックでは
    // 「ファイルが見つからない」と誤判定してしまう。ディレクトリの実ファイル名側も
    // NFC正規化した上で突き合わせることで、この見た目上の食い違いを吸収する。
    try {
      const entries = await fs.readdir(dirPath);
      const normalizedTarget = trimmed.normalize("NFC");
      const match = entries.find((entry) => entry.normalize("NFC") === normalizedTarget);
      if (match) return `/${relativeDir}/${match}`;
    } catch {
      // ディレクトリ自体が存在しない等はここでは無視し、下の警告に落とす。
    }
    console.warn(
      `  [notion] ファイルが見つかりません: public/${relativeDir}/${trimmed}（GitHubへのアップロード忘れ、またはNotion側のファイル名の入力ミスがないか確認してください）`,
    );
    return null;
  }
}

const RESOURCE_PREVIEW_OUT_DIR = path.resolve(process.cwd(), "public/images/resources");

/**
 * 資料ファイル（PDF）の指定ページを画像化して public/images/resources/ に保存し、
 * サイト内から参照できる絶対パスを返す。変換にはpoppler-utils（pdftoppmコマンド）を使う。
 * 新しいnpmパッケージは追加しない。
 *
 * サムネイル（一覧・詳細ページの見出し画像）は、旧「資料サムネイル」プロパティ（手動アップロード）を
 * 廃止したため、PDFが存在すれば常に1ページ目を自動キャプチャして充てる。
 *
 * 資料詳細ページの「抜粋プレビュー」欄はこれとは別の用途で、「抜粋ページ」の指定があるときは
 * そのページだけを画像化する（表紙は出さない）。指定が無いときは、上のサムネイルと同じ
 * 表紙画像をそのままプレビューとしても使い回す（pdftoppmの二重実行を避けるため）。
 *
 * PDF以外のファイル形式（zip/doc/pptなど）の場合は何もせず null / 空配列を返す。
 * ページ番号が存在しない等で個別のページの変換に失敗した場合は、そのページだけスキップし
 * （downloadImage() 等と同じ方針で）ビルド全体は止めない。
 *
 * @param {string|null} fileUrl downloadResourceFile() が返した /files/resources/xxx.pdf 形式のパス
 * @param {string} idHint ファイル名の一意性を保つための接頭辞（通常はNotionページID由来）
 * @param {number[]} excerptPageNumbers 抜粋したいページ番号（1始まり）の配列
 */
export async function generateResourcePreviewImages(fileUrl, idHint, excerptPageNumbers = []) {
  const result = { thumbnail: null, coverImage: null, excerptImages: [], ctaImage: null };
  if (!fileUrl || !fileUrl.toLowerCase().endsWith(".pdf")) return result;

  const pdfLocalPath = path.join(process.cwd(), "public", fileUrl.replace(/^\//, ""));
  await fs.mkdir(RESOURCE_PREVIEW_OUT_DIR, { recursive: true });

  async function renderPage(pageNumber, suffix) {
    const outPrefix = path.join(RESOURCE_PREVIEW_OUT_DIR, `${idHint}-${suffix}`);
    try {
      await execFileAsync("pdftoppm", [
        "-png",
        "-r",
        "150",
        "-f",
        String(pageNumber),
        "-l",
        String(pageNumber),
        "-singlefile",
        pdfLocalPath,
        outPrefix,
      ]);
      return `/images/resources/${idHint}-${suffix}.png`;
    } catch (err) {
      console.warn(
        `  [notion] PDFプレビュー画像の生成に失敗しました (${idHint}, ${pageNumber}ページ目): ${err.message}`,
      );
      return null;
    }
  }

  // サムネイルは常に1ページ目を自動キャプチャする（「資料サムネイル」プロパティは廃止）。
  result.thumbnail = await renderPage(1, "cover");

  // 「抜粋ページ」の指定があるときは、指定ページだけを抜粋プレビューとして表示する。
  // 指定が無いときは、上で生成したサムネイル（表紙）をそのまま抜粋プレビューにも使う。
  if (excerptPageNumbers.length > 0) {
    for (const pageNumber of excerptPageNumbers) {
      const image = await renderPage(pageNumber, `p${pageNumber}`);
      if (image) result.excerptImages.push(image);
    }
  } else {
    result.coverImage = result.thumbnail;
  }

  // 記事のCTA用の小さい画像（横640px・JPEG）。「抜粋ページ」の1つめ、指定が無ければ表紙を使う（2026-12-27〜）。
  const ctaPrefix = path.join(RESOURCE_PREVIEW_OUT_DIR, `${idHint}-cta`);
  for (const pageNumber of new Set([excerptPageNumbers[0] ?? 1, 1])) {
    try {
      await execFileAsync("pdftoppm", [
        "-jpeg", "-jpegopt", "quality=80",
        "-scale-to-x", "640", "-scale-to-y", "-1",
        "-f", String(pageNumber), "-l", String(pageNumber),
        "-singlefile", pdfLocalPath, ctaPrefix,
      ]);
      result.ctaImage = `/images/resources/${idHint}-cta.jpg`;
      break;
    } catch (err) {
      console.warn(`  [notion] CTA用の画像の生成に失敗しました (${idHint}, ${pageNumber}ページ目): ${err.message}`);
    }
  }

  return result;
}
