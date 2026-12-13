// Cloudflare Worker entry point for traderullc.
//
// Serves the static site through the ASSETS binding and handles /checkout
// server-side. wrangler.toml run_worker_first lists the only paths that come
// through this fetch handler (checkout, support, video); everything else is
// served directly from static assets.
//
// /checkout is an uncached 302 redirect. Eligible GET visits rotate across the
// regular checkout (CHECKOUT_URL below) and the affiliate checkout
// (CHECKOUT_URL_AFFILIATE secret), using the D1 counter. Instagram in-app
// browsers, HEAD/OPTIONS, prefetch, and any missing config or D1 failure use
// the regular checkout. There is no instruction page.
//
// The whole route is held closed unless the FULL_CHECKOUT_OPEN var is "true".

import { handleSupport } from "./support.js";

const CHECKOUT_URL = "https://whop.com/checkout/plan_ZGMrESSXs8qbw";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache",
};

const ALLOW_HEADER = { Allow: "GET, HEAD, OPTIONS" };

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

// Rotation: in each two-visit cycle, position 1 goes to the regular checkout
// and position 2 goes to the affiliate checkout (CHECKOUT_URL_AFFILIATE secret).
// The position comes from the shared D1 counter in checkout_counter
// (CHECKOUT_DB binding).
const CHECKOUT_CYCLE = 2;
const CHECKOUT_AFFILIATE_FIRST_SLOT = 2;

function isInstagramBrowser(request) {
  // Best-effort: Instagram's in-app browser identifies itself in the UA.
  return (request.headers.get("User-Agent") || "").includes("Instagram");
}

// Advances the counter atomically and returns the destination for this visit.
// Any missing config or D1 error falls back to the regular checkout.
async function chooseCheckoutDestination(env) {
  const affiliateUrl = env.CHECKOUT_URL_AFFILIATE;
  if (!affiliateUrl || !env.CHECKOUT_DB) {
    return CHECKOUT_URL;
  }

  try {
    const row = await env.CHECKOUT_DB.prepare(
      "UPDATE checkout_counter SET value = value + 1 WHERE id = 1 RETURNING value"
    ).first();
    if (!row || typeof row.value !== "number") {
      return CHECKOUT_URL;
    }
    const position = ((row.value - 1) % CHECKOUT_CYCLE) + 1;
    return position >= CHECKOUT_AFFILIATE_FIRST_SLOT ? affiliateUrl : CHECKOUT_URL;
  } catch (err) {
    return CHECKOUT_URL;
  }
}

async function handleCheckoutGet(request, env) {
  // Speculative/preloading requests (Chrome/Edge preload, Firefox link
  // prefetch, etc.) must not be sent to Whop early and must not use a slot.
  if (isPrefetchRequest(request)) {
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  }

  // Held closed: no redirect, and no rotation slot is used.
  if (env.FULL_CHECKOUT_OPEN !== "true") {
    return unavailable({ name: "Full Access", card: "pass-full", detail: "The $299 one-time membership" });
  }

  // Instagram in-app visitors always go straight to the regular checkout and
  // do not advance the counter.
  const destination = isInstagramBrowser(request)
    ? CHECKOUT_URL
    : await chooseCheckoutDestination(env);

  return new Response(null, {
    status: 302,
    headers: {
      Location: destination,
      ...NO_STORE_HEADERS,
    },
  });
}

// /checkout/calls is the separate $99.99 every-two-weeks Starter Access subscription. Its Whop URL
// comes from the CHECKOUT_URL_CALLS var. It never rotates, never touches the
// D1 counter, and never falls back to a one-time checkout: with no valid URL of
// its own, or unless STARTER_CHECKOUT_OPEN is "true", it answers 503.
function callsDestination(env) {
  if (env.STARTER_CHECKOUT_OPEN !== "true") return null;
  const url = env.CHECKOUT_URL_CALLS;
  if (!url || !url.startsWith("https://whop.com/")) return null;
  if (url === CHECKOUT_URL || url === env.CHECKOUT_URL_AFFILIATE) return null;
  return url;
}

const unavailablePage = ({ name, card, detail }) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex"><meta name="theme-color" content="#070708"><title>${name} checkout isn't open yet | Trader U</title>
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/checkout") {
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
