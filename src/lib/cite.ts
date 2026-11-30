// 出典の番号（［1］・[1]）のリンク（2026-12-01〜）。
// 「出典」のリストで［n］から始まる行に id="cite-n" を付け、本文中の［n］をその行へのリンクにする。
// 出典の行が見つからない番号はリンクにしない（リンク切れを作らない）。
import type { BlockNode, RichTextItem } from "@/lib/types";

export const CITE_RE = /[［\[](\d{1,3})[］\]]/g;
const SOURCE_HEAD_RE = /^\s*[［\[](\d{1,3})[］\]]/;

export function citeId(n: number | string): string {
  return `cite-${n}`;
}

// リスト項目が出典の行（［n］から始まる）なら、その番号を返す
export function sourceNumber(items: RichTextItem[] | undefined): number | null {
  const plain = (items || []).map((r) => r.text).join("");
  const m = plain.match(SOURCE_HEAD_RE);
  return m ? Number(m[1]) : null;
}

// ブロック全体から、出典の行がある番号を集める
export function collectCites(blocks: BlockNode[] | undefined, out: number[] = []): number[] {
  for (const b of blocks || []) {
    if (b.type === "bulleted_list_item" || b.type === "numbered_list_item") {
      const n = sourceNumber(b.richText);
      if (n !== null && !out.includes(n)) out.push(n);
    }
    if (b.children) collectCites(b.children, out);
  }
  return out;
}
