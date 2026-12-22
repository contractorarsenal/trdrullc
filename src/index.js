// Cloudflare Worker entry point for traderullc.
//
// Serves the static site through the ASSETS binding and handles /checkout
// server-side. wrangler.toml run_worker_first lists the only paths that come
// through this fetch handler (home page language, checkout, support, video); everything else is
// served directly from static assets.
//
// /checkout is an uncached 302 redirect to a Full Access checkout picked by the rotation below. Prefetch and
// HEAD/OPTIONS get an empty 204 so Whop is not opened before someone actually taps.
//
// The whole route is held closed unless the FULL_CHECKOUT_OPEN var is "true".
//
// Rotation: the main site alternates 1 regular checkout, 1 affiliate checkout, counted per actual checkout
// click (not per page load). Pages keep <a data-checkout href="/checkout">; a click asks POST /checkout/next
// which link is next (one atomic count), and the page then follows that link as a normal anchor click so the
// Whop Pixel can add the visitor to it (a redirect through /checkout cannot carry that tag). If the script or
// that request fails, /checkout itself rotates the same way, so a button always works.
//
// /dcj is the same homepage (built once, in index.html and es/index.html) served by this Worker with every
// buy button pointing straight at the affiliate checkout, outside the rotation. Visiting it sets a 30 day
// cookie (tu_aff) that keeps that visitor on the affiliate checkout on every page, including /call-booked/.
//
// While FULL_CHECKOUT_OPEN is not "true", links stay on /checkout, which answers "not open yet".

import { handleSupport } from "./support.js";
import { pixelHead } from "./pixel.js";

const FULL_PLAN = "https://whop.com/checkout/plan_ZGMrESSXs8qbw";
const AFFILIATE_URL = `${FULL_PLAN}?a=dotcomjay`; // the Full Access plan with the affiliate code
const REGULAR_URL = FULL_PLAN; // the same plan and price, no affiliate code

// Checkout rotation: every 7 clicks, 5 get the regular link and 2 get the affiliate link, spread out:
// regular, regular, AFFILIATE, regular, regular, AFFILIATE, regular. The position comes from the shared D1
// counter (checkout_counter), advanced atomically once per click. Prefetches, bots and link
// previews do not use a slot, and any counter problem falls back to the affiliate link, so a visitor always gets
// a working checkout.
const CHECKOUT_CYCLE = 7;
const AFFILIATE_SLOTS = [3, 6]; // positions in the cycle that get the affiliate link
const AFFILIATE_COOKIE = "tu_aff";
const AFFILIATE_DAYS = 30;

// Visitors who came through /dcj stay on the affiliate checkout.
export const isAffiliateVisitor = (request) => /(?:^|;\s*)tu_aff=dcj(?:;|$)/.test(request.headers.get("Cookie") || "");
const NOT_A_PERSON = /bot|crawl|spider|preview|facebookexternalhit|slurp|headless|lighthouse|pingdom|monitor|curl|wget/i;

// Only the live site advances the shared counter. Preview versions (*.workers.dev) are bound to the same
// CHECKOUT_DB, so on any other address a click gets the affiliate fallback and the counter is never touched.
const COUNTED_HOSTS = new Set(["traderuinsider.com", "www.traderuinsider.com"]);
export const countsCheckout = (request) => COUNTED_HOSTS.has(new URL(request.url).hostname);

export async function nextCheckout(request, env) {
  const agent = request.headers.get("User-Agent") || "";
  if (!env.CHECKOUT_DB || !countsCheckout(request) || isPrefetchRequest(request) || !agent || NOT_A_PERSON.test(agent)) return AFFILIATE_URL;
  try {
    const row = await env.CHECKOUT_DB.prepare("UPDATE checkout_counter SET value = value + 1 WHERE id = 1 RETURNING value").first();
    if (!row || !Number.isInteger(row.value)) return AFFILIATE_URL;
    return AFFILIATE_SLOTS.includes(((row.value - 1) % CHECKOUT_CYCLE) + 1) ? AFFILIATE_URL : REGULAR_URL;
  } catch (err) {
    return AFFILIATE_URL;
  }
}

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache",
};

const ALLOW_HEADER = { Allow: "GET, HEAD, OPTIONS" };

// Ad IDs and UTMs are carried through to the checkout; nothing else is, and the affiliate code (a) is
// fixed in AFFILIATE_URL and can never be replaced from the address.
const TRACKING_PARAM = /^(utm_[a-z_]+|fbclid|ttclid|gclid|wbraid|gbraid|msclkid|twclid)$/i;
export function withTracking(base, params) {
  const out = new URL(base);
  for (const [key, value] of params) {
    if (TRACKING_PARAM.test(key) && value && value.length <= 512 && !out.searchParams.has(key)) out.searchParams.set(key, value);
  }
  return out.toString();
}

const MARK = 'href="/checkout" data-checkout';

// Serves a page from the static assets. Affiliate visitors (the /dcj route, or the tu_aff cookie) get every buy
// button pointing straight at the affiliate checkout while it is open; everyone else keeps the /checkout buttons,
// which rotate per click. The /dcj route also keeps its language links on /dcj, is not indexed, and sets the cookie.
export async function servePage(request, env, assetRequest = request, { dcj = false } = {}) {
  const res = await env.ASSETS.fetch(assetRequest);
  const html = (res.headers.get("Content-Type") || "").includes("text/html");
  if (request.method !== "GET" || res.status !== 200 || !html) return res;
  const affiliate = dcj || isAffiliateVisitor(request);
  let page = await res.text();
  if (affiliate && env.FULL_CHECKOUT_OPEN === "true") page = page.split(MARK).join(`href="${AFFILIATE_URL}" data-checkout`);
  if (dcj) {
    page = page
      .split('href="/?lang=en"').join('href="/dcj?lang=en"')
      .split('href="/?lang=es"').join('href="/dcj?lang=es"')
      .replace('<meta name="viewport"', '<meta name="robots" content="noindex,nofollow">\n<meta name="viewport"');
  }
  const headers = new Headers(res.headers);
  headers.delete("ETag");
  headers.delete("Content-Length");
  headers.set("Cache-Control", "private, no-cache");
  headers.set("Vary", "Cookie");
  if (dcj) headers.append("Set-Cookie", `${AFFILIATE_COOKIE}=dcj; Path=/; Max-Age=${AFFILIATE_DAYS * 86400}; SameSite=Lax; Secure`);
  return new Response(page, { status: 200, headers });
}

// POST /checkout/next: one click, one count. Answers which checkout link this click goes to.
async function handleCheckoutNext(request, env) {
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...NO_STORE_HEADERS } });
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { ...NO_STORE_HEADERS, Allow: "POST" } });
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json(403, { ok: false });
  if (env.FULL_CHECKOUT_OPEN !== "true") return json(503, { ok: false });
  const url = isAffiliateVisitor(request) ? AFFILIATE_URL : await nextCheckout(request, env);
  return json(200, { ok: true, url });
}
function isPrefetchRequest(request) {
  const headers = request.headers;
  const purpose = (
    headers.get("Sec-Purpose") ||
    headers.get("Purpose") ||
    headers.get("X-Moz-Purpose") ||
    ""
  ).toLowerCase();
  return purpose.includes("prefetch") || purpose.includes("preview");
}

async function handleCheckoutGet(request, env) {
  // Speculative/preloading requests (Chrome/Edge preload, Firefox link
  // prefetch, etc.) must not be sent to Whop early and must not use a slot.
  if (isPrefetchRequest(request)) {
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  }

  // Held closed: no redirect.
  if (env.FULL_CHECKOUT_OPEN !== "true") {
    return unavailable({ name: "Full Access", card: "pass-full", detail: "The $299.99 one-time membership" });
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: withTracking(isAffiliateVisitor(request) ? AFFILIATE_URL : await nextCheckout(request, env), new URL(request.url).searchParams),
      ...NO_STORE_HEADERS,
    },
  });
}

// /checkout/calls is the separate $99.99 every-two-weeks Starter Access subscription. Its Whop URL
// comes from the CHECKOUT_URL_CALLS var. It never falls back to a one-time checkout: with no valid URL of
// its own, or unless STARTER_CHECKOUT_OPEN is "true", it answers 503.
function callsDestination(env) {
  if (env.STARTER_CHECKOUT_OPEN !== "true") return null;
  const url = env.CHECKOUT_URL_CALLS;
  if (!url || !url.startsWith("https://whop.com/")) return null;
  if (url.startsWith(FULL_PLAN)) return null;
  return url;
}

const unavailablePage = ({ name, card, detail }) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex"><meta name="theme-color" content="#070708"><title>${name} checkout isn't open yet | Trader U</title>
${pixelHead()}
<style>
@font-face{font-family:Anton;src:url(/assets/fonts/anton-400.woff2) format('woff2');font-display:swap}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:radial-gradient(60% 45% at 50% 30%,#23130f,#070708 70%);color:#F5F3EE;font:17px/1.6 system-ui,sans-serif;text-align:center}
main{padding:32px 22px;max-width:420px}
img{width:150px;height:auto;filter:drop-shadow(0 24px 28px #000)}
h1{font:400 40px/1.02 Anton,'Arial Narrow',sans-serif;text-transform:uppercase;margin:16px 0 12px}
p{color:#A9A69F;margin:0 0 20px}
a{display:block;padding:16px;margin-top:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:14px;text-decoration:none;color:#F5F3EE;box-shadow:inset 0 0 0 1px rgba(255,255,255,.3)}
a.go{background:#FF5A36;color:#070708;box-shadow:none}
</style></head>
<body><main>
<img src="/assets/fx/${card}.webp" alt="" width="720" height="960">
<h1>${name} checkout isn't open yet</h1>
<p>Nothing was charged. ${detail} can't be bought online right now.</p>
<a class="go" href="/#pricing">Back to membership options</a>
<a href="/#support">Contact support</a>
</main></body></html>`;

function unavailable(product) {
  return new Response(unavailablePage(product), {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE_HEADERS },
  });
}

function handleCallsGet(request, env) {
  if (isPrefetchRequest(request)) {
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  }
  const destination = callsDestination(env);
  if (!destination) {
    return unavailable({ name: "Starter Access", card: "pass-calls", detail: "The $99.99 every 14 days membership" });
  }
  return new Response(null, {
    status: 302,
    headers: { Location: destination, ...NO_STORE_HEADERS },
  });
}

async function handleCheckout(request, env, onGet = handleCheckoutGet) {
  switch (request.method) {
    case "GET":
      return onGet(request, env);
    // HEAD/OPTIONS/anything else always get an empty, uncached response.
    case "HEAD":
      return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
    case "OPTIONS":
      return new Response(null, {
        status: 204,
        headers: { ...NO_STORE_HEADERS, ...ALLOW_HEADER },
      });
    default:
      return new Response(null, {
        status: 405,
        headers: { ...NO_STORE_HEADERS, ...ALLOW_HEADER },
      });
  }
}

// iPhone Safari only plays video from a server that answers byte-range requests, and static
// assets answer every request with the whole file, so ranges are cut here.
async function handleVideo(request, env) {
  const res = await env.ASSETS.fetch(request);
  if (request.method !== "GET" || res.status !== 200) return res;
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") || "");
  const headers = new Headers(res.headers);
  headers.set("Accept-Ranges", "bytes");
  if (!range || !(range[1] || range[2])) return new Response(res.body, { status: 200, headers });

  const body = await res.arrayBuffer();
  const size = body.byteLength;
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(body.slice(start, end + 1), { status: 206, headers });
}

const PAGES = new Set(["/", "/es/", "/join/", "/call-booked/"]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // The Spanish home page is es/index.html, shown at /?lang=es so the language switch keeps one address.
    if (url.pathname === "/" && url.searchParams.get("lang") === "es" && (request.method === "GET" || request.method === "HEAD")) {
      return servePage(request, env, new Request(new URL("/es/", url), request));
    }

    // /dcj: the same homepage, English or Spanish, every buy button on the affiliate checkout.
    if (url.pathname === "/dcj/") {
      return Response.redirect(new URL(`/dcj${url.search}`, url).toString(), 308);
    }
    if (url.pathname === "/dcj") {
      if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
      const home = new Request(new URL(url.searchParams.get("lang") === "es" ? "/es/" : "/", url), request);
      return servePage(request, env, home, { dcj: true });
    }

    if (PAGES.has(url.pathname)) {
      return servePage(request, env);
    }

    if (url.pathname === "/checkout/next") {
      return handleCheckoutNext(request, env);
    }

    if (url.pathname === "/checkout" || url.pathname === "/checkout/") {
      return handleCheckout(request, env);
    }

    if (url.pathname === "/checkout/calls") {
      return handleCheckout(request, env, handleCallsGet);
    }

    if (url.pathname === "/api/support") {
      return handleSupport(request, env);
    }

    if (url.pathname.startsWith("/assets/video/")) {
      return handleVideo(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};
