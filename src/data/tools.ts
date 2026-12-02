// 無料ツールの文言（名前・説明など）。/tools ページ・llms.txt で使う。
// ツールを増やす・文言を変えるときは、このファイルを編集する（Notionのツールは参照しない）。
// アイコンは lucide（https://lucide.dev）の線画。ICONS に同じ形式で追加すれば使える。
// 2026-12-02：Kit（予算作成Kit・予算案診断Kit・KPI管理表作成Kit・KPI妥当性診断Kit・施策効果診断Kit・SEO月次分析Kit）と、
//   ROAS/CACシミュレーター・広告宣伝費ベンチマーク診断を廃止。旧URLは public/_redirects で /tools へ転送。

// lucide アイコンの中身（<svg> の内側）。
export const ICONS: Record<string, string> = {
  "chart-no-axes-combined":
    '<path d="M12 16v5"/><path d="M16 14.639V21"/><path d="M20 10.656V21"/><path d="m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15"/><path d="M4 18.463V21"/><path d="M8 14.656V21"/>',
  "scan-search":
    '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/><path d="m16 16-1.9-1.9"/>',
  "file-chart-column":
    '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M8 18v-1"/><path d="M12 18v-6"/><path d="M16 18v-3"/>',
  "file-search":
    '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><circle cx="11.5" cy="14.5" r="2.5"/><path d="M13.3 16.3 15 18"/>',
  "file-text":
    '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  sheet:
    '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><line x1="3" x2="21" y1="9" y2="9"/><line x1="3" x2="21" y1="15" y2="15"/><line x1="9" x2="9" y1="9" y2="21"/><line x1="15" x2="15" y1="9" y2="21"/>',
  "list-checks":
    '<path d="M13 5h8"/><path d="M13 12h8"/><path d="M13 19h8"/><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/>',
  calculator:
    '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
  scale:
    '<path d="M12 3v18"/><path d="m19 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1"/><path d="m5 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M7 21h10"/>',
  "chart-bar-big":
    '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><rect x="7" y="13" width="9" height="4" rx="1"/><rect x="7" y="5" width="12" height="4" rx="1"/>',
  "clipboard-check":
    '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  "arrow-right": '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  "chart-spline": '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M7 16c.5-2 1.5-7 4-7 2 0 2 3 4.5 3 2.5 0 4.5-5 5-7"/>',
};

// 記事ページ右カラム・カテゴリページ・資料のサンクスページで使っていたKitの型。
// Kitは廃止したので KIT_GROUPS・MAIN_KITS は空。新しいツールを関連として出すときに作り直す。
export type KitResource = {
  before: string;
  label: string;
  after: string;
  href: string | null;
};

export type Kit = {
  kind: "create" | "check";
  icon: string;
  situation: string;
  description: string;
  name: string;
  button: string;
  href: string;
  resource: KitResource | null;
};

export type KitGroup = {
  title: string;
  note: string;
  kits: Kit[];
};

export const KIT_GROUPS: KitGroup[] = [];
export const MAIN_KITS: { href: string }[] = [];

/** カテゴリページの「このカテゴリで使えるKit」。Kit廃止で常に空。 */
export function getKitsForCategory(_categoryName: string): Kit[] {
  return [];
}

// /tools に並べる無料ツール。
export const OTHER_TOOLS = [
  {
    icon: "clipboard-check",
    category: "MAツール",
    title: "MAツール選定チェック",
    description: "リードと体制、受注1件の粗利から、MAを入れてよいか、合う製品と出せる費用の上限を出します。",
    href: "/tools/ma-selection",
  },
  {
    icon: "list-checks",
    category: "SEO・AI検索",
    title: "簡易SEO・AEO・AIO診断チェックリスト",
    description: "全15項目を自分でチェック。SEO・AI検索への対応状況を簡易診断します。",
    href: "/tools/seo-aeo-aio-check",
  },
  {
    icon: "scale",
    category: "体制・コスト",
    title: "内製 vs 外注 コスト比較シミュレーター",
    description: "新規採用と、代理店・フリーランスへの外注。累計コストを比較します。",
    href: "/tools/inhouse-vs-outsource",
  },
] as const;
