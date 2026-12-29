// 用語集（/lab/tag）の並び。施策（taxonomy.ts の MEASURES の slug）ごとに、タグの英字Slugを表示順に書く（2026-12-29〜）。
// 用語名はNotionのマスタータグから出す。用語ページがないSlugは出さない。ここに書いていないタグは「その他」に出る。
export const GLOSSARY: Record<string, string[]> = {
  "strategy": ["framework", "3c", "4p", "stp", "swot", "positioning-map", "persona", "jtbd", "n1-analysis", "kbf", "ksf-csf", "tam-sam-som", "b2b", "rice-ice"],
  "kpi-budget": ["kpi", "kgi", "kpi-tree", "okr", "roi", "ltv", "cac", "cpa", "cpl", "unit-economics", "advertising-expenses"],
  "content": ["white-paper"],
  "seo": ["seo", "aio-aeo"],
  "lead-gen": ["lead", "channel", "marketing-funnel", "customer-journey"],
  "email": ["email-marketing", "ma", "mql"],
  "crm": ["crm", "lead-time", "rfm-analysis", "abc"],
  "analysis": ["ga4", "looker-studio", "dashboard"],
  "org-sales": ["ax", "ai"],
  "team": ["skill-map"],
};
