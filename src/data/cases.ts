// 事例検索（/cases）のデータ。元データはNotionの「事例DB」。
// scripts/fetch-notion-cases.mjs が書き出す .notion-cache/cases.json を読むだけ（2026-12-27、直接書く形から変更）。
import fs from "node:fs";
import path from "node:path";

// 名前はNotionの選択肢名と完全一致させること
export const INDUSTRIES = ["製造", "建設", "卸・小売", "飲食・宿泊", "医療・福祉", "IT", "その他サービス", "その他"];
export const SIZES = ["〜20名", "21〜50名", "51〜100名", "101〜300名", "301名〜"];
export const DEALS = ["BtoB", "BtoC", "両方"];

/** 本文の1かたまり。文字列は段落、steps は番号付きの枠、head・body はコールアウト（どれもHTML。strong と br だけ） */
export type CaseBlock = string | { steps: { title: string; body: string[] }[] } | { head: string; body: string[] };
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
  summary: string;
  /** 向いている会社。要約の下にチェックリストで出す */
  fits: string[];
  /** 成果の数字。pre・unit は数字の前後に小さく出す。change は「AからB」の前と後（事例ページで → でつなぐ） */
  results: { label: string; pre: string; value: string; unit: string; change?: { pre: string; value: string; unit: string }[] | null; when: string; note: string }[];
  /** 編集部の見解（ページの本文）。段落などを書かれた順に持つ */
  article?: { heading: string; lead: CaseBlock[]; sections: { heading: string; paragraphs: CaseBlock[] }[] } | null;
  before: string[];
  did: string[];
  profile: { label: string; value: string; href?: string }[];
  /** date＝いつの記事か（例：2015年10月）。媒体名の横に出す */
  sources: { label: string; note: string; date: string; href: string }[];
  /** 事例DBの「CTA記事」。関連する記事・資料に出す記事のページID。空なら自動で選ぶ */
  ctaPostIds?: string[];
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
