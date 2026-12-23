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

/** 一覧カードで、文字の右下に置くときの絵の大きさと位置（カードの幅・高さに対する割合。絵の余白が違うため、絵ごとに決める） */
const CARD_POSITION: Record<string, string> = {
  budget: "width:84%;left:26%;top:24%",
  content: "width:74%;left:29%;top:35%",
  form: "width:104%;left:6%;top:18%",
  laptop: "width:81%;left:21%;top:29%",
  mail: "width:126%;left:5%;top:4%",
  strategy: "width:84%;left:24%;top:26%",
};
export const cardPositionFor = (src: string) => CARD_POSITION[src.replace(/^.*\/|\.png$/g, "")] ?? "width:80%;left:20%;top:20%";

/** 一覧カードの大きい文字のサイズ（カード幅に対する%）。長い言葉ほど小さくし、15文字くらいまで1行に収める */
export const cardTitleSize = (text: string) => {
  const length = [...text].reduce((n, ch) => n + (/[\x20-\x7e]/.test(ch) ? 0.6 : 1), 0);
  return Math.max(5.4, Math.min(8, 84 / length)).toFixed(2);
};

export const formatDate = (iso: string) => {
  const p = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const get = (type: string) => p.find((x) => x.type === type)?.value ?? "";
  return `${get("year")}.${get("month")}.${get("day")}`;
};
