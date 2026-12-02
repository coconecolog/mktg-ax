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

// /tools とトップの「無料ツール」に並べるツール（2026-12-02：Figmaのモックで情報を追加）。
// ・titleLines は /tools の見出し（配列の要素ごとに改行）。title は1行の正式名（トップ・llms.txt・構造化データ）
// ・inputs は「入力・チェックすること」（要素ごとに改行）、outcomes は「わかること」
// ・related は カード下の「あわせて使う資料／あわせて読む」
// ・home はトップのカード（問いかけ・短い名前・短い説明）
// ・image は public/images/tools/ のミーアキャット
export type FreeTool = {
  slug: string;
  href: string;
  image: string;
  theme: string;
  lead: string;
  title: string;
  titleLines: string[];
  description: string;
  cta: string;
  inputs: string[];
  outcomes: string[];
  related: { label: string; name: string; href: string };
  home: { question: string; name: string; description: string };
};

export const FREE_TOOLS: FreeTool[] = [
  {
    slug: "ma-selection",
    href: "/tools/ma-selection",
    image: "/images/tools/meerkat-ma-selection.svg",
    theme: "MA・顧客フォロー",
    lead: "MAを入れる前に、必要性と予算を整理したい。",
    title: "MAツール選定チェック",
    titleLines: ["MAツール選定チェック"],
    description: "MA（マーケティングの自動化ツール）を導入してよいか、自社に合う製品と出せる費用の上限を確認できます。",
    cta: "選定チェックを始める",
    inputs: ["見込み顧客の件数・対応できる件数、運用体制、", "受注1件の粗利や運用の人件費など"],
    outcomes: ["MA導入の向き不向き", "自社の条件に合うMAの候補", "導入費用にかけられる上限"],
    related: { label: "あわせて使う資料", name: "MAツール比較資料2026", href: "/lab/whitepapers/ma-tool-comparison-2026" },
    home: { question: "MAを導入するべき？", name: "MAツール選定チェック", description: "導入の向き不向きと、費用の上限を整理。" },
  },
  {
    slug: "seo-aeo-aio-check",
    href: "/tools/seo-aeo-aio-check",
    image: "/images/tools/meerkat-seo-aeo-aio-check.svg",
    theme: "検索・AI検索",
    lead: "自社サイト、何から直せばいいかわからない。",
    title: "簡易SEO・AEO・AIO診断チェックリスト",
    titleLines: ["簡易SEO・AEO・AIO診断", "チェックリスト"],
    description: "検索エンジンやAI検索への対応状況を、15項目で確認。できていること・見直すことを整理できます。",
    cta: "15項目をチェックする",
    inputs: ["自社サイトの対応状況を15項目でチェック", "※サイトを自動で調べる診断ではありません。"],
    outcomes: ["SEO／AEO／AIO・GEOの分類別スコア", "まだ対応していない項目", "次に取り組むことのヒント"],
    related: { label: "あわせて読む", name: "SEO・AI検索に関する記事", href: "/lab/tag/seo" },
    home: { question: "検索への対応、できている？", name: "簡易SEO・AEO・AIO診断", description: "15項目で、検索・AI検索への対応を確認。" },
  },
  {
    slug: "inhouse-vs-outsource",
    href: "/tools/inhouse-vs-outsource",
    image: "/images/tools/meerkat-inhouse-vs-outsource.svg",
    theme: "体制・コスト",
    lead: "人を採用するか、外注するかを相談したい。",
    title: "内製 vs 外注 コスト比較シミュレーター",
    titleLines: ["内製 vs 外注", "コスト比較シミュレーター"],
    description: "担当者を新たに採用する場合と、代理店・フリーランスに外注する場合の累計コストを比べられます。",
    cta: "コストを比べる",
    inputs: ["想定年収・採用初期費用、外注の月額・初期費用、", "比較したい期間"],
    outcomes: ["比較期間内の累計コスト", "内製と外注のコスト差", "費用が逆転する時期の目安"],
    related: { label: "あわせて使う資料", name: "予算の根拠整理シート", href: "/lab/whitepapers/budget-justification-sheet" },
    home: { question: "採用と外注、どちらがよい？", name: "内製 vs 外注 コスト比較", description: "比較期間を決めて、累計コストを試算。" },
  },
];

// llms.txt 用（名前・説明・URL）。
export const OTHER_TOOLS = FREE_TOOLS.map((t) => ({ title: t.title, description: t.description, href: t.href }));

// /tools ページの文言（2026-12-02：Figmaのモックで作り直し）。
// features は見出しの右に並べる3つ。learn は「じっくり考えたいときは、記事・資料へ。」の3枚（各ツールに合う記事・資料を1つずつ）。
export const TOOLS_PAGE = {
  eyebrow: "FREE TOOLS",
  heading: "迷ったら、自社の条件で確かめる。",
  descriptionLines: [
    "Web担当者の「導入すべき？」「対応できている？」「いくらかかる？」を整理する無料ツール。",
    "いま気になっていることから選んで、日々の判断や社内の相談に役立ててください。",
  ],
  features: ["登録不要", "すべて無料", "ブラウザで使える"],
  listHeading: "3つのツールから選ぶ",
  inputsLabel: "入力・チェックすること",
  outcomesLabel: "わかること",
  note: "計算・診断結果は、入力した前提に基づく参考情報です。社内の実績や条件に照らし合わせてご判断ください。",
  learn: {
    eyebrow: "LEARN & DO",
    heading: "じっくり考えたいときは、記事・資料へ。",
    items: [
      // MAツール選定チェック → 導入前に、無料で試せる範囲を知る
      { type: "記事", scene: "MAの導入前に知る", title: "HubSpot無料版でできること", description: "無料で使える範囲と、有料にする時期の判断を確認。", cta: "記事を読む", href: "/lab/blog/hubspot-free-features" },
      // 簡易SEO・AEO・AIO診断 → 見直す項目を、10分野42項目で深掘り
      { type: "無料資料", scene: "検索改善に使う", title: "SEO・AIO対策ガイド", description: "10分野42項目で、自社サイトの対策を整理。", cta: "資料の内容を見る", href: "/lab/whitepapers/seo-measures-guide" },
      // 内製 vs 外注 → 社内でやること・任せることの線引き
      { type: "記事", scene: "体制を決める前に読む", title: "マーケティング部の役割の決め方", description: "社内でやること・任せることの分け方と、組織図の決め方。", cta: "記事を読む", href: "/lab/blog/marketing-department-roles-org-chart" },
    ],
  },
  faq: {
    eyebrow: "FAQ",
    headingLines: ["使う前の、", "よくある質問。"],
    items: [
      { q: "登録や料金は必要ですか？", a: "登録不要・無料で利用できます。ブラウザから、各ツールを開いてお使いください。" },
      { q: "専門知識がなくても使えますか？", a: "入力欄の説明を見ながら使えます。数値の試算は、社内の実績や見積もりがあると比較しやすくなります。" },
      { q: "診断や試算の結果だけで決めてよいですか？", a: "結果は入力した条件に基づく参考情報です。実際の運用体制や業務内容も含め、社内で検討するための材料としてお使いください。" },
    ],
  },
};
