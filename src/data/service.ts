// サービスについて（src/pages/service.astro）の文言をまとめたファイル。
// 文言を変えたいときは、このファイルの "" の中だけを書き換えてください。
// ・課題・施策の一覧は src/data/taxonomy.ts、ツールは src/data/tools.ts、運営者はNotionの執筆者リストDBから自動で出ます。
// 2026-12-19：今の戦略（兼務・少人数のWeb担当向け、課題6つ・施策14個）に合わせて全面的に書き直し。

export const SERVICE_META = {
  title: "MeerKitLabとは｜兼務・少人数のWeb担当者の実務メディア",
  description:
    "MeerKitLab（ミーアキットラボ）は、中小企業でWebをひとり・兼務・少人数で担当する人のための実務メディアです。サイト運用、集客、メール配信、顧客管理、アクセス解析の進め方を、記事・資料・無料ツールで提供しています。",
};

export const SERVICE_HERO = {
  heading: "MeerKitLabとは",
  leadLines: ["Web担当の仕事を、", "少人数で進めるための", "実務メディアです。"],
  // サイト名のあとに続く文（サイト名にはルビを付けて表示する）
  afterName: "は、中小企業でWebをひとり・兼務・少人数で担当する人に向けて、仕事の進め方と判断の基準を紹介しています。",
  body: "Web担当の仕事は、サイトの更新だけでは終わりません。集客、メール配信、顧客情報の管理、営業との連携、経営層への報告まで、記事・資料・無料ツールで扱います。",
  primary: { label: "記事・資料を見る", href: "/lab" },
  secondary: { label: "無料ツールを見る", href: "/tools" },
};

export const SERVICE_ISSUES = {
  heading: "Web担当者の6つの課題から探せます",
  lead: "いま困っていることを選ぶと、その課題の記事・資料だけを一覧で表示します。",
  empty: "準備中",
};

export const SERVICE_CONTENTS = {
  heading: "記事・資料・ツールは、すべて無料です",
  items: [
    {
      name: "記事",
      lead: "進め方と判断の基準を確認する",
      description: "手順、比較、判断の基準を、1つのテーマごとにまとめています。",
      points: ["登録不要で読める", "課題と施策で絞り込める"],
      link: { label: "記事を読む", href: "/lab?type=post" },
    },
    {
      name: "資料",
      lead: "記入して、社内で使う",
      description: "テンプレートやチェックリストをダウンロードできます。",
      points: ["フォームの入力後にダウンロード", "自社の内容を記入して使える"],
      link: { label: "資料を探す", href: "/lab?type=resource" },
    },
    {
      name: "無料ツール",
      lead: "自社の条件で診断・比較する",
      description: "質問に答えるか数字を入力すると、結果が表示されます。",
      // points は src/data/tools.ts の FREE_TOOLS の名前を出す
      points: [],
      link: { label: "ツールを使う", href: "/tools" },
    },
  ],
};

export const SERVICE_SCOPE = {
  heading: "扱うのは、サイト運用から営業連携まで",
  lead: "Web担当者が受け持つ仕事を、6つの分野・14の施策に分けています。",
  note: "グレーの施策は、記事・資料を準備中です。",
};

export const SERVICE_POLICY = {
  heading: "記事と資料の制作方針",
  items: [
    { title: "少人数で続けられる方法を選ぶ", description: "専任チームがいる会社の進め方をそのまま当てはめず、人手と時間が限られた会社で続けられるかを基準にします。" },
    { title: "高額なツールを前提にしない", description: "無料版や低価格のプランでできる範囲を先に示し、有料版が必要になる条件を分けて書きます。" },
    { title: "試した過程と失敗も書く", description: "うまくいった結果だけでなく、途中の判断、失敗、できなかったことも載せます。" },
    { title: "特定の製品に誘導しない", description: "製品名を具体的に出したうえで、どんな会社に合うか、合わないかの条件を示します。" },
  ],
};

export const SERVICE_MEMBERS = {
  heading: "運営者",
  lead: "Web・マーケティングの実務経験をもとに制作しています。",
};

export const SERVICE_NAME = { heading: "名前の由来" };
