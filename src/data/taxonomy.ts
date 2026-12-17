// 記事・資料の分類（2026-12-17〜）。課題6つと施策8つ。
// name はNotionの選択肢名と完全一致させること（記事DB・資料DBの「課題」、マスタークラスターの「施策」）。
// slug はURLのクエリ（/lab?issue=…&measure=…）に使う。一度公開したら変えない。
// 並び順は、この配列の順番がそのままサイトの表示順になる。

export interface TaxonomyItem {
  slug: string;
  name: string;
}

/** 課題（読者の困りごと）。記事・資料ごとに複数 */
export const ISSUES: TaxonomyItem[] = [
  { slug: "leads", name: "集客・問い合わせが増えない" },
  { slug: "where-to-start", name: "何から手をつければいいか分からない" },
  { slug: "numbers", name: "数字を見ても改善策が分からない" },
  { slug: "fit", name: "自社に合った方法が分からない" },
  { slug: "time", name: "Web業務に手が回らない" },
  { slug: "confidence", name: "自分の判断に自信が持てない" },
];

/** 施策（業務クラスターから自動で決まる）。記事・資料ごとに1つ（複数もあり） */
export const MEASURES: TaxonomyItem[] = [
  { slug: "website", name: "Webサイト運用・管理" },
  { slug: "email", name: "メール配信・管理" },
  { slug: "sales", name: "営業・販促" },
  { slug: "efficiency", name: "業務効率化・社内共有" },
  { slug: "planning", name: "計画・予算" },
  { slug: "customer", name: "顧客対応・管理" },
  { slug: "acquisition", name: "集客・認知拡大" },
  { slug: "analysis", name: "分析・改善" },
];

const issueBySlug = new Map(ISSUES.map((i) => [i.slug, i]));
const measureBySlug = new Map(MEASURES.map((m) => [m.slug, m]));
const issueByName = new Map(ISSUES.map((i) => [i.name, i]));
const measureByName = new Map(MEASURES.map((m) => [m.name, m]));

export const getIssueBySlug = (slug: string) => issueBySlug.get(slug) ?? null;
export const getMeasureBySlug = (slug: string) => measureBySlug.get(slug) ?? null;

/** Notionの名前 → slug。この一覧にない名前（選択肢を足したのにここを直していない等）は外す */
export function issueSlugs(names: string[] = []): string[] {
  return ISSUES.filter((i) => names.includes(i.name)).map((i) => i.slug);
}
export function measureSlugs(names: string[] = []): string[] {
  return MEASURES.filter((m) => names.includes(m.name)).map((m) => m.slug);
}
export function knownIssues(names: string[] = []): TaxonomyItem[] {
  return names.map((n) => issueByName.get(n)).filter((i): i is TaxonomyItem => !!i);
}
export function knownMeasures(names: string[] = []): TaxonomyItem[] {
  return names.map((n) => measureByName.get(n)).filter((m): m is TaxonomyItem => !!m);
}

/** Labトップの絞り込みURL */
export function labFilterHref(opts: { issue?: string; measure?: string; type?: "post" | "resource" } = {}): string {
  const params = new URLSearchParams();
  if (opts.type) params.set("type", opts.type);
  if (opts.issue) params.set("issue", opts.issue);
  if (opts.measure) params.set("measure", opts.measure);
  const q = params.toString();
  return q ? `/lab?${q}` : "/lab";
}
