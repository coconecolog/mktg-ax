// ツールページ下部（ToolFooter.astro）に出す「よくある質問」と「関連資料・記事」。
// キーはツールのURL（/tools/〇〇）。質問・関連資料を変えるときはここだけ編集する。
// type: "resource" = 資料（黒いラベル「資料」）／ "post" = 記事（枠線のラベル「記事」）

export interface ToolFaqItem {
  question: string;
  answer: string;
}

export interface ToolRelatedItem {
  type: "resource" | "post" | "kit";
  title: string;
  href: string;
}

export interface ToolFooterData {
  faq: ToolFaqItem[];
  related: ToolRelatedItem[];
}

export const TOOL_FOOTER: Record<string, ToolFooterData> = {
  "/tools/ma-selection": {
    faq: [
      {
        question: "どの製品から選んでいますか？",
        answer:
          "導入サイト数の上位10製品（HubSpot・BowNow・Account Engagement・Adobe Marketo Engage・b→dash・KASIKA・SATORI・List Finder・Kairos3 Marketing・SHANON MARKETING PLATFORM）です。b→dashはBtoC向け、KASIKAは住宅・不動産向けのため、候補には出していません。",
      },
      {
        question: "料金はいつの情報ですか？",
        answer:
          "各社の公式サイトなどの公開情報を、2026年11月5日に調べたものです（税別）。半年に1回、調べ直します。リード数やPVによる従量の加算は含まないので、契約の前に各社で確かめてください。",
      },
      {
        question: "「年に増やせそうな受注数」は何件にすればよいですか？",
        answer:
          "寝ているリストから、MAで追い続けて受注に戻せそうな件数です。確かな目安はないので、0件から順に動かし、上限と製品の年額が釣り合う件数が現実的かを考えてください。",
      },
      {
        question: "料金が「問い合わせ」の製品はどう比べればよいですか？",
        answer:
          "出せる上限の額を伝えて見積もりをとり、年額（月額×12＋初期費用）で上限と比べてください。",
      },
    ],
    related: [],
  },
  "/tools/inhouse-vs-outsource": {
    faq: [
      {
        question: "内製の月次コストには何が含まれますか？",
        answer:
          "想定年収を12で割った額に、社会保険料などの法定福利費として約15%を上乗せしています。教育費や設備費は含まないため、必要なら採用初期費用に足してください。",
      },
      {
        question: "外注すれば社内の手間はかかりませんか？",
        answer:
          "かかります。依頼・確認・社内の調整の時間は残ります。その時間分の人件費を外注月額に足すと、より実態に近い比較になります。",
      },
      {
        question: "業務の一部だけを外注する場合は？",
        answer: "外注する範囲の月額を外注側に、内製側には担当者がその業務にかける割合分の年収を入れてください。",
      },
      {
        question: "採用できるまでの期間はどう考えればよいですか？",
        answer: "採用して立ち上がるまでに数か月かかる場合、その間は外注で埋める費用か、成果が出ない期間として見込んでください。",
      },
    ],
    // 2026-11-03：関連はツールの直下（tool-next-steps.ts）と、ツールDBのカテゴリの記事・資料（ToolFooter の lab）で出す
    related: [],
  },

  "/tools/seo-aeo-aio-check": {
    faq: [
      {
        question: "何点あれば十分ですか？",
        answer:
          "合計点より、3つの分類ごとの点を見てください。SEOが満点でも、AEO・AIO/GEOが低ければ、AIの回答に自社のページが引用されにくい状態です。",
      },
      {
        question: "BtoBのサイトでもAEO・AIOへの対応は必要ですか？",
        answer:
          "比較検討の前に、用語や選び方をAIに聞いて調べる担当者もいます。その回答に自社の説明が出るかどうかが、最初の接点になります。FAQや結論を先に書くなど、SEOの延長でできる項目から始めてください。",
      },
      {
        question: "「独自データや一次情報」には何を載せればよいですか？",
        answer:
          "自社の受注データから出した数字、導入事例、自社で行った調査の結果などです。ほかのサイトにない情報ほど、引用の元として選ばれやすくなります。",
      },
      {
        question: "llms.txtは設置すべきですか？",
        answer:
          "llms.txtは、サイトの概要と主なページをAI向けにまとめたテキストファイルです。効果はまだ定まっていないため、ほかの項目を済ませてからで構いません。",
      },
    ],
    // 2026-11-03：関連はツールの直下（tool-next-steps.ts）と、ツールDBのカテゴリの記事・資料（ToolFooter の lab）で出す
    related: [],
  },

};
