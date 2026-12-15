import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../src/worker.js";

function env(overrides = {}) {
  return {
    ASSETS: { fetch: async () => new Response("asset", { status: 200 }) },
    LICENCE: { fetch: async (request) => new Response(`licence:${new URL(request.url).pathname}`, { status: 200 }) },
    ...overrides,
  };
}

test("the landing has no Buy, price or paid-fix copy, and points the hero button at the free scan", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const visible = html.replace(/<style[\s\S]*?<\/style>/g, " ");
  const withoutBrief = visible.replace(/<section id="brief"[\s\S]*?<\/section>/, " ");
  assert.match(html, /href="#scan">Run the free scan</);
  assert.doesNotMatch(html, /href="\/buy"/);
  assert.doesNotMatch(withoutBrief, /£179|£1,500|£3,500|Buy a licence|reviewable patch|Get the patch|#pricing|#licence|licence key/i);
  assert.doesNotMatch(withoutBrief, /[\u2014\u2013\u00b7]/);
});

test("sub-nav, footer and past-deadline badges, with the Gemini API card unchanged", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /href="#report">Sample report</);
  assert.match(html, /href="#scan">Run the free scan</);
  assert.match(html, /href="https:\/\/fieldwork\.burntandtoast\.com\/\?utm_source=lastorders&amp;utm_medium=footer"[^>]*>/);
  assert.match(html, /<span class="foot-label">AI Fieldwork<\/span><span class="foot-desc">A practical AI course<\/span>/);
  assert.match(html, /burntandtoast\/lastorders@v0\.4\.14/);
  assert.equal((html.match(/<span class="next passed">Passed<\/span>/g) || []).length, 2);
  assert.match(html, /<span class="next">Next up<\/span><b>30 Nov 2026</);
  assert.doesNotMatch(html, /That's days away/);
  const dec = html.slice(html.indexOf("<b>1 Dec 2026</b>"), html.indexOf("<b>1 Dec 2026</b>") + 700);
  assert.match(dec, /automatically routes the request and bills the replacement/);
  assert.match(dec, /gemini-2\.5-pro<\/code> routes to <code>gemini-3\.8-flash/);
});

test("/buy always redirects to the free scan and never starts checkout", async () => {
  const closed = await worker.fetch(new Request("https://lastorders.example/buy?repo=github.com/acme/shop"), env());
  assert.equal(closed.status, 302);
  assert.equal(closed.headers.get("location"), "https://lastorders.example/#scan");

  const slashed = await worker.fetch(new Request("https://lastorders.example/buy/"), env());
  assert.equal(slashed.status, 302);
  assert.equal(slashed.headers.get("location"), "https://lastorders.example/#scan");

  const evenIfOpen = await worker.fetch(new Request("https://lastorders.example/buy?repo=github.com/acme/shop"), env({ BUY_OPEN: "1" }));
  assert.equal(evenIfOpen.status, 302);
  assert.equal(evenIfOpen.headers.get("location"), "https://lastorders.example/#scan");
});

test("terms, success and cancel still reach the licence Worker", async () => {
  for (const path of ["/terms", "/success", "/cancel"]) {
    const res = await worker.fetch(new Request(`https://lastorders.example${path}`), env());
    assert.equal(res.status, 200);
    assert.equal(await res.text(), `licence:${path}`);
  }
});

test("head carries a large share image for LinkedIn and X", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const head = html.slice(0, html.indexOf("</head>"));
  const meta = (attr, key) => head.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)">`))?.[1];
  assert.equal(meta("property", "og:image"), "https://lastorders.burntandtoast.com/og.png");
  assert.equal(meta("property", "og:image:type"), "image/png");
  assert.equal(meta("property", "og:image:width"), "1200");
  assert.equal(meta("property", "og:image:height"), "630");
  assert.ok(meta("property", "og:image:alt")?.length > 20);
  assert.equal(meta("name", "twitter:card"), "summary_large_image");
  assert.equal(meta("name", "twitter:image"), "https://lastorders.burntandtoast.com/og.png");
  assert.ok(meta("name", "twitter:image:alt")?.length > 20);
  const png = readFileSync(new URL("../public/og.png", import.meta.url));
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  assert.ok(png.length < 300 * 1024);
});

test("/faq redirects (301) to the FAQ section on the home page", async () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /<section id="faq">/);
  for (const path of ["/faq", "/faq/"]) {
    const res = await worker.fetch(new Request(`https://lastorders.example${path}`), env());
    assert.equal(res.status, 301);
    assert.equal(res.headers.get("location"), "https://lastorders.example/#faq");
  }
  const toml = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.match(toml, /run_worker_first = \[[^\]]*"\/faq"/);
});

test("post-scan Brief is the only button; Listing Writer is a quiet sentence under it", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const brief = html.slice(html.indexOf('<section id="brief"'), html.indexOf('<section class="contact">'));
  const hrefs = [...brief.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replaceAll("&amp;", "&"));
  assert.deepEqual(hrefs, [
    "https://burntandtoast.com/brief/lo?utm_source=lastorders&utm_medium=web&utm_campaign=lo-scan-brief-2026-11&utm_content=post-scan",
    "https://kits.burntandtoast.com/estate-agents/kits/listing-writer?utm_source=lastorders&utm_medium=web&utm_campaign=lo-scan-brief-2026-11&utm_content=listing-writer",
  ]);
  assert.match(brief, /<h2 id="brief-title">Scan done\. Want the next one\?<\/h2>/);
  assert.match(brief, /The Burnt Brief is the studio’s free Monday note on AI that actually ships — retiring models, tools you can run yourself, and the odd kit when it’s useful\. No spam\./);
  assert.match(brief, /<a class="btn" href="[^"]+">Get The Burnt Brief<\/a>/);
  assert.match(brief, /<p class="brief-also"><a href="[^"]+">Writing Rightmove copy after the scan\? Listing Writer turns a fact sheet into portal-ready wording with a compliance check — £29, instant download\.<\/a><\/p>/);
  assert.equal((brief.match(/class="btn"/g) || []).length, 1);
  assert.doesNotMatch(brief, /waitlist/i);
  assert.ok(brief.indexOf('class="btn"') < brief.indexOf('class="brief-also"'));
});

test("public pages have a self-canonical; robots.txt points at sitemap.xml, which lists only public pages", () => {
  const read = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8");
  assert.match(read("index.html"), /<link rel="canonical" href="https:\/\/lastorders\.burntandtoast\.com\/">/);
  assert.match(read("client-report-sample.html"), /<link rel='canonical' href='https:\/\/lastorders\.burntandtoast\.com\/client-report-sample'>/);
  assert.match(read("robots.txt"), /^Sitemap: https:\/\/lastorders\.burntandtoast\.com\/sitemap\.xml$/m);
  assert.match(read("robots.txt"), /^Disallow: \/buy$/m);
  const locs = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs, ["https://lastorders.burntandtoast.com/", "https://lastorders.burntandtoast.com/client-report-sample"]);
});

test("Before 1 December section lists the two Anthropic items and a scan button", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /href="#december-cliff">Before 1 December</);
  const section = html.slice(html.indexOf('id="december-cliff"'), html.indexOf('id="if-nothing"'));
  assert.match(section, /<h2>Before 1 December<\/h2>/);
  assert.doesNotMatch(section, /December cliff/);
  assert.match(section, /30 November 2026/);
  assert.match(section, /claude-sonnet-4-5-20250929/);
  assert.match(section, /claude-sonnet-5-5/);
  assert.match(section, /will return a 400 on API version 2026-10-21 or later/);
  assert.match(section, /href="#scan">Scan your repo</);
  assert.doesNotMatch(section, /Argon|Copilot|Kimi K3/);
  assert.doesNotMatch(section, /£|\$/);
  assert.doesNotMatch(section, /[\u2014\u2013\u00b7]/);
  // Keep the existing anchor; visible copy must not say December cliff
  const withoutStyle = html.replace(/<style[\s\S]*?<\/style>/g, " ");
  assert.doesNotMatch(withoutStyle, /December cliff/);
  const lede = html.slice(html.indexOf('<p class="lede">'), html.indexOf("</p>", html.indexOf('<p class="lede">')));
  assert.match(lede, /OpenAI switched off o1, o3-mini, o4-mini, gpt-3.5-turbo and some GPT-4o and GPT-4.1 snapshots on 23&nbsp;October 2026/);
  assert.match(lede, /The rest of GPT-4o and GPT-4.1 go on 14&nbsp;January 2027/);
  assert.doesNotMatch(lede, /switches off/);
  assert.doesNotMatch(html, /which is days away/);
  assert.match(html, /Those were switched off on 23 October 2026/);
  assert.match(html, /before 30 November, 1 December or 14 January/);
  assert.doesNotMatch(html, /before 20 October, 23 October or 14 January/);
  const oct23 = html.slice(html.indexOf("<b>23 Oct 2026</b>"), html.indexOf("<b>30 Nov 2026</b>"));
  assert.match(oct23, /were switched off/);
  assert.doesNotMatch(oct23, /are switched off/);
});

test("shutdown copy uses past tense for dates before 18 November 2026 and future tense after", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const card = (from, to) => html.slice(html.indexOf(from), to ? html.indexOf(to) : html.length);
  assert.match(card("<b>20 Oct 2026</b>", "<b>23 Oct 2026</b>"), /retired on Vertex AI/);
  assert.match(card("<b>23 Oct 2026</b>", "<b>30 Nov 2026</b>"), /were switched off/);
  assert.doesNotMatch(card("<b>23 Oct 2026</b>", "<b>30 Nov 2026</b>"), /are switched off|will be switched off/);
  assert.match(card("<b>1 Dec 2026</b>", "<b>11 Dec 2026</b>"), /chatgpt-image-latest<\/code> will be switched off/);
  assert.match(card("<b>11 Dec 2026</b>", "<b>6 Jan 2027</b>"), /snapshots will be switched off/);
  assert.match(card("<b>6 Jan 2027</b>", "<b>14 Jan 2027</b>"), /snapshots will be switched off/);
  assert.match(card("<b>14 Jan 2027</b>", "<b>20 Jan 2027</b>"), /snapshots will be removed/);
  assert.match(card("<b>20 Jan 2027</b>", "<b>10 Feb 2027</b>"), /models will be switched off/);
  const image2 = card("<b>10 Feb 2027</b>", "<b>26 Feb 2027</b>");
  assert.match(image2, /<span class="who">OpenAI<\/span><code>gpt-image-2<\/code> and <code>gpt-image-2-2026-04-21<\/code> will be switched off/);
  assert.match(image2, /Replacement: <code>gpt-image-2\.6-sunburst<\/code> or <code>gpt-image-2\.6-flare<\/code>/);
  assert.ok(html.indexOf("<b>20 Jan 2027</b>") < html.indexOf("<b>10 Feb 2027</b>"));
  assert.ok(html.indexOf("<b>10 Feb 2027</b>") < html.indexOf("<b>26 Feb 2027</b>"));
  assert.match(card("<b>26 Feb 2027</b>", "<b>1 Apr 2027</b>"), /will be switched off/);
  assert.match(card("<b>1 Apr 2027</b>", 'id="scan"'), /will be switched off/);
  const afterOct = html.slice(html.indexOf("<b>30 Nov 2026</b>"));
  assert.doesNotMatch(afterOct, /are switched off/);
  assert.match(html, /Your fine-tuned model will be switched off with its base model on 14 January/);
  assert.match(html, /they will be switched off on 14 January 2027/);
  assert.match(html, /Fine-tuned models built on those bases will be switched off on the same day/);
  assert.doesNotMatch(html, /is switched off with its base model/);
  assert.doesNotMatch(html, /they're switched off on 14 January/);
});

test("the expired early bird and done-for-you prices are gone", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /Early bird/);
  assert.doesNotMatch(html, /1,250/);
  assert.doesNotMatch(html, /booked by 31 Oct/);
  assert.doesNotMatch(html, /class="early"/);
  assert.doesNotMatch(html, /Done for you/);
  assert.doesNotMatch(html, /£1,500|£3,500/);
});
