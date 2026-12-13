// Cloudflare Worker entry point for traderullc.
//
// Serves the static site through the ASSETS binding and handles /checkout
// server-side (see wrangler.toml: run_worker_first routes only /checkout
// through this fetch handler, everything else is served directly from
// static assets).
//
// /checkout is an uncached 302 redirect. Eligible GET visits rotate across the
// regular checkout (CHECKOUT_URL below) and the affiliate checkout
// (CHECKOUT_URL_AFFILIATE secret), using the D1 counter. Instagram in-app
// browsers, HEAD/OPTIONS, prefetch, and any missing config or D1 failure use
// the regular checkout. There is no instruction page.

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

// /checkout/calls is the separate $99.99 every-two-weeks subscription. Its Whop URL
// comes from the CHECKOUT_URL_CALLS secret. It never rotates, never touches the
// D1 counter, and never falls back to a one-time checkout: with no valid URL of
// its own it answers 503.
function callsDestination(env) {
  const url = env.CHECKOUT_URL_CALLS;
  if (!url || !url.startsWith("https://whop.com/")) return null;
  if (url === CHECKOUT_URL || url === env.CHECKOUT_URL_AFFILIATE) return null;
  return url;
}

const CALLS_UNAVAILABLE_PAGE = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Calls Only is not open yet | Trader U</title></head>
<body style="margin:0;background:#08080A;color:#F7F5F0;font:17px/1.6 system-ui,sans-serif;padding:64px 24px">
<h1>Calls Only checkout is not open yet.</h1>
<p>Nothing has been charged.</p>
<p><a href="/#pricing" style="color:#FF5A36">Back to membership options</a></p>
</body></html>`;

function handleCallsGet(request, env) {
  if (isPrefetchRequest(request)) {
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  }
  const destination = callsDestination(env);
  if (!destination) {
    return new Response(CALLS_UNAVAILABLE_PAGE, {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE_HEADERS },
    });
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/checkout") {
      return handleCheckout(request, env);
    }

    if (url.pathname === "/checkout/calls") {
      return handleCheckout(request, env, handleCallsGet);
    }

    return env.ASSETS.fetch(request);
  },
};
