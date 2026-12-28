// 事例検索（/cases）のデータ。元データはNotionの「事例DB」。
// scripts/fetch-notion-cases.mjs が書き出す .notion-cache/cases.json を読むだけ（2026-12-27、直接書く形から変更）。
import fs from "node:fs";
import path from "node:path";

// 名前はNotionの選択肢名と完全一致させること
export const INDUSTRIES = ["製造", "建設", "卸・小売", "飲食・宿泊", "医療・福祉", "IT", "その他サービス", "その他"];
export const SIZES = ["〜20名", "21〜50名", "51〜100名", "101〜300名", "301名〜"];
export const DEALS = ["BtoB", "BtoC", "両方"];

export interface CaseCard { label: string; title: string; body: string }
/** 本文の1かたまり。文字列は段落、head・body はコールアウト（どちらもHTML。strong と br だけ） */
export type CaseBlock = string | { head: string; body: string[] };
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
  /** 1つめを、一覧カードの大きな数字に使う */
  results: { label: string; value: string; when: string }[];
  /** マネできるポイント。記事があれば、各章の終わりに順番に出す */
  tips: CaseCard[];
  /** MeerKitLabの見解（ページの本文）。段落とコールアウトを書かれた順に持つ */
  article?: { heading: string; lead: CaseBlock[]; sections: { heading: string; paragraphs: CaseBlock[] }[] } | null;
  before: CaseCard[];
  did: CaseCard[];
  after: CaseCard[];
  flow: { title: string; note: string }[];
  profile: { label: string; value: string; href?: string }[];
  sources: { label: string; note: string; href: string }[];
  /** Notionの「CTA1」〜「CTA3」。関連する記事・資料に出すページのURL（サイトかNotion）。全部空なら自動で選ぶ */
  ctas?: string[];
  description: string;
  publishedAt: string;
  checkedAt: string;
}

function load(): CaseStudy[] {
  const file = path.resolve(process.cwd(), ".notion-cache/cases.json");
  if (!fs.existsSync(file)) return [];
  return (JSON.parse(fs.readFileSync(file, "utf-8")) as { cases: CaseStudy[] }).cases;
}

export const CASES: CaseStudy[] = load();
