// 検討用サイト（*.mktg-ax-422.pages.dev のプレビュー）だけに効く。本番（meerkitlab.com・mktg-ax-422.pages.dev）では何もしない。
// ・Cloudflare Access を通っていないアクセスは表示しない（Access を有効にするまでは誰にも見えない）
// ・フォームの送信（/api/）は本番のデータに混ざらないように止める
// ・検討用サイトに無いページは、今のサイトの同じURLへ送る
// 例：demo.mktg-ax-422.pages.dev（本番の mktg-ax-422.pages.dev は含まない）
const PREVIEW_HOST = /^[^.]+\.mktg-ax[^.]*\.pages\.dev$/;
const LIVE = "https://meerkitlab.com";

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (!PREVIEW_HOST.test(url.hostname)) return next();

  const headers = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };
  if (!request.headers.get("Cf-Access-Jwt-Assertion")) {
    return new Response("このサイトは関係者だけが見られます。", {
      status: 403,
      headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  if (url.pathname.startsWith("/api/")) {
    return Response.json({ ok: false, error: "検討用サイトでは送信できません。" }, { status: 503, headers });
  }

  const res = await next();
  const wantsPage = (request.headers.get("Accept") || "").includes("text/html");
  if (res.status === 404 && request.method === "GET" && wantsPage) {
    return Response.redirect(`${LIVE}${url.pathname}${url.search}`, 302);
  }
  const out = new Response(res.body, res);
  out.headers.set("X-Robots-Tag", headers["X-Robots-Tag"]);
  return out;
}
