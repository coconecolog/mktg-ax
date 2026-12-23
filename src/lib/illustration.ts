// 記事カード・記事ページの挿絵。施策ごとに1枚を割り当てる（画像は public/images/illustrations/）。
// 高解像度の元画像に差しかえるときは、同じファイル名で上書きする。
import { measureSlugs } from "@/data/taxonomy";

const BY_MEASURE: Record<string, string> = {
  strategy: "strategy",
  "kpi-budget": "budget",
  website: "laptop",
  content: "content",
  seo: "laptop",
  sns: "form",
  "lead-gen": "form",
  email: "mail",
  events: "form",
  crm: "mail",
  analysis: "laptop",
  "org-sales": "budget",
  team: "budget",
  outsourcing: "content",
};

export function illustrationFor(measures: string[] = []): string {
  const name = measureSlugs(measures).map((s) => BY_MEASURE[s]).find(Boolean) ?? "content";
  return `/images/illustrations/${name}.png`;
}

/** 記事ページのキービジュアルで、絵のどの高さを見せるか（大きく見切れる形で出すため、絵ごとに決める） */
const FOCUS_Y: Record<string, string> = { budget: "20%", laptop: "54%", strategy: "38%", mail: "46%", form: "42%", content: "34%" };
export const focusFor = (src: string) => FOCUS_Y[src.replace(/^.*\/|\.png$/g, "")] ?? "40%";

export const formatDate = (iso: string) => {
  const p = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const get = (type: string) => p.find((x) => x.type === type)?.value ?? "";
  return `${get("year")}.${get("month")}.${get("day")}`;
};
