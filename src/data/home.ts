// トップページ（src/pages/index.astro）の文言・リンクをまとめたファイル。
// 文言を変えたいときは、このファイルの "" の中だけを書き換えてください（index.astro は触らなくてOK）。
// ・改行したい見出しは、配列 [ "1行目", "2行目" ] の要素を増やす・減らすだけで反映されます。
// ・href はリンク先のURLです。サイト内なら "/service" のように / から書きます。
// 2026-12-02：トップを作り直し（Figmaのモック）。
//   構成：ヒーロー（右に「困っていませんか？」） → 3つの入口（黒い帯） → 困りごとから探す → 新着記事・資料 → 無料ツール → ご要望・ご質問

// ------------------------------------------------------------
// ヒーロー（ページ最上部）
// problems は右の「こんなことに、困っていませんか？」の3つ。行を増やす・消すときは { ... }, のまとまりごと操作してください。
// ------------------------------------------------------------
export const HOME_HERO = {
  eyebrow: "限られたリソースで成果を出す、企業のWeb担当者へ",
  titleLines: ["Webサイトを、", "成果につながる資産に"],
  descriptionLines: [
    "少人数や兼務でWeb・マーケティングを担う方に、予算とKPIの判断基準を。",
    "戦略の立案から運用・改善、社内への提案まで、",
    "施策の優先順位と投資の成果を見える化する実務メディアです。",
  ],
  primaryCta: { label: "記事・資料を探す", href: "/lab" },
  secondaryCta: { label: "無料ツールを見る", href: "/tools" },
  problemsHeading: "こんなことに、困っていませんか？",
  problems: [
    { label: "方針を決めたい", title: "KPI、何から決める？", link: { label: "KGI→CSF→KPIの手順と失敗例", href: "/lab/blog/kpi-settings" } },
    { label: "日々の仕事を進めたい", title: "展示会の名刺、その後どうする？", link: { label: "取り込みから営業への引き継ぎまで", href: "/lab/blog/trade-show-business-card-hubspot" } },
    { label: "ツールを選びたい", title: "MAツール、どれを選ぶ？", link: { label: "導入数TOP10と、HubSpotを選んだ理由", href: "/lab/blog/ma-tool-ranking" } },
  ],
};

// ------------------------------------------------------------
// 3つの入口（ファーストビューの下の黒い帯）
// icon は src/assets/icons/start-*.svg（article＝記事、resource＝資料、tool＝ツール）
// ------------------------------------------------------------
export const HOME_START = {
  eyebrow: "START HERE",
  headingLines: ["いま必要な形で、", "ひとつ進める。"],
  sub: "読むだけで終わらせない、3つの入口。",
  items: [
    { icon: "article", label: "01 / 記事", title: "まず、知りたい", description: "基本や手順を、実務の例で理解する。", link: { label: "記事を探す", href: "/lab/blog" } },
    { icon: "resource", label: "02 / 無料資料", title: "手元で、進めたい", description: "テンプレートや比較資料を仕事に使う。", link: { label: "資料を探す", href: "/lab/whitepapers" } },
    { icon: "tool", label: "03 / 無料ツール", title: "自社で、試したい", description: "診断・試算で判断のヒントを見つける。", link: { label: "3つのツールを見る", href: "/tools" } },
  ] as { icon: "article" | "resource" | "tool"; label: string; title: string; description: string; link: { label: string; href: string } }[],
};

// ------------------------------------------------------------
// 困りごとから探す（カテゴリは Notion から自動。並び順もNotion）
// questions はカテゴリ名ごとの見出し（問いかけ）と説明文。ここにないカテゴリは、カテゴリ名とNotionの説明文を出します。
// ------------------------------------------------------------
export const HOME_ISSUES = {
  eyebrow: "FIND BY TASK",
  heading: "いまの困りごとから、探す。",
  questions: {
    "戦略・計画": { title: "何から始めればいい？", description: "目標・予算・やることの順番を整理したい。" },
    "リード獲得": { title: "問い合わせを増やしたい", description: "検索やコンテンツから、見込み顧客を集めたい。" },
    "ナーチャリング・商談化": { title: "営業につながらない", description: "名刺や問い合わせを、次の商談につなげたい。" },
    "分析・レポート": { title: "成果をどう伝える？", description: "数字を振り返り、改善や社内報告に使いたい。" },
  } as Record<string, { title: string; description: string }>,
};

// ------------------------------------------------------------
// 新着記事・資料（左に記事、右に資料。それぞれ自動で新しい順に count 件。ここは見出しまわりの文言だけ）
// 資料のファイル形式は、資料DBの「ファイル形式」を表示。未入力なら資料ファイルの拡張子
// ------------------------------------------------------------
export const HOME_LATEST = {
  eyebrow: "ARTICLES & RESOURCES",
  heading: "知ることも、手を動かすことも。",
  count: 3,
  postsHeading: "記事で、基本と手順を知る",
  postsSub: "実務の場面に沿って、やることを整理。",
  postsLink: { label: "記事をすべて見る", href: "/lab/blog" },
  resourcesHeading: "資料で、実務を進める",
  resourcesSub: "手順の確認や、社内への提案に。",
  resourcesLink: { label: "無料資料をすべて見る", href: "/lab/whitepapers" },
};

// ------------------------------------------------------------
// 無料ツール（カードの中身は src/data/tools.ts の FREE_TOOLS の home を使う）
// ------------------------------------------------------------
export const HOME_TOOLS = {
  eyebrow: "FREE TOOLS",
  eyebrowNote: "登録不要・無料",
  heading: "自社の状況を、ちょっと確かめる。",
  sub: "診断や試算を、検討のきっかけに。ブラウザだけで使える3つのツールです。",
  listLink: { label: "無料ツール一覧を見る", href: "/tools" },
  ctaLabel: "ツールを使う",
};

// ------------------------------------------------------------
// ご要望・ご質問（ボタンはお問い合わせフォームへ）
// ・トップ・/tools は simple（見出し＋2行の説明＋ボタン、背景グレー）を使う
// ・それ以外のページは components/ContactCta.astro の通常版（heading・description・examples）
// ------------------------------------------------------------
export const HOME_REQUEST = {
  eyebrow: "ご要望・ご質問",
  heading: "取り上げてほしいテーマや、使い方の質問を。",
  description: "記事・資料・ツールへのご要望やご質問を受け付けています。いただいた内容は、今後のコンテンツづくりの参考にします。",
  examples: [
    "こんなテーマの記事や資料を読みたい",
    "ツールの使い方・入力のしかたがわからない",
    "資料の記入例や、記事の内容についてもっと知りたい",
  ],
  link: { label: "要望・質問を送る", href: "/contact" },
  simple: {
    heading: "「ここがわからない」も、次のテーマに。",
    descriptionLines: [
      "記事や資料で知りたいこと、ツールの使い方など、お気軽にお寄せください。",
      "いただいた声は、今後のコンテンツづくりの参考にします。",
    ],
  },
};
