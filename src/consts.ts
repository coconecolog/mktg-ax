// サイト全体の定数。文言を変えたいときはこのファイルを編集してください。

// SITE_URL は astro.config.mjs の `site` と必ず同じ値にしてください（内部リンク判定・OGP・sitemapに影響）。
export const SITE_URL = import.meta.env.PUBLIC_SITE_URL || "https://meerkitlab.com";

/** 検討用サイト（demoブランチ）のビルドかどうか。計測タグを出さない・noindexにする */
export const IS_DEMO = import.meta.env.PUBLIC_DEMO === "1";

export const SITE_NAME = "MeerKitLab";
// サイト名の読み方（2026-10-31）。検索エンジン・生成AI・読者に「ミーアキットラボ」と読んでもらうため、
// 構造化データ（alternateName）・トップのtitle・ロゴ下・フッター・llms.txt・OGP画像で同じ表記を使う。
// 「ミールキットラボ」と読まれないよう、表記を変えるときはここだけを直す。
export const SITE_NAME_KANA = "ミーアキットラボ";
export const SITE_NAME_WITH_KANA = `${SITE_NAME}（${SITE_NAME_KANA}）`;
// 名前の由来（サービスについて・llms.txtで使う）。Meer＝ミーアキャット、Kit＝ツール（Kit）、Lab＝記事・資料（Lab）
export const SITE_NAME_PARTS = [
  { en: "Meer", kana: "ミーア", meaning: "ミーアキャット" },
  { en: "Kit", kana: "キット", meaning: "ツール" },
  { en: "Lab", kana: "ラボ", meaning: "記事・資料" },
] as const;
// トップページのtitle（Googleのサイト名・検索結果に出る）。他のページは「〇〇 | MeerKitLab」のまま。
export const HOME_TITLE = `${SITE_NAME_WITH_KANA}｜兼務Web担当の実務メディア＆無料ツール`;
// 修正後（SITE_TAGLINEはFooter・OGP画像でも使うので変更しない。
// トップページ見出し専用に、改行位置を配列で明示できる定数を追加）
export const SITE_TAGLINE = "兼務・少人数でWebサイトを担う担当者のための 実務メディア＆無料ツール";
// ヘッダーのロゴ横に出す短い説明（2026-12-17）
export const SITE_HEADER_TAGLINE = "兼務Web担当の実務メディア";
// トップページのファーストビュー見出し。配列の要素ごとに改行される。
// 文言を変える際は、ここで改行したい位置で要素を分ければOK（成り行きの折り返しにはしない）。
export const HOME_HERO_TITLE_LINES = ["マーケティング責任者のための", "分析ツール&情報メディア"];
export const SITE_DESCRIPTION =
  "直感と経験頼みから、本質を突く意思決定へ";

// トップページの meta description（検索結果・SNSのシェアに出る説明文）。2026-11-01 追加。
// SITE_DESCRIPTION（キャッチコピー）は20文字と短く、検索結果の説明として何のサイトかが伝わらないため、トップだけこちらを使う。
export const HOME_META_DESCRIPTION =
  `${SITE_NAME_WITH_KANA}は、地方・中小企業で兼務・少人数でWebサイトを担う担当者のための実務メディアです。記事と無料資料を見ながら、Webの困りごとを手順どおりに解決できます。`;

export const DEFAULT_OG_IMAGE = "/open-graph/default.png";

// ヘッダーの「無料ツール」プルダウンに表示するツール一覧。
// ここに追加すればヘッダーのプルダウン・モバイルメニューの両方に自動で反映される。
export const TOOLS_NAV_ITEMS = [
  {
    href: "/tools/ma-selection",
    icon: "/images/tool-icons/icon-ma-selection.svg",
    label: "MAツール選定チェック",
    description: "MAを入れてよいかと費用の上限を出す",
  },
  {
    href: "/tools/seo-aeo-aio-check",
    icon: "/images/tool-icons/icon-seo-aeo-aio-check.svg",
    label: "SEO・AEO・AIO診断チェック",
    description: "AI検索時代の対応状況を簡易診断",
  },
  {
    href: "/tools/inhouse-vs-outsource",
    icon: "/images/tool-icons/icon-inhouse-vs-outsource.svg",
    label: "内製 vs 外注 コスト比較",
    description: "採用と外注、コストで比較する",
  },
] as const;

// トップページの無料ツール欄に表示するツール。
// TOOLS_NAV_ITEMS（ヘッダーのプルダウン・モバイルメニュー用、全Kit掲載）とは別に管理する。
// TOOLS_NAV_ITEMSの先頭（マーケティング予算策定・投資計画書）を活かしつつ、ROAS/CACシミュレーターだけを表示から外している。
export const HOME_TOOLS_ITEMS = [
  ...TOOLS_NAV_ITEMS,
] as const;

// グローバルナビゲーション。children を持つ項目はヘッダーでプルダウンとして表示される
// （Footer.astroは独自の3カラム構成のため、この配列は参照していません。フッターのリンクを変えたい場合はFooter.astroを直接編集してください）。
// グローバルナビゲーション（2026-12-17 ブログ型リニューアル。トップはヘッダーから外した。サービスについては2026-12-19に戻した）。
// フッターのリンクは Footer.astro に直接書いている。
export const NAV_LINKS = [
  { href: "/lab", label: "Lab（記事・資料）" },
  { href: "/tools", label: "無料ツール" },
  { href: "/service", label: "サービスについて" },
  { href: "/contact", label: "お問い合わせ" },
] as const;

export const POSTS_PER_PAGE = 12; // 記事一覧は3列なので3の倍数にする（2026-10-29）

// カテゴリページで1ページに表示する記事数（ブログ一覧とは別に6件区切りにしたいため分けている）
export const CATEGORY_TAG_PAGE_SIZE = 6;

// カテゴリページ（2026-10-12リニューアル）で、各サブカテゴリに最初から表示する記事・資料の件数。
// 左の一覧は記事と資料（代表資料以外）の混合。これを超えた分は「記事・資料をもっと見る」ボタンで開く（ページ番号のページネーションは使わない）。
// 右の「資料で実践する」は代表資料1件だけ（2026-10-28）。
export const CATEGORY_SECTION_POST_LIMIT = 4; // まずはこの記事から1件＋3件

// タグページの「〇〇の記事・資料」で、1ページに表示する件数（2026-11-06に3→5。一覧を解説の下へ移したため）。
// URLは /lab/tag/{slug} の1つだけで、ページ送りはページ内のJSで行う（全記事のリンクはHTMLに入っている）。
export const TAG_PAGE_SIZE = 5;

// ラボ（記事・資料統合）ページで1ページに表示する件数
export const LIBRARY_PAGE_SIZE = 9;

// 執筆者ページで1ページに表示する記事・資料数（カテゴリ/タグページと同じ考え方で分けている）
export const AUTHOR_PAGE_SIZE = 9;

// 個人情報保護方針（/privacy）に記載する事業者情報（仮の値です。確定次第、実際の内容に書き換えてください）
export const OPERATOR_REPRESENTATIVE = "準備中";
export const OPERATOR_ADDRESS = "準備中";

// アクセス解析（未設定の項目はタグを出力しない）
// GTM_ID を設定すると、GA4の直接埋め込みタグの代わりにGoogleタグマネージャー(GTM)を読み込む
// （Analytics.astro側で「GTM設定時はGA4直書きタグを出さない」ようにしており、二重計測を防いでいる）。
// GA4の実際の計測タグは、GTMの管理画面側で「GA4設定タグ」として別途作成する必要がある（コード変更は不要）。
export const GTM_ID = import.meta.env.PUBLIC_GTM_ID || "";
export const GA4_ID = import.meta.env.PUBLIC_GA4_ID || "";
export const CLARITY_ID = import.meta.env.PUBLIC_CLARITY_ID || "";
export const GSC_VERIFICATION = import.meta.env.PUBLIC_GSC_VERIFICATION || "";
