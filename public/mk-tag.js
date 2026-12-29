// WebOpsKit のヒートマップ用：mk-tag.js のいちばん上に足す（iframe の判定で止まるより前）
// app.meerkitlab.com の枠の中で開かれたときだけ、ページの高さとクリック場所の位置を返す。計測は送らない
(function () {
  var APP = "https://app.meerkitlab.com";
  if (window.top === window.self) return;
  window.addEventListener("message", function (e) {
    if (e.origin !== APP || !e.data || e.data.type !== "mk-heat-req") return;
    var de = document.documentElement;
    var rects = {};
    (e.data.selectors || []).slice(0, 50).forEach(function (s) {
      try {
        var el = document.querySelector(s);
        if (!el) return;
        var r = el.getBoundingClientRect();
        rects[s] = { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
      } catch (_) {}
    });
    e.source.postMessage(
      { type: "mk-heat", width: de.clientWidth, height: Math.max(de.scrollHeight, document.body ? document.body.scrollHeight : 0), rects: rects },
      APP
    );
  });
})();


/*
 * MeerKitLab 独自タグ（WebOpsKit）
 * 1ページビューにつき1回だけ、ページを離れるときにまとめて送る。
 * 取るもの：クリック位置（要素＋要素内の位置）・デッドクリック・レイジクリック、スクロールの深さ、
 *   見出し（H2）ごとの到達と滞在時間、CTA・資料バナーの表示とクリック、フォームの項目ごとの離脱、
 *   実ユーザーの LCP・INP・CLS、流入元の種類、端末、初めての訪問か、ページの版（更新日）。
 * 取らないもの：検索クエリ、入力した値、個人を特定する情報、セッション録画、IPアドレス（受け口で保存しない）。
 */
(function () {
  "use strict";
  var script = document.currentScript;
  var ENDPOINT = (script && script.getAttribute("data-endpoint")) || "https://app.meerkitlab.com/collect";
  var HOST = (script && script.getAttribute("data-host")) || "meerkitlab.com";

  // 本番のサイト以外・ツールの中のiframe（ヒートマップの表示）・自動のアクセスでは計測しない
  if (location.hostname !== HOST) return;
  try {
    if (window.top !== window.self) return;
  } catch (e) {
    return;
  }
  // 運営者のアクセスは取らない：一度 ?notrack=1 を付けて開いたブラウザ（判定は Analytics.astro。GA4・Clarityと共通）
  if (window.__mkNoTrack) return;
  // 独自タグだけを止めるとき：一度 ?mk-optout=1 を付けて開くと、そのブラウザでは送らなくなる（?mk-optout=0 で戻す）
  try {
    var opt = new URLSearchParams(location.search).get("mk-optout");
    if (opt === "1") localStorage.setItem("mk_optout", "1");
    if (opt === "0") localStorage.removeItem("mk_optout");
    if (localStorage.getItem("mk_optout") === "1") return;
  } catch (e) {
    /* ローカルストレージが使えないときは続ける */
  }
  // ブラウザの「トラッキング拒否」を尊重する（個人情報保護方針に記載）
  if (navigator.globalPrivacyControl || navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
  if (navigator.webdriver || /bot|crawler|spider|headless|lighthouse/i.test(navigator.userAgent)) return;

  var t0 = Date.now();
  var MAX_CLICKS = 50;
  var data = {
    v: 1,
    url: location.origin + location.pathname,
    ref: refType(),
    utm: utm(),
    dev: innerWidth < 768 ? "sp" : innerWidth < 1024 ? "tablet" : "pc",
    vw: innerWidth,
    vh: innerHeight,
    nw: isNew(),
    ver: version(),
    clicks: [],
    scroll: 0,
    heads: [],
    cta: [],
    forms: [],
    lcp: null,
    inp: null,
    cls: 0,
  };

  // ---------- 流入元・初回・版 ----------
  function refType() {
    var r = document.referrer;
    if (!r) return { t: "direct", h: "" };
    var h = "";
    try {
      h = new URL(r).hostname.replace(/^www\./, "");
    } catch (e) {
      return { t: "other", h: "" };
    }
    var t = "referral";
    if (h === location.hostname.replace(/^www\./, "")) t = "internal";
    else if (/(^|\.)(google\.|bing\.com|yahoo\.co|search\.yahoo|duckduckgo\.com|ecosia\.org|baidu\.com|naver\.com)/.test(h)) t = "search";
    else if (/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai|you\.com|phind\.com)$/.test(h)) t = "ai";
    else if (/(^|\.)(t\.co|x\.com|twitter\.com|facebook\.com|instagram\.com|threads\.net|linkedin\.com|lnkd\.in|note\.com|youtube\.com|b\.hatena\.ne\.jp)$/.test(h)) t = "sns";
    if (/(^|\.)gemini\.google\.com$/.test(h)) t = "ai";
    return { t: t, h: t === "internal" ? "" : h };
  }
  function utm() {
    var p = new URLSearchParams(location.search);
    var s = p.get("utm_source");
    var m = p.get("utm_medium");
    return s || m ? { s: (s || "").slice(0, 60), m: (m || "").slice(0, 60) } : null;
  }
  function isNew() {
    try {
      var seen = localStorage.getItem("mk_seen");
      if (!seen) localStorage.setItem("mk_seen", "1");
      return !seen;
    } catch (e) {
      return null;
    }
  }
  function version() {
    var m = document.querySelector('meta[property="article:modified_time"]');
    return m ? (m.getAttribute("content") || "").slice(0, 10) : null;
  }

  // ---------- クリック ----------
  var INTERACTIVE = "a,button,input,select,textarea,label,summary,details,[role=button],[role=link],[onclick],[tabindex]";
  function selector(el) {
    var parts = [];
    while (el && el.nodeType === 1 && el !== document.body && parts.length < 6) {
      if (el.id && /^[A-Za-z][\w-]*$/.test(el.id)) {
        parts.unshift("#" + el.id);
        break;
      }
      var tag = el.tagName.toLowerCase();
      var i = 1;
      var s = el;
      while ((s = s.previousElementSibling)) if (s.tagName === el.tagName) i++;
      parts.unshift(tag + ":nth-of-type(" + i + ")");
      el = el.parentElement;
    }
    return parts.join(">");
  }
  var recent = [];
  document.addEventListener(
    "click",
    function (e) {
      if (data.clicks.length >= MAX_CLICKS) return;
      var el = e.target && e.target.nodeType === 1 ? e.target : e.target && e.target.parentElement;
      if (!el) return;
      var r = el.getBoundingClientRect();
      var now = Date.now();
      recent = recent.filter(function (c) {
        return now - c.t < 1000 && Math.abs(c.x - e.clientX) < 30 && Math.abs(c.y - e.clientY) < 30;
      });
      recent.push({ t: now, x: e.clientX, y: e.clientY });
      data.clicks.push({
        s: selector(el),
        x: r.width ? Math.round(((e.clientX - r.left) / r.width) * 1000) / 1000 : 0,
        y: r.height ? Math.round(((e.clientY - r.top) / r.height) * 1000) / 1000 : 0,
        t: Math.round((now - t0) / 100) / 10,
        d: el.closest(INTERACTIVE) ? 0 : 1, // デッドクリック（押せない場所）
        r: recent.length >= 3 ? 1 : 0, // レイジクリック（1秒以内に同じ場所を3回以上）
      });
    },
    true,
  );

  // ---------- スクロール ----------
  function onScroll() {
    var h = document.documentElement.scrollHeight;
    if (h > 0) {
      var p = Math.min(100, Math.round(((scrollY + innerHeight) / h) * 100));
      if (p > data.scroll) data.scroll = p;
    }
  }
  addEventListener("scroll", onScroll, { passive: true });

  // ---------- 見出し・CTA（読み込みが終わってから探す） ----------
  var heads = [];
  var current = -1;
  var currentSince = 0;
  function tickHeads() {
    var mid = innerHeight / 2;
    var idx = -1;
    for (var i = 0; i < heads.length; i++) {
      var top = heads[i].el.getBoundingClientRect().top;
      if (top < innerHeight) heads[i].reach = 1;
      if (top <= mid) idx = i;
    }
    var now = Date.now();
    if (idx !== current) {
      if (current >= 0 && !document.hidden) heads[current].ms += now - currentSince;
      current = idx;
      currentSince = now;
    }
  }
  function flushHead() {
    if (current >= 0) heads[current].ms += Date.now() - currentSince;
    currentSince = Date.now();
  }

  var ctas = [];
  function setup() {
    var root = document.querySelector("main") || document.body;
    var hs = root.querySelectorAll("h2");
    for (var i = 0; i < hs.length && i < 40; i++)
      heads.push({ el: hs[i], t: (hs[i].textContent || "").replace(/\s+/g, " ").trim().slice(0, 80), reach: 0, ms: 0 });
    addEventListener("scroll", tickHeads, { passive: true });
    tickHeads();

    // CTA：data-mk-cta を付けた要素。なければ、資料・ツールへのリンクを自動で拾う
    var list = root.querySelectorAll('[data-mk-cta],a[href*="/lab/whitepapers/"],a[href^="/tools/"],a[href*="meerkitlab.com/tools/"]');
    var seen = {};
    for (var j = 0; j < list.length && ctas.length < 30; j++) {
      var el = list[j];
      var id = el.getAttribute("data-mk-cta") || (el.getAttribute("href") || "").replace(/^https?:\/\/[^/]+/, "").split(/[?#]/)[0];
      if (!id) continue;
      var key = id + "|" + (seen[id] = (seen[id] || 0) + 1);
      ctas.push({ el: el, id: id, n: seen[id], seen: 0, click: 0, key: key });
    }
    if ("IntersectionObserver" in window && ctas.length) {
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting && en.intersectionRatio >= 0.5) {
              en.target.__mk.seen = 1;
              io.unobserve(en.target);
            }
          });
        },
        { threshold: [0.5] },
      );
      ctas.forEach(function (c) {
        c.el.__mk = c;
        io.observe(c.el);
        c.el.addEventListener("click", function () {
          c.click = 1;
        });
      });
    }

    // フォーム：項目の名前だけを記録する（入力した値は取らない）
    var fs = document.querySelectorAll("form");
    for (var k = 0; k < fs.length && k < 5; k++)
      (function (f) {
        var rec = { id: f.id || f.getAttribute("name") || f.getAttribute("action") || "form" + k, fields: [], sent: 0 };
        f.addEventListener("focusin", function (e) {
          var n = e.target && (e.target.name || e.target.id);
          if (n && rec.fields[rec.fields.length - 1] !== n && rec.fields.length < 30) rec.fields.push(String(n).slice(0, 40));
          if (data.forms.indexOf(rec) < 0) data.forms.push(rec);
        });
        f.addEventListener("submit", function () {
          rec.sent = 1;
          if (data.forms.indexOf(rec) < 0) data.forms.push(rec);
        });
      })(fs[k]);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
  else setup();

  // ---------- 表示速度（LCP・INP・CLS） ----------
  function observe(type, cb, opts) {
    try {
      var po = new PerformanceObserver(function (l) {
        l.getEntries().forEach(cb);
      });
      po.observe(Object.assign({ type: type, buffered: true }, opts || {}));
    } catch (e) {
      /* 対応していないブラウザ */
    }
  }
  observe("largest-contentful-paint", function (e) {
    data.lcp = Math.round(e.startTime);
  });
  var clsWin = 0;
  var clsLast = 0;
  var clsFirst = 0;
  observe("layout-shift", function (e) {
    if (e.hadRecentInput) return;
    if (clsWin && e.startTime - clsLast < 1000 && e.startTime - clsFirst < 5000) clsWin += e.value;
    else {
      clsWin = e.value;
      clsFirst = e.startTime;
    }
    clsLast = e.startTime;
    if (clsWin > data.cls) data.cls = Math.round(clsWin * 1000) / 1000;
  });
  observe(
    "event",
    function (e) {
      if (e.interactionId && (data.inp === null || e.duration > data.inp)) data.inp = Math.round(e.duration);
    },
    { durationThreshold: 40 },
  );

  // ---------- 送信（1ページビュー1回） ----------
  var sent = false;
  function send() {
    if (sent) return;
    sent = true;
    flushHead();
    onScroll();
    data.dur = Math.round((Date.now() - t0) / 1000);
    data.heads = heads.map(function (h) {
      return { t: h.t, r: h.reach, ms: h.ms };
    });
    data.cta = ctas.map(function (c) {
      return { id: c.id, n: c.n, s: c.seen, c: c.click };
    });
    var body = JSON.stringify(data);
    try {
      if (!(navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, body)))
        fetch(ENDPOINT, { method: "POST", body: body, keepalive: true, mode: "no-cors" });
    } catch (e) {
      /* 送れなくても画面には影響させない */
    }
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") send();
    else currentSince = Date.now();
  });
  addEventListener("pagehide", send);
})();
