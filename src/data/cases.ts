// 事例検索（/cases）のデータ。1社＝1件。検討用サイトの段階なので、Notionではなくここに直接書く（2026-12-27）。
// 数字は出典に書かれているものだけを入れ、いつの数字かを when に書く。出典にない項目は「記載なし」「未確認」にする。

export const INDUSTRIES = ["製造", "建設", "卸・小売", "飲食・宿泊", "医療・福祉", "IT", "その他サービス", "その他"];
export const SIZES = ["〜20名", "21〜50名", "51〜100名", "101〜300名", "301名〜"];
export const DEALS = ["BtoB", "BtoC", "両方"];

export interface CaseCard { label: string; title: string; body: string }
export interface CaseStudy {
  slug: string;
  title: string;
  name: string;
  industry: string;
  size: string;
  pref: string;
  deal: string;
  /** 課題・施策の名前（src/data/taxonomy.ts と同じ名前） */
  issues: string[];
  measures: string[];
  /** 一覧カードの大きな数字 */
  highlight: { label: string; value: string; note: string };
  results: { label: string; value: string; when: string }[];
  /** マネできるポイント。measure は関連する記事・資料へのリンクに使う */
  tips: (CaseCard & { measure: string })[];
  needs: { people: string; cost: string; period: string };
  before: CaseCard[];
  did: CaseCard[];
  after: CaseCard[];
  flow: { title: string; note: string }[];
  profile: { label: string; value: string; href?: string }[];
  sources: { label: string; note: string; href: string }[];
  checkedAt: string;
}

export const CASES: CaseStudy[] = [
  {
    slug: "sanwa-mekki",
    title: "営業担当を置かず、Q&A集で発注・問い合わせの9割以上をWebから獲得",
    name: "三和メッキ工業株式会社",
    industry: "製造", size: "21〜50名", pref: "福井県", deal: "両方",
    issues: ["集客・問い合わせが増えない"],
    measures: ["コンテンツ制作", "SEO・AI検索対策", "サイト運用"],
    highlight: { label: "Web経由の発注・問い合わせ", value: "9割以上", note: "新規開拓の営業担当は0名" },
    results: [
      { label: "Web経由の発注・問い合わせ", value: "9割以上", when: "2015年" },
      { label: "問い合わせ・依頼", value: "1日 約10件", when: "2015年" },
      { label: "月間セッション", value: "約15万", when: "2015年" },
    ],
    tips: [
      { label: "ネタ集め", title: "よくある質問をQ&Aにする", body: "見積もりや問い合わせで聞かれたことを、1問ずつページにします。", measure: "コンテンツ制作" },
      { label: "検索設計", title: "困りごとの言葉をタイトルに入れる", body: "「めっき」ではなく「めっき はがれた」のように、困った人が検索する言葉を使います。", measure: "SEO・AI検索対策" },
      { label: "受注導線", title: "見積もりの回答時間を先に見せる", body: "回答までの目安を載せ、急いでいる人が問い合わせやすくします。", measure: "リード獲得" },
    ],
    needs: { people: "記載なし", cost: "検索広告 1日1万円程度（2008年）", period: "2004年頃から継続" },
    before: [
      { label: "価格競争", title: "海外を含む価格競争が激しくなった", body: "このままでは先細りが避けられない状況でした。" },
      { label: "新規開拓", title: "近所の会社にしか営業できなかった", body: "方法は、飛び込み営業と地元の電話帳広告くらいでした。" },
      { label: "Webサイト", title: "サイトがあっても効果が薄かった", body: "期待したほどの反応がありませんでした。" },
    ],
    did: [
      { label: "Q&A集", title: "めっきのQ&Aを、ほぼ毎日追加した", body: "公式サイトでは3,000件のQ&Aと案内しています（2026年）。" },
      { label: "検索キーワード", title: "社員の意見で、キーワードを見直した", body: "「はがれた」など、不具合で困った人の言葉を加えました。" },
      { label: "相談窓口", title: "「メッキセカンドオピニオン」を始めた", body: "他社のめっき不良を、年間100件解決しています。" },
      { label: "個人向け", title: "個人向けのサイトを分けた", body: "2004年に「必殺めっき職人」を公開しました。" },
    ],
    after: [
      { label: "問い合わせ", title: "1日に約10件の依頼が届く", body: "9割以上が、Web経由の発注や問い合わせです。" },
      { label: "営業体制", title: "新規開拓の営業担当がいらない", body: "Webからの問い合わせで、新規の仕事を得ています。" },
      { label: "商圏", title: "海外からも問い合わせが来た", body: "海外で働く日本人の工場長からも届くようになりました。" },
    ],
    flow: [
      { title: "検索で見つかる", note: "困りごとで検索" },
      { title: "Q&Aで確かめる", note: "技術力がわかる" },
      { title: "問い合わせる", note: "電話・メール" },
      { title: "見積もりが届く", note: "最短2時間" },
    ],
    profile: [
      { label: "事業内容", value: "金属の表面処理・めっき加工" },
      { label: "所在地", value: "福井県" },
      { label: "設立", value: "1969年" },
      { label: "社員数", value: "33名（2026年12月確認）" },
      { label: "年商", value: "5億円（2026年12月確認）" },
      { label: "公式サイト", value: "sanwa-p.co.jp", href: "https://www.sanwa-p.co.jp/" },
    ],
    sources: [
      { label: "三和メッキ工業 公式サイト", note: "会社の情報、Q&Aの件数、見積もりの目安", href: "https://www.sanwa-p.co.jp/" },
      { label: "Web Designing", note: "成果、取り組む前の課題（2015年10月）", href: "https://webdesigning.book.mynavi.jp/article/mw43804/" },
      { label: "ITmedia エンタープライズ", note: "検索キーワードの見直し、広告費（2008年9月）", href: "https://www.itmedia.co.jp/enterprise/articles/0809/14/news001.html" },
    ],
    checkedAt: "2026.12.27",
  },
  {
    slug: "mitsu-denshi",
    title: "自作サイトとブログで問い合わせ1,000件超、13社と新規契約",
    name: "御津電子株式会社",
    industry: "製造", size: "51〜100名", pref: "岡山県", deal: "BtoB",
    issues: ["集客・問い合わせが増えない"],
    measures: ["SEO・AI検索対策", "コンテンツ制作", "サイト運用"],
    highlight: { label: "新規契約", value: "13社", note: "問い合わせ1,000件超、商談 約100社" },
    results: [
      { label: "問い合わせ", value: "1,000件超", when: "時点の記載なし" },
      { label: "商談", value: "約100社", when: "時点の記載なし" },
      { label: "新規契約", value: "13社", when: "時点の記載なし" },
    ],
    tips: [
      { label: "サイト", title: "得意な加工を、1つずつページにする", body: "会社案内だけで終わらせず、検索される技術の言葉でページを作ります。", measure: "SEO・AI検索対策" },
      { label: "ブログ", title: "月1〜2回の更新を続ける", body: "毎日書く必要はありません。続けられる頻度を先に決めます。", measure: "コンテンツ制作" },
      { label: "信頼", title: "担当者の顔と名前を載せる", body: "はじめての会社でも、誰に相談するのかがわかるようにします。", measure: "サイト運用" },
    ],
    needs: { people: "記載なし", cost: "記載なし", period: "記載なし" },
    before: [
      { label: "売上", title: "既存顧客からの売上が減っていた", body: "牛窓工場の売上は、2007年をピークに下がっていました。" },
      { label: "新規開拓", title: "新規顧客をほとんど獲得できなかった", body: "大手メーカーの下請けが中心でした。" },
    ],
    did: [
      { label: "サイト制作", title: "自社サイトを、自分たちで作った", body: "外部に任せず、社内でページを用意しました。" },
      { label: "SEO", title: "SEOの専門家に助言を受けた", body: "公的なサイトにも参加し、自社へのリンクを増やしました。" },
      { label: "ブログ", title: "月1〜2回、ブログを更新した", body: "自社の情報を発信し続けました。" },
      { label: "顔写真", title: "経営者と担当者を写真つきで紹介した", body: "どんな人がいる会社かを、サイトで見せました。" },
    ],
    after: [
      { label: "売上", title: "過去最高の売上まで回復した", body: "下がっていた売上が、V字で回復しました。" },
      { label: "採用", title: "採用の面接者が大きく増えた", body: "離職率も下がりました。" },
      { label: "認知", title: "テレビ局から取材の依頼が来た", body: "取り組みを始めて1年後のことです。" },
    ],
    flow: [
      { title: "サイトを訪れる", note: "累計50万アクセス" },
      { title: "問い合わせる", note: "1,000件超" },
      { title: "商談する", note: "約100社" },
      { title: "契約する", note: "13社" },
    ],
    profile: [
      { label: "事業内容", value: "制御機器の開発・製造、樹脂成形、金型、金属加工" },
      { label: "所在地", value: "岡山県岡山市" },
      { label: "創業", value: "1970年" },
      { label: "社員数", value: "65名（2023年）" },
      { label: "年商", value: "8.9億円（2023年）" },
      { label: "公式サイト", value: "mitsudenshi.co.jp", href: "https://mitsudenshi.co.jp/" },
    ],
    sources: [
      { label: "岡山県産業振興財団の事例資料（PDF）", note: "取り組みと成果（時点の記載なし）", href: "https://www.optic.or.jp/okayama-digital-pi2/pdf/mitsudenshi.pdf" },
      { label: "岡山市 企業概要データベース", note: "会社の情報（2023年2月）", href: "https://www.city.okayama.jp/jigyosha/0000009896.html" },
    ],
    checkedAt: "2026.12.27",
  },
  {
    slug: "sakae",
    title: "サイト刷新とメール配信で、問い合わせが年10件から24件に",
    name: "株式会社サカエ",
    industry: "卸・小売", size: "51〜100名", pref: "静岡県", deal: "BtoB",
    issues: ["集客・問い合わせが増えない"],
    measures: ["サイト運用", "メール・MA", "CRM・顧客管理"],
    highlight: { label: "年間の問い合わせ", value: "10件 → 24件", note: "うち約85%が新規顧客" },
    results: [
      { label: "年間の問い合わせ", value: "10件 → 24件", when: "2022年" },
      { label: "問い合わせのうち新規顧客", value: "約85%", when: "2022年" },
      { label: "顧客管理ツールの費用", value: "半分以下", when: "2022年" },
    ],
    tips: [
      { label: "名簿", title: "顧客の名簿を1か所にまとめる", body: "名刺や担当者ごとの表を集め、業種を書き足します。", measure: "CRM・顧客管理" },
      { label: "メール", title: "業種ごとに内容を変えて送る", body: "全員に同じ文を送らず、相手の業種に合う話題を選びます。", measure: "メール・MA" },
      { label: "運用", title: "サイトの更新を社内でする", body: "外部に頼まず直せるページを、少しずつ増やします。", measure: "サイト運用" },
    ],
    needs: { people: "記載なし", cost: "以前の顧客管理ツールの半分以下", period: "2020年11月にサイトを刷新" },
    before: [
      { label: "問い合わせ", title: "Webからの問い合わせが年10件程度", body: "サイトが、新しい顧客との接点になっていませんでした。" },
      { label: "商圏", title: "静岡県の外へ広げる方法がなかった", body: "愛知県などへの展開を考えていました。" },
    ],
    did: [
      { label: "サイト刷新", title: "会社サイトをHubSpotで作り直した", body: "2020年11月に公開しました。" },
      { label: "技術情報", title: "技術情報のサイトを社内で運営した", body: "「Engineer Knowledge」の運用を、社内でできるようにしました。" },
      { label: "メール", title: "業種別にメールを配信した", body: "ウェビナーの集客やアンケートにも使いました。" },
      { label: "顧客情報", title: "顧客の情報を1か所にまとめた", body: "営業とサイトの情報を、HubSpotで管理しています。" },
    ],
    after: [
      { label: "問い合わせ", title: "問い合わせが2.4倍になった", body: "年10件程度から、約24件に増えました。" },
      { label: "新規顧客", title: "約85%が新しい顧客になった", body: "取引のなかった会社から、声がかかるようになりました。" },
      { label: "費用", title: "ツールの費用が半分以下になった", body: "以前の顧客管理ツールと比べた数字です。" },
    ],
    flow: [
      { title: "技術情報を読む", note: "社内で運営" },
      { title: "問い合わせる", note: "年 約24件" },
      { title: "名簿に登録する", note: "1か所で管理" },
      { title: "メールが届く", note: "業種別に配信" },
    ],
    profile: [
      { label: "事業内容", value: "ものづくり企業向けの技術サービス、商社" },
      { label: "所在地", value: "静岡県浜松市" },
      { label: "創業", value: "未確認" },
      { label: "社員数", value: "51〜100名（2022年）" },
      { label: "年商", value: "未確認" },
      { label: "公式サイト", value: "sakae-jp.com", href: "https://www.sakae-jp.com" },
    ],
    sources: [{ label: "株式会社100の導入事例", note: "取り組みと成果、会社の情報（2022年11月）", href: "https://www.100inc.co.jp/case-study/hubspot-case-studies-sakae" }],
    checkedAt: "2026.12.27",
  },
  {
    slug: "hikari-alphax",
    title: "社内で直せるサイトに変えて、問い合わせが約3倍に",
    name: "株式会社光アルファクス",
    industry: "卸・小売", size: "101〜300名", pref: "大阪府", deal: "BtoB",
    issues: ["集客・問い合わせが増えない", "Web業務に手が回らない"],
    measures: ["サイト運用", "リード獲得", "CRM・顧客管理"],
    highlight: { label: "3か月の問い合わせ", value: "25件 → 70件", note: "サイト刷新の前後で比較" },
    results: [
      { label: "3か月の問い合わせ", value: "25件 → 70件", when: "2025年の記事" },
      { label: "ブログのアクセス", value: "月4,000件超", when: "2025年の記事" },
      { label: "営業の初回連絡", value: "即日", when: "2025年の記事" },
    ],
    tips: [
      { label: "更新", title: "文章を社内で直せるサイトにする", body: "小さな修正を外部に頼まずに済むと、情報を早く出せます。", measure: "サイト運用" },
      { label: "検索", title: "画像の中の文字をテキストにする", body: "画像に埋め込んだ文字は、検索エンジンに読み取られにくいためです。", measure: "SEO・AI検索対策" },
      { label: "営業連携", title: "問い合わせを営業にすぐ届ける", body: "届いた日のうちに連絡できるよう、通知先を決めておきます。", measure: "組織・営業連携" },
    ],
    needs: { people: "5名", cost: "記載なし", period: "半年（サイトの公開まで）" },
    before: [
      { label: "更新", title: "小さな修正も外部に頼んでいた", body: "情報の発信が遅く、改善を回せませんでした。" },
      { label: "営業連携", title: "営業への情報共有が遅れていた", body: "商談の機会を逃すことがありました。" },
      { label: "検索", title: "SEOがほとんどできていなかった", body: "文字が画像に埋め込まれ、読み取られにくいサイトでした。" },
    ],
    did: [
      { label: "サイト刷新", title: "5名で、全ページを社内で作った", body: "HubSpotを使い、半年で公開しました。" },
      { label: "ブログ", title: "ブログと資料ダウンロードを始めた", body: "問い合わせの前に、接点を持てるようにしました。" },
      { label: "名刺管理", title: "HubSpotとSansanをつないだ", body: "名刺の情報とサイトの情報を、まとめて見られます。" },
      { label: "営業連携", title: "約180名の営業が見られるようにした", body: "問い合わせの状況を、営業も確認できます。" },
    ],
    after: [
      { label: "問い合わせ", title: "問い合わせが約3倍になった", body: "刷新前の3か月は25件、刷新後の3か月は70件です。" },
      { label: "アクセス", title: "ブログが月4,000件超見られた", body: "短い期間で、読まれるようになりました。" },
      { label: "営業", title: "その日のうちに連絡できる", body: "以前は、半日〜1日以上かかっていました。" },
    ],
    flow: [
      { title: "ブログを読む", note: "月4,000件超" },
      { title: "問い合わせる", note: "3か月で70件" },
      { title: "営業に届く", note: "HubSpotで共有" },
      { title: "連絡が来る", note: "即日" },
    ],
    profile: [
      { label: "事業内容", value: "電子部品、産業機器、化学素材の商社" },
      { label: "所在地", value: "大阪府大阪市" },
      { label: "創業", value: "1948年" },
      { label: "社員数", value: "300名" },
      { label: "年商", value: "477億円" },
      { label: "公式サイト", value: "hikari-ax.co.jp", href: "https://www.hikari-ax.co.jp/" },
    ],
    sources: [
      { label: "株式会社100の導入事例", note: "取り組みと成果（2025年6月）", href: "https://www.100inc.co.jp/case-study/hikari-ax" },
      { label: "東京商工リサーチの企業情報", note: "会社の情報", href: "https://www.tsr-net.co.jp/service/product/tsr_alevel/detail/index.html?id=2684" },
    ],
    checkedAt: "2026.12.27",
  },
];
