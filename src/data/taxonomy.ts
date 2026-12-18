// 記事・資料の分類（2026-12-17〜）。課題6つと施策14個（A〜Fの6グループ、2026-12-18〜）。
// name はNotionの選択肢名と完全一致させること（記事DB・資料DBの「課題」、マスタークラスターの「施策」）。
// slug はURLのクエリ（/lab?issue=…&measure=…）に使う。一度公開したら変えない。
//   （2026-12-17 施策を8つ→11個に作り直したときだけ、施策のslugを入れ替えた）
// 並び順は、この配列の順番がそのままサイトの表示順になる。

export interface TaxonomyItem {
  slug: string;
  name: string;
}

export interface MeasureItem extends TaxonomyItem {
  /** MEASURE_GROUPS の key */
  group: string;
}

/** 施策のグループ。Labの絞り込みでは、この順に列（スマホは段）で並べる */
export const MEASURE_GROUPS: { key: string; name: string }[] = [
  { key: "A", name: "戦略・計画" },
  { key: "B", name: "Webサイト・コンテンツ" },
  { key: "C", name: "集客・リード獲得" },
  { key: "D", name: "育成・商談化" },
  { key: "E", name: "顧客データ・分析" },
  { key: "F", name: "組織・連携" },
];

/** 課題（読者の困りごと）。記事・資料ごとに複数 */
export const ISSUES: TaxonomyItem[] = [
  { slug: "leads", name: "集客・問い合わせが増えない" },
  { slug: "where-to-start", name: "何から手をつければいいか分からない" },
  { slug: "numbers", name: "数字を見ても改善策が分からない" },
  { slug: "fit", name: "自社に合った方法が分からない" },
  { slug: "time", name: "Web業務に手が回らない" },
  { slug: "confidence", name: "自分の判断に自信が持てない" },
];

/** 施策（記事はNotionで選ぶ。資料は業務クラスターから自動で決まる）。記事・資料ごとに1つ（複数もあり） */
export const MEASURES: MeasureItem[] = [
  { slug: "strategy", name: "戦略・フレームワーク", group: "A" },
  { slug: "kpi-budget", name: "KPI・予算", group: "A" },
  { slug: "website", name: "サイト運用", group: "B" },
  { slug: "content", name: "コンテンツ制作", group: "B" },
  { slug: "seo", name: "SEO・AI検索対策", group: "C" },
  { slug: "sns", name: "SNS運用", group: "C" },
  { slug: "lead-gen", name: "リード獲得", group: "C" },
  { slug: "email", name: "メール・MA", group: "D" },
  { slug: "events", name: "展示会・イベント", group: "D" },
  { slug: "crm", name: "CRM・顧客管理", group: "E" },
  { slug: "analysis", name: "アクセス解析", group: "E" },
  { slug: "org-sales", name: "組織・営業連携", group: "F" },
  { slug: "team", name: "人材育成", group: "F" },
  { slug: "outsourcing", name: "外注・パートナー", group: "F" },
];

/** 2026-12-18より前の施策名 → 今の施策名。Notionの振り分けを切り替える間も表示が消えないようにする */
const OLD_MEASURE_NAMES: Record<string, string> = {
  SNS: "SNS運用",
  "CRM・営業連携": "CRM・顧客管理",
  "組織・人材育成": "人材育成",
};
const currentMeasureNames = (names: string[]) => [...new Set(names.map((n) => OLD_MEASURE_NAMES[n] ?? n))];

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
  const current = currentMeasureNames(names);
  return MEASURES.filter((m) => current.includes(m.name)).map((m) => m.slug);
}
export function knownIssues(names: string[] = []): TaxonomyItem[] {
  return names.map((n) => issueByName.get(n)).filter((i): i is TaxonomyItem => !!i);
}
export function knownMeasures(names: string[] = []): TaxonomyItem[] {
  return currentMeasureNames(names).map((n) => measureByName.get(n)).filter((m): m is TaxonomyItem => !!m);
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
