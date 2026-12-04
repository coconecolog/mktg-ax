import fs from "node:fs";
import path from "node:path";
import { toRouteSlug } from "./routeSlug";
import type { Author, BlockNode, Category, Post, PostsCache, Subcategory, Tag, TocItem } from "./types";

const CACHE_PATH = path.resolve(process.cwd(), ".notion-cache/posts.json");

function loadCache(): PostsCache {
  try {
    const raw = fs.readFileSync(CACHE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as PostsCache;
    // categories(記事の複数カテゴリ配列)・カテゴリ一覧・カテゴリ本文(blocks)は後から追加したフィールドなので、
    // 古いキャッシュ（未生成のもの）にも耐えるようにする
    const posts = (parsed.posts || []).map((p) => ({
      ...p,
      categories: p.categories || (p.category ? [p.category] : []),
      author: p.author ?? null,
      // 「公開後の編集中」スナップショットなど、このフィールドが無い古いデータにも耐える
      ctaResourceId: p.ctaResourceId ?? null,
      ctaToolId: p.ctaToolId ?? null,
      // サブカテゴリ（2026-10-12追加）
      subcategoryIds: p.subcategoryIds || [],
    }));
    // カテゴリの英字Slug（2026-09-25追加）も、古いキャッシュ（未生成のもの）に耐えるようにする
    const categories = (parsed.categories || []).map((c) => ({ ...c, blocks: c.blocks || [], slug: c.slug ?? null }));
    // タグ一覧(マスタータグDBの解説文・本文)も後から追加したフィールドなので、古いキャッシュにも耐えるようにする
    const tags = (parsed.tags || []).map((t) => ({
      ...t,
      blocks: t.blocks || [],
      slug: t.slug ?? null,
      seoTitle: t.seoTitle ?? null,
      representativeResourceId: t.representativeResourceId ?? null,
      subcategoryIds: t.subcategoryIds ?? [],
    }));
    // 執筆者一覧（執筆者リストDB）も後から追加したフィールドなので、古いキャッシュにも耐えるようにする
    const authors = (parsed.authors || []).map((a) => ({
      ...a,
      slug: a.slug || a.name,
      catchcopy: a.catchcopy ?? "",
      tags: a.tags ?? [],
      career: a.career ?? "",
      achievements: a.achievements ?? [],
      policyHeading: a.policyHeading ?? "",
      policies: a.policies ?? [],
      message: a.message ?? "",
    }));
    // サブカテゴリ一覧（マスターサブカテゴリDB。2026-10-12追加）も、古いキャッシュに耐えるようにする
    const subcategories = (parsed.subcategories || []).map((s) => ({ ...s, toolIds: s.toolIds || [] }));
    return { ...parsed, posts, categories, subcategories, tags, authors };
  } catch {
    console.warn(
      "[posts] .notion-cache/posts.json が見つかりません。先に `npm run fetch-notion` を実行してください。空のデータで続行します。",
    );
    return { generatedAt: new Date().toISOString(), posts: [], categories: [], subcategories: [], tags: [], authors: [] };
  }
}

const cache = hideTagsWithoutSlug(loadCache());

/**
 * 2026-11-06：マスタータグDBの英字Slugが空のタグは公開しない（日本語のURLのタグページを二度と作らないため）。
 * 記事のタグからも外すので、タグページ・タグ一覧・記事のタグ表示・本文の自動リンクのどれにも出ない。
 * マスタータグDBが読めていない環境（キャッシュにタグが0件）では、全タグが消えないよう何もしない。
 * 資料のタグは resources.ts で同じく isPublishedTag() を通す。
 */
function hideTagsWithoutSlug(data: PostsCache): PostsCache {
  if (data.tags.length === 0) return data;
  const published = new Set(data.tags.filter((t) => t.slug).map((t) => t.name));
  const hidden = new Set<string>();
  const posts = data.posts.map((p) => ({
    ...p,
    tags: p.tags.filter((t) => {
      if (published.has(t)) return true;
      hidden.add(t);
      return false;
    }),
  }));
  if (hidden.size > 0) {
    console.warn(`[posts] 英字Slugが空のタグは公開しません（マスタータグDBにSlugを入れると公開されます）: ${[...hidden].join("、")}`);
  }
  return { ...data, posts };
}

/** タグを公開してよいか（マスタータグDBに英字Slugがある）。マスタータグDBが読めていない環境では常にtrue。 */
export function isPublishedTag(name: string): boolean {
  if (cache.tags.length === 0) return true;
  return !!cache.tags.find((t) => t.name === name)?.slug;
}

/** 公開日の新しい順にソートされた全記事 */
export function getAllPosts(): Post[] {
  return [...cache.posts].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );
}

export function getPostBySlug(slug: string): Post | undefined {
  return cache.posts.find((p) => p.slug === slug);
}

export function getAllTags(): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const post of cache.posts) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

export function getPostsByTag(tag: string): Post[] {
  return getAllPosts().filter((p) => p.tags.includes(tag));
}

/** マスタータグDBに登録されているタグ1件分（説明文・本文ブロック）。未登録のタグ名ならundefined。 */
export function getTagByName(name: string): Tag | undefined {
  return cache.tags.find((t) => t.name === name);
}

/**
 * タグページのURL用セグメント。マスタータグDBの「Slug」（英字）があればそれを、無ければ従来どおりタグ名を使う。
 * getStaticPaths の params と、リンク生成（getTagPath）の両方で必ずこの関数を通すこと。
 */
export function getTagSlug(name: string): string {
  return getTagByName(name)?.slug || toRouteSlug(name);
}

/** タグページのパス（先頭スラッシュ付き・末尾スラッシュなし）。例: /lab/tag/roi */
export function getTagPath(name: string): string {
  return `/lab/tag/${encodeURIComponent(getTagSlug(name))}`;
}

/** マスターカテゴリDBの全カテゴリ（Notion側の並び順のまま）。 */
export function getAllCategories(): Category[] {
  return cache.categories;
}

export function getCategoryByName(name: string): Category | undefined {
  return cache.categories.find((c) => c.name === name);
}

/**
 * カテゴリページのURL用セグメント。マスターカテゴリDBの「Slug」（英字）があればそれを、無ければ従来どおりカテゴリ名を使う。
 * getStaticPaths の params と、リンク生成（getCategoryPath）の両方で必ずこの関数を通すこと。
 */
export function getCategorySlug(name: string): string {
  return getCategoryByName(name)?.slug || toRouteSlug(name);
}

/** カテゴリページのパス（先頭スラッシュ付き・末尾スラッシュなし）。例: /lab/category/strategy */
export function getCategoryPath(name: string): string {
  return `/lab/category/${encodeURIComponent(getCategorySlug(name))}`;
}

/** マスターサブカテゴリDBの全サブカテゴリ（「並び順」の小さい順）。 */
export function getAllSubcategories(): Subcategory[] {
  return cache.subcategories || [];
}

/** 指定カテゴリを親に持つサブカテゴリ（「並び順」の小さい順）。 */
export function getSubcategoriesByCategory(categoryName: string): Subcategory[] {
  return getAllSubcategories().filter((s) => s.category === categoryName);
}

/**
 * カテゴリページ内での、サブカテゴリのアンカー名（# は含まない）。
 * 「Slug」があればそれを、無ければ親カテゴリ内の並び順から sub-01, sub-02 … を使う。
 */
export function getSubcategoryAnchor(sub: Subcategory): string {
  if (sub.slug) return sub.slug;
  const siblings = sub.category ? getSubcategoriesByCategory(sub.category) : [sub];
  const index = siblings.findIndex((s) => s.id === sub.id);
  return `sub-${String(index + 1).padStart(2, "0")}`;
}

/** サブカテゴリへのリンク（親カテゴリページ＋アンカー）。親カテゴリ未設定ならnull。 */
export function getSubcategoryPath(sub: Subcategory): string | null {
  if (!sub.category) return null;
  return `${getCategoryPath(sub.category)}#${getSubcategoryAnchor(sub)}`;
}

/** 指定カテゴリに属する記事（記事側の「カテゴリ」リレーションは複数選択可なので、いずれか1つでも一致すれば対象）。 */
export function getPostsByCategory(name: string): Post[] {
  return getAllPosts().filter((p) => p.categories.includes(name));
}

/** カテゴリページの「関連するテーマ・キーワード」用に、そのカテゴリの記事に付いているタグだけを集計する。 */
export function getCategoryTags(name: string): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const post of getPostsByCategory(name)) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tagName, count]) => ({ name: tagName, count }))
    .sort((a, b) => b.count - a.count);
}

/** 執筆者リストDBの全執筆者（Notion側の並び順のまま）。 */
export function getAllAuthors(): Author[] {
  return cache.authors;
}

export function getAuthorByName(name: string): Author | undefined {
  return cache.authors.find((a) => a.name === name);
}

/** 執筆者ページのパス（/authors/{スラッグ}）。執筆者リストDBに無い名前は、名前をそのまま使う。 */
export function getAuthorPath(name: string): string {
  const slug = getAuthorByName(name)?.slug || name;
  return `/authors/${encodeURIComponent(toRouteSlug(slug))}`;
}

/** 指定執筆者が書いた記事（公開日の新しい順）。 */
export function getPostsByAuthor(name: string): Post[] {
  return getAllPosts().filter((p) => p.author === name);
}

/** 執筆者ページのプロフィールカードに出すピル用。その執筆者の最新記事から、タグを重複なく最大limit件集める。 */
export function getAuthorRecentTags(name: string, limit: number): string[] {
  const tags: string[] = [];
  for (const post of getPostsByAuthor(name)) {
    for (const tag of post.tags) {
      if (!tags.includes(tag)) tags.push(tag);
      if (tags.length >= limit) return tags;
    }
  }
  return tags;
}

/**
 * 人気記事（上位N件）。
 * TODO: Google Analyticsとの連携が済み次第、閲覧数ベースのランキングに差し替える。
 * 現在は連携準備が整うまでの仮実装として、公開日の新しい順で代用している。
 */
export function getPopularPosts(limit: number): Post[] {
  return getAllPosts().slice(0, limit);
}

/**
 * 見出し2・見出し3から目次を組み立てる（H3はH2の下にネスト）。
 * 見出し1・見出し4は目次に含めない（仕様どおり）。
 * column_list / column の中身は透過的にたどるが、toggle/callout/quoteの中は目次に含めない。
 */
export function buildToc(blocks: BlockNode[]): TocItem[] {
  const toc: TocItem[] = [];
  let currentH2: TocItem | null = null;

  function walk(nodes: BlockNode[]) {
    for (const node of nodes) {
      if (node.type === "heading_2" && node.anchor) {
        currentH2 = {
          anchor: node.anchor,
          text: (node.richText || []).map((r) => r.text).join(""),
          level: 2,
          children: [],
        };
        toc.push(currentH2);
      } else if (node.type === "heading_3" && node.anchor) {
        const item: TocItem = {
          anchor: node.anchor,
          text: (node.richText || []).map((r) => r.text).join(""),
          level: 3,
          children: [],
        };
        if (currentH2) currentH2.children.push(item);
        else toc.push(item);
      } else if (node.type === "column_list" || node.type === "column") {
        if (node.children) walk(node.children);
      }
    }
  }

  walk(blocks);
  return toc;
}

export const CACHE_GENERATED_AT = cache.generatedAt;
export const CACHE_ERROR = cache.error;
