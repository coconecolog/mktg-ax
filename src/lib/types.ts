// .notion-cache/posts.json （scripts/fetch-notion.mjs が生成）の型定義。
// スクリプト側（JS）とAstro側（TS）で二重管理になっているので、
// 片方の形を変えたらもう片方も忘れずに直してください。

export interface RichTextItem {
  text: string;
  href: string | null;
  bold: boolean;
  italic: boolean;
  strikethrough: boolean;
  underline: boolean;
  code: boolean;
  color: string | null;
}

export interface BlockNode {
  id: string;
  type: string;
  level?: number;
  richText?: RichTextItem[];
  anchor?: string;
  toggleable?: boolean;
  children?: BlockNode[];
  checked?: boolean;
  emoji?: string | null;
  language?: string;
  caption?: string;
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
  visibleCaption?: string | null;
  hasColumnHeader?: boolean;
  hasRowHeader?: boolean;
  rows?: { cells: RichTextItem[][] }[];
  url?: string;
  name?: string;
  expression?: string;
}

export interface Post {
  id: string;
  slug: string;
  title: string;
  description: string;
  tags: string[];
  /** 「マスターカテゴリ」DBとのリレーションから解決したカテゴリ名の先頭1件（未設定ならnull）。カード等の単一バッジ表示用。 */
  category: string | null;
  /** 「マスターカテゴリ」DBとのリレーションから解決した全カテゴリ名（複数選択可）。カテゴリページの絞り込みはこちらを使う。 */
  categories: string[];
  /** 「サブカテゴリ」リレーション（マスターサブカテゴリDB）のページID（複数可）。Subcategory.id と突き合わせる。古いキャッシュではundefined */
  subcategoryIds?: string[];
  /** 「課題」（2026-12-17〜。マルチセレクト）。古いキャッシュではundefined */
  issues?: string[];
  /** 「施策」（2026-12-17〜。業務クラスターからのロールアップ）。古いキャッシュではundefined */
  measures?: string[];
  /** 「執筆者リスト」DBとのリレーションから解決した執筆者名（単一選択想定。未設定ならnull）。 */
  author: string | null;
  /** 「CTA資料」リレーション（資料DB）の先頭1件のページID。Resource.id と突き合わせて記事末尾の資料DLのCTAを表示する。未設定ならnull（CTA非表示）。 */
  ctaResourceId: string | null;
  /** 「CTAツール」リレーション（ツールDB）の先頭1件のページID。Tool.id と突き合わせて記事末尾のツールCTAを表示する。未設定ならnull（CTA非表示）。 */
  ctaToolId: string | null;
  publishedAt: string;
  updatedAt: string;
  /** Notionの「更新日」に入力された日付。空ならnull（古いキャッシュではundefined） */
  updatedDate?: string | null;
  thumbnail: string | null;
  /** サムネイルのPNG版（OGP・構造化データ用）。古いキャッシュや作成失敗時は無い。 */
  ogImage?: string | null;
  /** 記事ページの最初の画面に出す横長のアイキャッチ（1200×280のSVG、2026-11-16〜）。古いキャッシュには無い。 */
  banner?: string | null;
  /** 記事DB「サムネ用タイトル」「サムネ用サブタイトル」。一覧カードの画像に載せる文字。古いキャッシュには無い */
  cardTitle?: string;
  cardSubtitle?: string;
  /** 記事DB「結論」。1行目＝見出し、2行目以降＝箇条書き。未入力は空文字、古いキャッシュには無い */
  conclusion?: string;
  blocks: BlockNode[];
}

// マスターカテゴリDB（Notion）1件分。記事DBの「カテゴリ」リレーション先そのもの。
// representativeSlug は「代表記事Slug」プロパティの値で、
// 対応する記事が見つからない場合は null として扱う。
export interface Category {
  name: string;
  /** カテゴリページのURL用の英字Slug（半角英小文字・数字・ハイフン）。未設定・不正ならnull（カテゴリ名がそのままURLになる）。 */
  slug: string | null;
  description: string;
  representativeSlug: string | null;
  /** 自動生成サムネイルの背景色（画像未設定時のフォールバック）。「テーマカラー」セレクトプロパティの値。未設定ならnull */
  themeColor: string | null;
  /** 自動生成サムネイルの背景画像ファイル名（public/images/category-backgrounds/ 配下）。未設定なら空文字 */
  backgroundImageFilename: string;
  /** 表示順（「並び順」プロパティ、小さい順）。未設定ならnull（末尾に表示される） */
  order: number | null;
  /** カテゴリページ本文（Notion側で「説明文」より下に書かれた解説記事）のブロック。カテゴリページ下部に表示する。 */
  blocks: BlockNode[];
}

// マスターサブカテゴリDB（Notion）1件分（2026-10-12追加）。記事DB・資料DBの「サブカテゴリ」リレーション先そのもの。
// 専用ページは作らず、親カテゴリのページ内でテーマごとのブロックとして表示する（アンカーは getSubcategoryAnchor()）。
export interface Subcategory {
  id: string;
  name: string;
  /** アンカー用の英字Slug。未設定・不正ならnull（親カテゴリ内の並び順から sub-01 のような番号を使う） */
  slug: string | null;
  /** 親カテゴリ名（「カテゴリ」リレーションの先頭1件）。未設定ならnull */
  category: string | null;
  order: number | null;
  /** カード用の短い説明（「要約」） */
  summary: string;
  /** 「ここでできること」（「説明文」） */
  description: string;
  /** 「代表記事」リレーションのページID（Post.id と突き合わせる） */
  representativePostId: string | null;
  /** 「代表資料」リレーションのページID（Resource.id と突き合わせる） */
  representativeResourceId: string | null;
  /** 「ツール」リレーションのページID（Tool.id と突き合わせる） */
  toolIds: string[];
  /** 自動生成サムネイルの背景画像ファイル名（public/images/category-backgrounds/ 配下）。未設定なら空文字 */
  backgroundImageFilename?: string;
}

// マスタータグDB（Notion）1件分。記事DB・資料DBの「タグ」リレーション先そのもの。
// マスターカテゴリと同じ構成（自動生成サムネイル用のテーマカラー・背景画像プロパティは無い）。
export interface Tag {
  name: string;
  /** タグページのURL用の英字Slug（半角英小文字・数字・ハイフン）。未設定・不正ならnull（タグ名がそのままURLになる）。 */
  slug: string | null;
  /** タグページ専用のtitleタグ（「| MeerKitLab」は含まない）。未設定ならnull。 */
  seoTitle: string | null;
  /** 「説明文」。タグページのH1直下に出す「〇〇とは」の定義文（200〜500字想定） */
  description: string;
  /** 「ディスクリプション」（2026-10-15追加）。タグページのmeta description。未入力・古いキャッシュでは空文字かundefined */
  metaDescription?: string;
  representativeSlug: string | null;
  /** 「代表資料」（2026-11-06追加）。タグページの最初の画面に出すテンプレートの資料DBページID（Resource.id）。未設定・古いキャッシュではnull */
  representativeResourceId?: string | null;
  /** 「サブカテゴリ」（2026-11-07追加）。マスターサブカテゴリDBのページID（Subcategory.id と突き合わせる）。複数可。未設定・古いキャッシュでは空配列 */
  subcategoryIds?: string[];
  /** タグページ本文（Notion側で「説明文」より下に書かれた解説文）のブロック。タグページ下部に表示する。 */
  blocks: BlockNode[];
}

// 執筆者リストDB（Notion）1件分。記事DB・資料DBの「執筆者」リレーション先そのもの。
export interface Author {
  name: string;
  /** 執筆者ページのURLに使う文字（「スラッグ」プロパティ。空なら名前）。2026-12-04追加 */
  slug: string;
  /** 「肩書」プロパティ（例: Consultant）。未設定なら空文字 */
  title: string;
  /** 「主な経験分野」プロパティ（複数行テキスト）。改行を含んだまま保持し、表示側で white-space: pre-line 的に扱う。未設定なら空文字 */
  expertise: string;
  /** 「執筆者紹介文」プロパティ。未設定なら空文字 */
  bio: string;
  /** 「執筆者画像」（files & media）をダウンロードしたローカル配信パス。未設定・未アップロードならnull */
  image: string | null;
  /** 表示順（「並び順」プロパティ、小さい順）。未設定ならnull（末尾に表示される）。取得時点で既にソート済みのため、通常はこの値を直接参照する必要はない */
  order: number | null;
  // ---- 執筆者ページ（プロフィール）用。2026-10-29追加。古いキャッシュでは無いので、posts.tsで既定値を入れる ----
  /** 「キャッチコピー」：名前の下の一文 */
  catchcopy: string;
  /** 「専門タグ」（マルチセレクト、Notionで並べた順） */
  tags: string[];
  /** 「経歴」：段落は空行区切り */
  career: string;
  /** 「主な実績」：1行1件 */
  achievements: string[];
  /** 「方針の見出し」：「EDITORIAL POLICY（執筆・検証スタンス）」の形なら英字と日本語に分けて表示 */
  policyHeading: string;
  /** 「方針1・2の見出し／本文」。どちらも空の方針は入れない */
  policies: { title: string; body: string }[];
  /** 「メッセージ」 */
  message: string;
}

export interface PostsCache {
  generatedAt: string;
  posts: Post[];
  categories: Category[];
  /** 2026-10-12追加。古いキャッシュではundefined */
  subcategories?: Subcategory[];
  tags: Tag[];
  authors: Author[];
  error?: string;
}

export interface TocItem {
  anchor: string;
  text: string;
  level: number;
  children: TocItem[];
}

// ------------------------------------------------------------
// .notion-cache/resources.json （scripts/fetch-notion-resources.mjs が生成）の型定義。
// こちらもスクリプト側（JS）と二重管理なので、片方を変えたらもう片方も直すこと。
// ------------------------------------------------------------

export interface Resource {
  id: string;
  slug: string;
  title: string;
  /** 資料説明（本文に表示する説明文） */
  description: string;
  /** ディスクリプション（SEO用メタディスクリプション。未入力ならdescriptionを流用） */
  metaDescription: string;
  tags: string[];
  /** 「マスタータグ」DBとのリレーションから解決した単一の主タグ（未設定ならnull） */
  mainTag: string | null;
  /** 「マスターカテゴリ」DBとのリレーションから解決したカテゴリ名（未設定ならnull） */
  category: string | null;
  /** 「サブカテゴリ」リレーション（マスターサブカテゴリDB）のページID（複数可）。古いキャッシュではundefined */
  subcategoryIds?: string[];
  /** 「課題」（2026-12-17〜。マルチセレクト）。古いキャッシュではundefined */
  issues?: string[];
  /** 「施策」（2026-12-17〜。業務クラスターからのロールアップ）。古いキャッシュではundefined */
  measures?: string[];
  /** 「執筆者リスト」DBとのリレーションから解決した執筆者名（単一選択想定。未設定ならnull）。 */
  author: string | null;
  /** 「ターゲット・目次」を1行ずつに分割した配列。1行目を見出し、2行目以降を箇条書きとして表示する。 */
  targetToc: string[];
  publishedAt: string;
  updatedAt: string;
  /** Notionの「更新日」に入力された日付。空ならnull（古いキャッシュではundefined） */
  updatedDate?: string | null;
  /** 一覧・詳細ページの見出し画像。資料ファイル（PDF）の1ページ目を自動キャプチャしたもの（旧「資料サムネイル」プロパティは廃止）。PDF以外や生成失敗時はnull */
  thumbnail: string | null;
  /** 資料本体ファイルの配信パス。Notion側に「資料ファイル」プロパティが無い間はnull */
  fileUrl: string | null;
  /** 資料ファイル（PDF）の1ページ目を自動キャプチャした表紙画像。PDF以外やキャプチャ失敗時はnull */
  coverImage: string | null;
  /** 「抜粋ページ」で指定したページ番号を自動キャプチャした画像（指定順）。未指定なら空配列 */
  excerptImages: string[];
  /** 記事のCTA用の小さい画像（横640px）。「抜粋ページ」の1つめ、無ければ表紙。PDFが無いときはnull（古いキャッシュではundefined） */
  ctaImage?: string | null;
  /** 「トップ掲載」（数値）。1 = トップ02エリアの大きい枠、2・3 = 小さい枠。未設定ならnull（古いキャッシュではundefinedの場合あり） */
  homeOrder?: number | null;
  /** 「ファイル形式」（例: PDF・スプレッドシート/Excel）。トップの新着資料に表示。未設定なら空文字（古いキャッシュではundefined） */
  fileFormat?: string;
  /** 「トップ用キャッチ」。トップの大きい枠のタイトル上に出す一文。未設定なら空文字 */
  homeCatch?: string;
  /** 「内容物」（例: 管理シート＋16ページの使い方ガイド）。トップの大きい枠に表示。未設定なら空文字 */
  contents?: string;
  /** 「CTA説明文」（2026-11-08）。記事内の資料CTAに出す短い説明。未設定なら空文字（古いキャッシュではundefined） */
  ctaDescription?: string;
  /** 資料DBページ本文のブロック（記事と同じ形式）。見出し・リストなど自由に構成できる可変セクション用。 */
  blocks: BlockNode[];
}

export interface ResourcesCache {
  generatedAt: string;
  resources: Resource[];
  error?: string;
}

// ------------------------------------------------------------
// .notion-cache/tools.json （scripts/fetch-notion-tools.mjs が生成）の型定義。
// スクリプト側（JS）と二重管理なので、片方を変えたらもう片方も直すこと。
// ------------------------------------------------------------

export interface Tool {
  id: string;
  /** /tools/{slug} のURL。対応するページ src/pages/tools/{slug}.astro が存在するツールだけがキャッシュに入る */
  slug: string;
  href: string;
  title: string;
  /** 説明文（一覧・サンクスページ・CTA用の通常の長さ） */
  description: string;
  /** 「短い説明」（ヘッダー・フッター・トップ用）。未入力なら空文字（表示側で説明文の冒頭を使う） */
  shortDescription: string;
  /** ツールDB「SEOタイトル」（2026-11-06）。<title> 用。未入力なら null（ページのコードに書いたタイトルを使う） */
  seoTitle?: string | null;
  /** ツールDB「ディスクリプション」（2026-11-06）。meta description 用。未入力なら null */
  metaDescription?: string | null;
  ctaLabel: string;
  duration: string | null;
  /** アイコンの配信パス（public/images/tool-icons/ 配下）。未設定・見つからない場合は null */
  icon: string | null;
  /** 「マスターカテゴリ」DBとのリレーションから解決したカテゴリ名の先頭1件 */
  category: string | null;
  /** 全カテゴリ名（複数選択可。絞り込みはこちらを使う） */
  categories: string[];
  /** 「マスタータグ」DBとのリレーションの先頭1件（カードのバッジ表示） */
  tag: string | null;
  tags: string[];
  order: number | null;
}

export interface ToolsCache {
  generatedAt: string;
  tools: Tool[];
  error?: string;
}
