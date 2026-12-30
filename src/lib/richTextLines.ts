import type { RichTextItem } from "@/lib/types";

// 1行目と、2行目以降に分ける（書式は残す）
export function splitFirstLine(items: RichTextItem[]): { head: RichTextItem[]; rest: RichTextItem[] } {
  const i = items.findIndex((r) => r.text.includes("\n"));
  if (i < 0) return { head: items, rest: [] };
  const at = items[i].text.indexOf("\n");
  const cut = (text: string) => ({ ...items[i], text });
  return {
    head: [...items.slice(0, i), cut(items[i].text.slice(0, at))].filter((r) => r.text),
    rest: [cut(items[i].text.slice(at + 1).replace(/^\n+/, "")), ...items.slice(i + 1)].filter((r) => r.text),
  };
}
