// ビルド前に実行するスクリプト。Notionから「公開」チェックがオンの記事だけを取得し、
// 画像はすべてローカルにダウンロードした上で .notion-cache/posts.json に書き出す。
// Astro側（src/lib/posts.ts）はこのJSONを読むだけで、ビルド中にNotionへは一切アクセスしない。
//
// 実行方法: npm run fetch-notion （npm run build の中で自動的に呼ばれます）
// 必要な環境変数: NOTION_TOKEN, NOTION_DATABASE_ID
// 任意の環境変数: NOTION_CATEGORIES_DATABASE_ID・NOTION_SUBCATEGORIES_DATABASE_ID・NOTION_TAGS_DATABASE_ID・NOTION_AUTHORS_DATABASE_ID
//   （いずれも未設定でもビルドは止まらず、対応する機能が空になるだけ）

import fs from "node:fs/promises";
import path from "node:path";
import {
  resolveDataSourceId,
  queryAllPages,
  fetchBlockChildrenRecursive,
  getRelationNames,
  getFirstRelationName,
} from "./lib/notion-client.mjs";
import {
  PROP,
  CATEGORY_PROP,
  SUBCATEGORY_PROP,
  TAG_PROP,
  AUTHOR_PROP,
  POST_STATUS,
  getTitleText,
  getRichTextPlain,
  resolveRepresentativeSlug,
  getStatusOrSelectName,
  isScheduledForFuture,
  getSelectColor,
  getNumber,
  getDateISO,
  getFirstFileUrl,
  getMultiSelectNames,
  getMeasureNames,
  getRelationIds,
  resolveSlug,
  makeAnchorFactory,
  transformBlocks,
  downloadImage,
  generateFallbackThumbnail,
  generateArticleBanner,
  removeArticleSummaryCallouts,
  thumbnailPngPath,
  resolveCategoryBackgroundDataUri,
  extractExcerpt,
  buildNotionLinkMap,
  splitBulletLines,
} from "./lib/transform.mjs";

// 記事DBの「CTA資料」リレーションプロパティ名（記事末尾の資料ダウンロードCTAに使う資料DBのページ）。
const CTA_RESOURCE_PROP = "CTA資料";
// 記事DBの「CTAツール」リレーションプロパティ名（記事末尾のツールCTAに使うツールDBのページ）。資料CTAと並べて表示する。
const CTA_TOOL_PROP = "CTAツール";
let warnedMissingCtaToolProp = false;

// 検討用サイト（DEMO_ONLY=1）：記事DBの「デモ用」にチェックがある記事だけを、公開の状態に関係なく最新の内容で出す。
// GitHub Actionsのログは誰でも読めるので、未公開の記事タイトルは出力しない。
const DEMO_ONLY = process.env.DEMO_ONLY === "1";
const DEMO_PROP = "デモ用";

const CACHE_DIR = path.resolve(process.cwd(), ".notion-cache");
const CACHE_FILE = path.join(CACHE_DIR, "posts.json");
// 「公開後の編集中」記事が、編集中もサイト上は前回公開時点の内容のまま保たれるようにするためのスナップショット。
// GitHub Actions側でこのファイルだけをビルドをまたいでキャッシュ復元/保存する（.github/workflows/deploy.yml参照）。
const SNAPSHOT_FILE = path.join(CACHE_DIR, "posts-status-snapshot.json");

async function writeEmptyCache(reason) {
  console.warn(`\n[fetch-notion] ${reason}`);
  console.warn("[fetch-notion] 記事0件のダミーキャッシュを書き出してビルドを継続します。\n");
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(
    CACHE_FILE,
    JSON.stringify(
      { generatedAt: new Date().toISOString(), posts: [], categories: [], subcategories: [], tags: [], authors: [], error: reason },
      null,
      2,
    ),
  );
}

/**
 * マスターカテゴリDB（記事DBの「カテゴリ」リレーション先）を取得する。
 * NOTION_CATEGORIES_DATABASE_ID が未設定の場合は、カテゴリページ機能を使っていないとみなし、
 * 記事の取得は止めずに空配列を返す（カテゴリナビ・カテゴリページが空で表示されるだけで、サイト自体は壊れない）。
 *
 * 各カテゴリページ本文（「説明文」プロパティより下に書かれている記事本文）もブロックとして取得し、
 * カテゴリページ下部にそのカテゴリの解説記事として表示できるようにする。
 */
async function fetchCategories(token, linkMap) {
  const databaseId = process.env.NOTION_CATEGORIES_DATABASE_ID;
  if (!databaseId) {
    console.warn(
      "[fetch-notion] NOTION_CATEGORIES_DATABASE_ID が未設定のため、カテゴリ一覧は空のまま続行します。",
    );
    return [];
  }

  console.log("[fetch-notion] カテゴリ一覧を取得中…");
  const dataSourceId = await resolveDataSourceId(token, databaseId);
  const rawPages = await queryAllPages(token, dataSourceId, {});

  const categories = [];
  const usedSlugs = new Set();
  for (const page of rawPages) {
    const name = getTitleText(page, CATEGORY_PROP.name) || "(無題カテゴリ)";
    // URL用の英字Slug（2026-09-25追加）。半角英小文字・数字・ハイフンのみ有効（大文字は小文字に直す）。
    // 未設定・不正・重複の場合は null（従来どおりカテゴリ名そのものがURLになる）にして警告を出す。
    // タグの「Slug」（fetchTags）と同じルール。
    const slugRaw = getRichTextPlain(page, CATEGORY_PROP.slug).trim().toLowerCase();
    let slug = null;
    if (!slugRaw) {
      console.warn(`[fetch-notion] カテゴリ「${name}」に英字Slugが未設定です。このタグは公開しません（タグページを作らず、記事のタグからも外します）。`);
    } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugRaw)) {
      console.warn(`[fetch-notion] カテゴリ「${name}」のSlug「${slugRaw}」は使えない文字を含みます（半角英小文字・数字・ハイフンのみ）。無視します。`);
    } else if (usedSlugs.has(slugRaw)) {
      console.warn(`[fetch-notion] カテゴリ「${name}」のSlug「${slugRaw}」は他のカテゴリと重複しています。無視します。`);
    } else if (slugRaw === "general") {
      // 「general」はカテゴリ未設定の資料用サンクスページ（/lab/whitepapers/thanks/general）と衝突するため使えない
      console.warn(`[fetch-notion] カテゴリ「${name}」のSlug「general」は予約語のため使えません。無視します。`);
    } else {
      slug = slugRaw;
      usedSlugs.add(slugRaw);
    }
    const description = getRichTextPlain(page, CATEGORY_PROP.description);
        const representativeSlugRaw = resolveRepresentativeSlug(
      page,
      CATEGORY_PROP.representativeSlug,
      linkMap,
    ).trim();
    // サムネイル自動生成の背景として使う。「背景画像ファイル名」が実在すればそれを優先し、
    // 無ければ「テーマカラー」セレクトプロパティの色でグラデーションにフォールバックする。
    const backgroundImageFilename = getRichTextPlain(page, CATEGORY_PROP.backgroundImage).trim();
    const themeColor = getSelectColor(page, CATEGORY_PROP.themeColor);
    const order = getNumber(page, CATEGORY_PROP.order);

    const rawBlocks = await fetchBlockChildrenRecursive(token, page.id);
    const makeAnchor = makeAnchorFactory();
    const blocks = await transformBlocks(rawBlocks, makeAnchor, page.id, linkMap);

    categories.push({
      name,
      slug,
      description,
      representativeSlug: representativeSlugRaw || null,
      themeColor,
      backgroundImageFilename,
      order,
      blocks,
    });
  }

  // 並び順は「並び順」プロパティ（数値、小さい順）を正としてソートする。マスターカテゴリDBで
  // この数値を変更するだけで、サイト側の表示順がそのまま追従する。
  //
  // 過去の経緯（2026-09-08時点）: マスターカテゴリDBには当初この専用プロパティが無く、Notion
  // APIにはテーブル表示上の手動並び順を取得する手段も無いため、代わりに「代表記事（Slug）」
  // （kiji1, kiji2, …のように記事の作成順と揃えて命名する運用だった）を並び順の代用にしていた。
  // その後カテゴリ名を一括リネームした際に「代表記事（Slug）」の大半が空欄・別形式（記事ページへの
  // メンション）に変わり、この代用ロジックが機能しなくなって表示順が崩れる不具合が発生した。
  // 「並び順」を追加したことで、以後はカテゴリ側のデータ内容（代表記事欄の書き方等）に一切左右され
  // ない。「並び順」が未設定のカテゴリ（今後の新規追加時など）は、後方互換のフォールバックとして
  // 代表記事Slugの自然順 → それも無ければNotion取得順、の順に末尾へ並べる。
  const withOrder = categories.filter((c) => c.order != null);
  const withoutOrder = categories.filter((c) => c.order == null);
  withOrder.sort((a, b) => a.order - b.order);

  const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
  const withSlug = withoutOrder.filter((c) => c.representativeSlug);
  const withoutSlug = withoutOrder.filter((c) => !c.representativeSlug);
  withSlug.sort((a, b) => collator.compare(a.representativeSlug, b.representativeSlug));

  return [...withOrder, ...withSlug, ...withoutSlug];
}

/**
 * マスターサブカテゴリDB（記事DB・資料DBの「サブカテゴリ」リレーション先）を取得する（2026-10-12追加）。
 * NOTION_SUBCATEGORIES_DATABASE_ID が未設定の場合は空配列を返す（カテゴリページは全件が「その他」にまとまって表示されるだけで、ビルドは止まらない）。
 * 記事・資料・ツールは名前ではなくページIDで突き合わせる（サイト側でidと照合する）。
 */
async function fetchSubcategories(token) {
  const databaseId = process.env.NOTION_SUBCATEGORIES_DATABASE_ID;
  if (!databaseId) {
    console.warn(
      "[fetch-notion] NOTION_SUBCATEGORIES_DATABASE_ID が未設定のため、サブカテゴリは空のまま続行します。",
    );
    return [];
  }

  console.log("[fetch-notion] サブカテゴリ一覧を取得中…");
  const dataSourceId = await resolveDataSourceId(token, databaseId);
  const rawPages = await queryAllPages(token, dataSourceId, {});

  const subcategories = [];
  const usedSlugs = new Set();
  for (const page of rawPages) {
    const name = getTitleText(page, SUBCATEGORY_PROP.name);
    if (!name) continue; // 空行は無視する
    const category = await getFirstRelationName(token, page, SUBCATEGORY_PROP.category);
    if (!category) {
      console.warn(`[fetch-notion] サブカテゴリ「${name}」に親カテゴリが未設定です（どのカテゴリページにも表示されません）。`);
    }
    // アンカー用Slug。カテゴリ・タグのSlugと同じルール（半角英小文字・数字・ハイフンのみ）。
    // アンカーはページ内で一意であればよいが、ライブラリページからのリンクの分かりやすさのため全体で重複を禁止する。
    const slugRaw = getRichTextPlain(page, SUBCATEGORY_PROP.slug).trim().toLowerCase();
    let slug = null;
    if (!slugRaw) {
      console.warn(`[fetch-notion] サブカテゴリ「${name}」にSlugが未設定です（アンカーが番号になります）。`);
    } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugRaw)) {
      console.warn(`[fetch-notion] サブカテゴリ「${name}」のSlug「${slugRaw}」は使えない文字を含みます（半角英小文字・数字・ハイフンのみ）。無視します。`);
    } else if (usedSlugs.has(slugRaw)) {
      console.warn(`[fetch-notion] サブカテゴリ「${name}」のSlug「${slugRaw}」は他のサブカテゴリと重複しています。無視します。`);
    } else {
      slug = slugRaw;
      usedSlugs.add(slugRaw);
    }

    subcategories.push({
      id: page.id,
      name,
      slug,
      category,
      order: getNumber(page, SUBCATEGORY_PROP.order),
      summary: getRichTextPlain(page, SUBCATEGORY_PROP.summary).trim(),
      description: getRichTextPlain(page, SUBCATEGORY_PROP.description).trim(),
      representativePostId: getRelationIds(page, SUBCATEGORY_PROP.representativePost)[0] || null,
      representativeResourceId: getRelationIds(page, SUBCATEGORY_PROP.representativeResource)[0] || null,
      toolIds: getRelationIds(page, SUBCATEGORY_PROP.tools),
      backgroundImageFilename: getRichTextPlain(page, SUBCATEGORY_PROP.backgroundImage).trim(),
    });
  }

  // 「並び順」（小さい順）。未設定はNotion取得順のまま末尾へ。
  const withOrder = subcategories.filter((s) => s.order != null).sort((a, b) => a.order - b.order);
  const withoutOrder = subcategories.filter((s) => s.order == null);
  return [...withOrder, ...withoutOrder];
}

/**
 * マスタータグDB（記事DB・資料DBの「タグ」リレーション先）を取得する。
 * マスターカテゴリと同じ構成・同じ理由で、NOTION_TAGS_DATABASE_ID が未設定の場合は
 * タグページの解説文機能を使っていないとみなし、空配列を返す（タグ一覧・記事の取得は止めない）。
 *
 * 各タグページ本文（「説明文」プロパティより下に書かれている解説文）もブロックとして取得し、
 * タグページ下部にそのタグの解説として表示できるようにする。
 */
async function fetchTags(token, linkMap) {
  const databaseId = process.env.NOTION_TAGS_DATABASE_ID;
  if (!databaseId) {
    console.warn(
      "[fetch-notion] NOTION_TAGS_DATABASE_ID が未設定のため、タグ解説は空のまま続行します。",
    );
    return [];
  }

  console.log("[fetch-notion] タグ一覧を取得中…");
  const dataSourceId = await resolveDataSourceId(token, databaseId);
  const rawPages = await queryAllPages(token, dataSourceId, {});

  const tags = [];
  const usedSlugs = new Set();
  for (const page of rawPages) {
    const name = getTitleText(page, TAG_PROP.name) || "(無題タグ)";
    // URL用の英字Slug。半角英小文字・数字・ハイフンのみ有効（大文字は小文字に直す）。
    // 未設定・不正・重複の場合は null（従来どおりタグ名そのものがURLになる）にして警告を出す。
    const slugRaw = getRichTextPlain(page, TAG_PROP.slug).trim().toLowerCase();
    let slug = null;
    if (!slugRaw) {
      console.warn(`[fetch-notion] タグ「${name}」に英字Slugが未設定です。このタグは公開しません（タグページを作らず、記事のタグからも外します）。`);
    } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugRaw)) {
      console.warn(`[fetch-notion] タグ「${name}」のSlug「${slugRaw}」は使えない文字を含みます（半角英小文字・数字・ハイフンのみ）。無視します。`);
    } else if (usedSlugs.has(slugRaw)) {
      console.warn(`[fetch-notion] タグ「${name}」のSlug「${slugRaw}」は他のタグと重複しています。無視します。`);
    } else {
      slug = slugRaw;
      usedSlugs.add(slugRaw);
    }
    // titleタグ。末尾に「| MeerKitLab」を書いてしまっても二重にならないよう取り除く。
    const seoTitle =
      getRichTextPlain(page, TAG_PROP.seoTitle).trim().replace(/\s*[|｜]\s*(MeerKitLab|MKTG\.AX)\s*$/i, "") || null;
    if (!seoTitle) {
      console.warn(`[fetch-notion] タグ「${name}」にSEOタイトルが未設定です（仮のタイトルになります）。`);
    }
    const description = getRichTextPlain(page, TAG_PROP.description);
    const metaDescription = getRichTextPlain(page, TAG_PROP.metaDescription).trim();
    const representativeSlugRaw = resolveRepresentativeSlug(
      page,
      TAG_PROP.representativeSlug,
      linkMap,
    ).trim();

    // 代表資料（資料DBのページID）。サイト側で Resource.id と突き合わせる
    const representativeResourceId = getRelationIds(page, TAG_PROP.representativeResource)[0] || null;

    // サブカテゴリ（マスターサブカテゴリDBのページID、複数可。2026-11-07追加）。フッター手前の「関連するタグ」に使う
    const subcategoryIds = getRelationIds(page, TAG_PROP.subcategory);
    if (slug && subcategoryIds.length === 0) {
      console.warn(`[fetch-notion] タグ「${name}」にサブカテゴリが未設定です（フッター手前の「関連するタグ」に出ません）。`);
    }

    const rawBlocks = await fetchBlockChildrenRecursive(token, page.id);
    const makeAnchor = makeAnchorFactory();
    const blocks = await transformBlocks(rawBlocks, makeAnchor, page.id, linkMap);

    tags.push({
      name,
      slug,
      seoTitle,
      description,
      metaDescription,
      representativeSlug: representativeSlugRaw || null,
      representativeResourceId,
      subcategoryIds,
      blocks,
    });
  }

  return tags;
}

/**
 * 執筆者リストDB（記事DB・資料DBの「執筆者」リレーション先）を取得する。
 * マスターカテゴリ・マスタータグと同じ理由で、NOTION_AUTHORS_DATABASE_ID が未設定の場合は
 * 執筆者プロフィール機能を使っていないとみなし、空配列を返す（記事・資料の取得は止めない）。
 */
async function fetchAuthors(token) {
  const databaseId = process.env.NOTION_AUTHORS_DATABASE_ID;
  if (!databaseId) {
    console.warn(
      "[fetch-notion] NOTION_AUTHORS_DATABASE_ID が未設定のため、執筆者一覧は空のまま続行します。",
    );
    return [];
  }

  console.log("[fetch-notion] 執筆者一覧を取得中…");
  const dataSourceId = await resolveDataSourceId(token, databaseId);
  const rawPages = await queryAllPages(token, dataSourceId, {});

  const authors = [];
  for (const page of rawPages) {
    const name = getTitleText(page, AUTHOR_PROP.name) || "(無題)";
    const slug = getRichTextPlain(page, AUTHOR_PROP.slug).trim() || name;
    const title = getRichTextPlain(page, AUTHOR_PROP.title).trim();
    // 「主な経験分野」は複数行入力を想定し、改行はそのまま保持する（表示側でwhitespace-pre-line）。
    const expertise = getRichTextPlain(page, AUTHOR_PROP.expertise);
    const bio = getRichTextPlain(page, AUTHOR_PROP.bio);
    const order = getNumber(page, AUTHOR_PROP.order);

    const imageSourceUrl = getFirstFileUrl(page, AUTHOR_PROP.image);
    const image = imageSourceUrl ? await downloadImage(imageSourceUrl, `author-${page.id}`) : null;

    // 執筆者ページ（プロフィール）用。未入力の項目は空のまま（ページ側でその枠を出さない）
    const catchcopy = getRichTextPlain(page, AUTHOR_PROP.catchcopy).trim();
    const tags = getMultiSelectNames(page, AUTHOR_PROP.tags);
    const career = getRichTextPlain(page, AUTHOR_PROP.career).trim();
    const achievements = splitBulletLines(getRichTextPlain(page, AUTHOR_PROP.achievements));
    const policyHeading = getRichTextPlain(page, AUTHOR_PROP.policyHeading).trim();
    const policies = [
      [AUTHOR_PROP.policy1Title, AUTHOR_PROP.policy1Body],
      [AUTHOR_PROP.policy2Title, AUTHOR_PROP.policy2Body],
    ]
      .map(([t, b]) => ({ title: getRichTextPlain(page, t).trim(), body: getRichTextPlain(page, b).trim() }))
      .filter((p) => p.title || p.body);
    const message = getRichTextPlain(page, AUTHOR_PROP.message).trim();

    authors.push({ name, slug, title, expertise, bio, image, order, catchcopy, tags, career, achievements, policyHeading, policies, message });
  }

  // 表示順は「並び順」プロパティ（数値、小さい順）を正としてソートする。マスターカテゴリDBと同じ理由
  // （Notion APIには手動並び順を取得する手段が無いため）。未設定の執筆者はNotion取得順のまま末尾に回す。
  const withOrder = authors.filter((a) => a.order != null);
  const withoutOrder = authors.filter((a) => a.order == null);
  withOrder.sort((a, b) => a.order - b.order);

  return [...withOrder, ...withoutOrder];
}

async function main() {
  const token = process.env.NOTION_TOKEN;
  const databaseId = process.env.NOTION_DATABASE_ID;

  if (!token || !databaseId) {
    await writeEmptyCache(
      "NOTION_TOKEN または NOTION_DATABASE_ID が設定されていません（.env / GitHub Secrets を確認してください）。",
    );
    return;
  }

  console.log("[fetch-notion] データソースIDを取得中…");
  const dataSourceId = await resolveDataSourceId(token, databaseId);

  console.log("[fetch-notion] 記事の一覧を取得中…");
  // 「公開」プロパティは元がチェックボックスで、型変換の選び方次第で「セレクト」「ステータス」
  // どちらの型にもなりうる（Notion側のフィルター指定にどちらの型キーを使うべきか確定できない）。
  // 記事数が少ないサイト規模なので、全件取得してJS側でステータス判定する方式に統一する。
  let allPages;
  try {
    allPages = await queryAllPages(token, dataSourceId, {
      sorts: [{ property: PROP.publishedAt, direction: "descending" }],
    });
  } catch (err) {
    console.warn(`[fetch-notion] ソート付きの取得に失敗しました: ${err.message}`);
    console.warn("[fetch-notion] ソートなしで全件取得します…");
    allPages = await queryAllPages(token, dataSourceId, {});
  }
  const rawPages = allPages.filter((p) => {
    if (DEMO_ONLY) return p.properties?.[DEMO_PROP]?.checkbox === true;
    const status = getStatusOrSelectName(p, PROP.status);
    if (status !== POST_STATUS.published && status !== POST_STATUS.editing) return false;
    // 予約公開：公開日が未来の記事は、その日時になるまで出さない
    if (isScheduledForFuture(p, PROP.publishedAt)) {
      console.log(`  - ${getTitleText(p, PROP.title) || "(無題)"}（予約公開：${getDateISO(p, PROP.publishedAt)} に公開）`);
      return false;
    }
    return true;
  });

  console.log(`[fetch-notion] 全${allPages.length}件中${rawPages.length}件が公開対象です。`);

  // 「公開後の編集中」記事は、Notion側の最新の下書きではなく前回公開時点の内容をそのまま使う。
  // そのための「前回の完成品」スナップショットを読み込む（GitHub Actionsのキャッシュで復元される想定。
  // 復元されていない場合＝初回や初めて編集中ステータスを使う記事は、公開履歴が無いものとして扱う）。
  let previousPostsById = new Map();
  try {
    const raw = await fs.readFile(SNAPSHOT_FILE, "utf-8");
    const previous = JSON.parse(raw);
    previousPostsById = new Map((previous.posts || []).map((p) => [p.id, p]));
    console.log(`[fetch-notion] 前回公開時点のスナップショットを${previousPostsById.size}件読み込みました。`);
  } catch {
    console.log("[fetch-notion] 前回公開時点のスナップショットが見つかりません（初回、または復元されていません）。");
  }

  // 本文中で「@」から他の記事・資料ページをメンションしてリンクを貼れるようにするための
  // NotionページID → サイト内URL のマップ。カテゴリ・記事のブロック変換より先に作っておく必要がある。
  console.log("[fetch-notion] 記事間リンク用のマップを作成中…");
  const linkMap = await buildNotionLinkMap(token);

  // 自動生成サムネイルの背景をカテゴリ名から引けるように、記事処理より先にカテゴリ一覧を取得しておく。
  const categories = await fetchCategories(token, linkMap);
  const subcategories = await fetchSubcategories(token);
  const tags = await fetchTags(token, linkMap);
  const authors = await fetchAuthors(token);
  // カテゴリの「背景画像ファイル名」「テーマカラー」はサムネイルに使わない（2026-10-12〜、サブカテゴリ単位に変更）。
  // 自動生成サムネイルの背景は、サブカテゴリ単位（2026-10-12〜）。「背景画像ファイル名」があればその画像、
  // 無ければ「並び順」が奇数のサブカテゴリは黒、偶数は白にする（並び順が未設定なら、親カテゴリ内の並びで数える）。
  const subcategoryById = new Map(subcategories.map((s) => [s.id, s]));
  const subcategoryBackgroundMap = new Map();
  for (const s of subcategories) {
    const dataUri = await resolveCategoryBackgroundDataUri(s.backgroundImageFilename);
    const position = s.order ?? subcategories.filter((x) => x.category === s.category).indexOf(s) + 1;
    subcategoryBackgroundMap.set(s.id, { dataUri, colorKey: position % 2 === 0 ? "white" : "black" });
  }
  // 記事のカテゴリは、サブカテゴリの親カテゴリから決める（重複なし・サブカテゴリの指定順）。
  // 記事DBに旧「カテゴリ」プロパティが残っていれば、移行期間の保険としてそれも足す（削除済みなら何もしない）。
  const categoriesFromSubcategories = (subcategoryIds) =>
    subcategoryIds.map((id) => subcategoryById.get(id)?.category).filter(Boolean);
  const unique = (names) => [...new Set(names)];

  const posts = [];
  for (const page of rawPages) {
    const title = getTitleText(page, PROP.title) || "(無題)";
    const status = getStatusOrSelectName(page, PROP.status);

    // rawPages は既にステータスで絞り込み済みだが、念のための二重チェック
    // （未設定・想定外の値は「未公開」と同じ扱いにして、意図せず公開されないようにする）。
    if (!DEMO_ONLY && status !== POST_STATUS.published && status !== POST_STATUS.editing) {
      console.log(`  - ${title}（ステータスが「${status || "未設定"}」のためスキップ）`);
      continue;
    }

    // 「公開後の編集中」は、Notionの最新の下書きを一切見ずに前回公開時点のものをそのまま使い回す
    // （画像ダウンロードやブロック変換もスキップする）。編集中に半端な内容が公開されるのを防ぐため。
    if (!DEMO_ONLY && status === POST_STATUS.editing) {
      const previousPost = previousPostsById.get(page.id);
      if (previousPost) {
        console.log(`  - ${title}（編集中のため前回公開時点の内容を維持）`);
        // サブカテゴリ（表示場所の分類）だけは、編集中でもNotionの現在の値を反映する。
        // 2026-10-12のサブカテゴリ導入前のスナップショットにはこの値が無いため、編集中の記事が「その他」に落ちないようにする目的。
        const subcategoryIds = getRelationIds(page, PROP.subcategory);
        const categories = unique([...categoriesFromSubcategories(subcategoryIds), ...(previousPost.categories || [])]);
        // 課題・施策（2026-12-17〜の分類）も、編集中でもNotionの現在の値を反映する
        const issues = getMultiSelectNames(page, PROP.issues);
        const measures = getMeasureNames(page, PROP);
        posts.push({ ...previousPost, subcategoryIds, categories, category: categories[0] || null, issues, measures });
      } else {
        console.warn(
          `  - ${title}（ステータスが「${POST_STATUS.editing}」ですが公開履歴が無いためスキップします。一度「${POST_STATUS.published}」にしてから編集中にしてください）`,
        );
      }
      continue;
    }

    if (!DEMO_ONLY) console.log(`  - ${title}`);

    const slug = resolveSlug(getRichTextPlain(page, PROP.slug), page.id, title);
    // タグ・カテゴリは「マスタータグ」「マスターカテゴリ」DBとのリレーションプロパティ。
    // 値には関連ページのIDしか入っていないため、関連ページを取得して名前に解決する。
    const tags = await getRelationNames(token, page, PROP.tags);
    // カテゴリは複数選択可のリレーション。全件を categories に保持しつつ、
    // 単一バッジ表示用に先頭1件を category としても残す。
    // サブカテゴリは名前に解決せず、マスターサブカテゴリDBのページIDのまま持つ（複数選択可）。
    const subcategoryIds = getRelationIds(page, PROP.subcategory);
    const legacyCategories = await getRelationNames(token, page, PROP.category);
    const categories = unique([...categoriesFromSubcategories(subcategoryIds), ...legacyCategories]);
    const category = categories[0] || null;
    // 課題・施策（どちらもマルチセレクト）。2026-12-17〜の分類
    const issues = getMultiSelectNames(page, PROP.issues);
    const measures = getMeasureNames(page, PROP);
    // 執筆者は「執筆者リスト」DBとのリレーション（単一選択想定）。複数選択されていても先頭1件だけを使う。
    const author = await getFirstRelationName(token, page, PROP.author);
    const publishedAt = getDateISO(page, PROP.publishedAt) || page.created_time;
    const updatedAt = getDateISO(page, PROP.updatedAt) || page.last_edited_time;
    // 「この記事でわかること」は本文（Notionのページ本文）に書く。記事DBの「記事の要点」プロパティは使わない（2026-11-05〜）。
    // 「CTA資料」は資料DBとのリレーション（単一選択想定）。名前ではなくページIDを保持し、
    // 記事ページ側で資料キャッシュ（resources.json）のidと突き合わせて表紙・説明文を引く。
    // 未設定なら null（CTAを表示しない）。
    const ctaResourceProp = page.properties?.[CTA_RESOURCE_PROP];
    const ctaResourceId =
      ctaResourceProp?.type === "relation" ? ctaResourceProp.relation?.[0]?.id ?? null : null;
    // 「CTAツール」も同様に、ページIDだけを保持する。未設定なら null（ツールCTAを表示しない）。
    const ctaToolProp = page.properties?.[CTA_TOOL_PROP];
    if (!ctaToolProp && !warnedMissingCtaToolProp) {
      warnedMissingCtaToolProp = true;
      console.warn(`  [notion] 警告: 記事DBに「${CTA_TOOL_PROP}」プロパティが見つかりません。プロパティ名（完全一致）を確認してください。`);
    }
    const ctaToolId = ctaToolProp?.type === "relation" ? ctaToolProp.relation?.[0]?.id ?? null : null;

    // サムネイル（記事のファーストビュー・一覧カード）は全記事、自動生成に統一する（2026-10-12〜）。
    // 記事DBの「サムネイル画像」プロパティは使わない。
    // 背景 = 最初のサブカテゴリの「背景画像ファイル名」（public/images/category-backgrounds/ のSVG等）。
    //        未設定なら、サブカテゴリの並び順が奇数は黒・偶数は白の無地。サブカテゴリ自体が無い記事は既定のグレー。
    // 文字 = ①「サムネ用サブタイトル」（小）＋②「サムネ用タイトル」（大。空欄なら記事タイトル）を左側に配置。
    const thumbnailTitle = getRichTextPlain(page, PROP.thumbnailTitle).trim() || title;
    const thumbnailSubtitle = getRichTextPlain(page, PROP.thumbnailSubtitle).trim();
    const background =
      subcategoryIds.map((id) => subcategoryBackgroundMap.get(id)).find(Boolean) || { dataUri: null, colorKey: "default" };
    const thumbnail = await generateFallbackThumbnail(page.id, background, thumbnailTitle, thumbnailSubtitle);
    // OGP・構造化データ用のPNG版（サムネイルと同じ絵柄）。作れなかったら null
    const ogImage = await thumbnailPngPath(thumbnail);
    // 記事ページの最初の画面に出す横長のアイキャッチ（2026-11-16〜）。一覧カード・OGPは thumbnail を使う。
    const banner = await generateArticleBanner(page.id, background, thumbnailTitle, thumbnailSubtitle);

    const rawBlocks = await fetchBlockChildrenRecursive(token, page.id);
    const makeAnchor = makeAnchorFactory();
    const blocks = removeArticleSummaryCallouts(await transformBlocks(rawBlocks, makeAnchor, page.id, linkMap));

    // 本文中のタグ名の自動リンクは、ここではなく記事ページの描画時（src/lib/tagKeywordLinks.ts）で行う。
    // （全タグが対象・タグごとに初出1箇所・英字SlugのURL・「公開後の編集中」の記事にも適用するため）

    const description = getRichTextPlain(page, PROP.description).trim() || extractExcerpt(blocks);

    posts.push({
      id: page.id,
      slug,
      title,
      description,
      tags,
      category,
      categories,
      subcategoryIds,
      issues,
      measures,
      author,
      ctaResourceId,
      ctaToolId,
      publishedAt,
      updatedAt,
      thumbnail,
      banner,
      ogImage,
      cardTitle: getRichTextPlain(page, PROP.thumbnailTitle).trim(),
      cardSubtitle: thumbnailSubtitle,
      conclusion: getRichTextPlain(page, "結論").trim(),
      ctaPlaces: getMultiSelectNames(page, "CTAの表示"),
      blocks,
    });
  }

  // スラッグの重複チェック（重複していると同じURLに2記事が衝突してビルドが壊れるため）
  const slugCounts = new Map();
  for (const p of posts) slugCounts.set(p.slug, (slugCounts.get(p.slug) || 0) + 1);
  for (const [slug, count] of slugCounts) {
    if (count > 1) {
      console.warn(
        `[fetch-notion] 警告: スラッグ "${slug}" が${count}件の記事で重複しています。Notion側で「スラッグ」を見直してください。`,
      );
    }
  }

  await fs.mkdir(CACHE_DIR, { recursive: true });
  const output = { generatedAt: new Date().toISOString(), posts, categories, subcategories, tags, authors };
  await fs.writeFile(CACHE_FILE, JSON.stringify(output, null, 2));

  // 今回の結果を「次回、編集中の記事が参照する前回公開時点のスナップショット」として保存する。
  // GitHub Actions側がこのファイルをキャッシュに保存し、次回のビルド開始時に復元する。
  await fs.writeFile(SNAPSHOT_FILE, JSON.stringify(output, null, 2));

  console.log(
    `[fetch-notion] 完了: 記事${posts.length}件・カテゴリ${categories.length}件・サブカテゴリ${subcategories.length}件・タグ${tags.length}件・執筆者${authors.length}件を .notion-cache/posts.json に書き出しました。`,
  );
}

main().catch((err) => {
  console.error("\n[fetch-notion] エラーが発生しました。ビルドを中止します:");
  console.error(err);
  // ここで空データにフォールバックしてビルドを続けてしまうと、Notion側の一時的な不調で
  // 「記事が0件の空サイト」を本番に上書きデプロイしてしまう危険がある。
  // それよりは今回のデプロイを止めて、前回公開したサイトをそのまま残すほうが安全なため、
  // 環境変数が未設定の場合（開発者がNotionなしでUI確認したいケース）以外は失敗させる。
  process.exit(1);
});
