// Builds index.html and assets/js/scene.js.  Run: npm run build (inside site-src)
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('.', import.meta.url));
const root = src + '../';
const read = (p) => readFileSync(src + p, 'utf8');

execFileSync('node', [src + 'tools/glyphs.mjs']);
await build({ entryPoints: [src + 'scene/main.js'], bundle: true, format: 'esm', minify: true, outfile: root + 'assets/js/scene.js', legalComments: 'none' });

const PRICE = { full: '$299', calls: '$99.99' };
const arrow = '<span class="arr" aria-hidden="true">&rarr;</span>';
const join = (loc, label = 'Join Trader U', cls = 'btn btn-go') =>
  `<a href="/checkout" class="${cls}" data-cta="${loc}" data-plan="full" data-value="299" data-magnet><span>${label} <i aria-hidden="true">&mdash;</i> <b>${PRICE.full}</b></span></a>`;
const calls = (loc, cls = 'btn btn-line') =>
  `<a href="/checkout/calls" class="${cls}" data-cta="${loc}" data-plan="calls" data-value="99.99" data-magnet><span>Start today <i aria-hidden="true">&mdash;</i> <b>${PRICE.calls}</b></span></a>`;
const lines = (...l) => l.map((t, i) => `<span class="line"><span style="--i:${i}">${t}</span></span>`).join('');
const who = (...tags) => `<p class="who"><span>${tags.includes('sep') ? 'Sold separately' : 'Included in'}</span>${tags.includes('sep') ? '<b class="sep">Not part of either membership</b>' : tags.map((t) => `<b class="${t}">${t === 'full' ? 'Full Access' : 'Calls Only'}</b>`).join('')}</p>`;

const CALLS = [
  ['scam', '$SCAM', '383X', '42.4K', '1d 3h'], ['cate', '$CATE', '1609X', '50.5K', '8d 1h'], ['jimothy', '$JIMOTHY', '573X', '79.9K', '18d 7h'],
  ['bop', '$BOP', '116X', '40.9K', '12d 9h'], ['sharkdog', '$SHARKDOG', '95X', '12.5K', '9d 6h'], ['burnie', '$BURNIE', '68.4X', '345.8K', '25d 17h'],
  ['musk', '$MUSK', '18.4X', '35.3K', '11h 36m'],
];
const STORY = {
  scam: 'The ironic &ldquo;scam&rdquo; story started getting attention.', cate: 'Doge&rsquo;s owners rescued a cat named Cate. The internet did the rest.',
  jimothy: 'A raccoon from the Seattle area goes viral. So does the coin.', bop: 'A bear gets stuck on a utility pole in Arizona.',
  sharkdog: 'A dog in a shark costume, chilling on the water.', burnie: 'Token burns started getting attention.', musk: 'Called at 35.3K. 11 hours 36 minutes later the card read 18.4X.',
};
const cardImg = ([k, name, x, mc, t]) => `<img src="/assets/img/call-${k}.jpg" width="1200" height="675" loading="lazy" decoding="async" alt="Phanes call card: ${name} called at ${mc} market cap, ${x} after ${t}">`;
const full = ([k, name, x, mc, t]) => `data-view="/assets/img/call-${k}.jpg" data-cap="${name} &middot; called at ${mc} &middot; ${x} token move after ${t}"`;

const rail = CALLS.map((c) => `<figure class="tile card"><button type="button" ${full(c)} aria-label="Open ${c[1]} call card">${cardImg(c)}</button><figcaption><b>${c[1]}</b><span>${STORY[c[0]]}</span><em>${c[2]} token move</em></figcaption></figure>`).join('');

const MODULES = [
  ['Find the narrative', 'Spot what the internet is about to care about, and where to look for it first.'],
  ['Track smart money', 'Wallet tracking: who is buying, how early, and what that does not tell you.'],
  ['Read the market', 'Market cap, liquidity, volume, price moves. You have seen the charts. Now read them.'],
  ['Buy with a plan', 'Entries, timing and FOMO. Know what you are buying and why.'],
  ['Know your exit', 'Taking profits, cutting losses, sizing. Decide how you get out before you get in.'],
  ['Sharpen the edge', 'Wallets, terminals, Dexscreener, a trading journal. Review every trade.'],
];
const WORKSHOPS = ['Better entries', 'Risk + position sizing', 'Taking profit', 'Finding coins early', 'Reading memecoin charts', 'Your daily routine'];

const STEPS = [
  ['What caught attention', 'A joke starts to stick', 'The ironic &ldquo;scam&rdquo; story began pulling attention. Before the chart, there is the narrative.'],
  ['The call', 'Posted while it&rsquo;s small', 'The card records the call at a 42.4K market cap, posted by AVOID.CHRIS.'],
  ['The check', 'Is anyone acting on it?', 'Volume went up and tracked wallets began buying. A story is one thing. Money moving is another.'],
  ['What happened', '383X in 1 day 3 hours', 'That is how far the token moved after the call, as the card reads it. It is not what any member made.'],
  ['The risk', 'Small cap, violent swings', 'The amount used was sized for a small, risky coin. It could just as easily have gone to zero.'],
  ['The lesson', 'Decide before you buy', 'Why am I in, how much can I lose, and where do I get out? Most memecoins lose value.'],
];

const FAQ = [
  ['What is Trader U 3.0?', 'The next era of Trader U: a memecoin trading community with step-by-step education. Full Access covers the course and the community. Calls Only covers the designated calls channels.'],
  ['What is the difference between Full Access and Calls Only?', 'Full Access is one payment of $299. It includes the full trading course, the private Discord community, the calls channels, educational resources and lifetime access to the core lessons. Calls Only is a $99.99 recurring subscription that gives access to the designated calls channels only.'],
  ['How am I billed?', 'Full Access is a single payment of $299 with no recurring membership fees. Calls Only is billed $99.99 every 14 days. Taxes and fees that apply are added at checkout.'],
  ['Is $99.99 a payment toward Full Access?', 'No. Calls Only is a separate subscription. It is not an installment plan and it does not turn into Full Access.'],
  ['How do I cancel Calls Only?', '<span class="tbc">To be confirmed before launch:</span> how to cancel, when cancellation takes effect and what happens to channel access.'],
  ['I have never traded. Can I join?', 'Yes. With Full Access you start with wallet setup and how the market works, then build up to narratives, entries, exits and risk.'],
  ['Are the calls financial advice?', 'No. They show what traders are watching. They are not advice, instructions or copy trading. You decide what to do, and you can lose money.'],
  ['Are workshops or mentorship included?', 'No. Workshops and 1-on-1 mentorship are separate products.'],
  ['What is the refund policy?', read('partials/refund.html')],
];

const tick = (items) => `<div class="ticker" aria-hidden="true"><div>${`<span>${items.join('</span><span>')}</span>`.repeat(4)}</div></div>`;

const DESC = 'Trader U 3.0 is a memecoin trading community and education. Learn to spot narratives, track wallets, read the market and manage risk. Full Access is $299, one time.';
const ld = { '@context': 'https://schema.org', '@type': 'Product', name: 'Trader U Full Access', description: DESC, brand: { '@type': 'Brand', name: 'Trader U' }, image: 'https://traderuinsider.com/assets/img/og.jpg', offers: { '@type': 'Offer', price: '299.00', priceCurrency: 'USD', url: 'https://traderuinsider.com/', availability: 'https://schema.org/InStock' } };

const NAV = [['#era', '3.0'], ['#trenches', 'The trenches'], ['#inside', 'Inside'], ['#pricing', 'Pricing'], ['#faq', 'FAQ']];
const brandMark = 'Trader <b>U</b> <em>3.0</em>';

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Trader U 3.0 | Memecoin Trading Community</title>
<meta name="description" content="${DESC}">
<meta name="theme-color" content="#070708">
<link rel="canonical" href="https://traderuinsider.com/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Trader U">
<meta property="og:url" content="https://traderuinsider.com/">
<meta property="og:title" content="Trader U 3.0 | Everyone sees the pump. Few understand the coin.">
<meta property="og:description" content="${DESC}">
<meta property="og:image" content="https://traderuinsider.com/assets/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script>document.documentElement.classList.add('js');window.__safe=setTimeout(function(){document.documentElement.classList.add('failsafe')},3500);</script>
<link rel="preload" href="/assets/fonts/anton-400.woff2" as="font" type="font/woff2" crossorigin>
<style>
${read('styles.css')}</style>
</head>
<body>
<a href="#main" class="skip-link">Skip to main content</a>

<nav id="nav" aria-label="Main">
  <div class="nav-in">
    <a href="#hero" class="brand">${brandMark}</a>
    <div class="nav-links">${NAV.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</div>
    <div class="nav-right">
      <a href="/checkout" class="btn btn-go btn-sm" data-cta="nav" data-plan="full" data-value="299"><span>Join <i aria-hidden="true">&mdash;</i> <b>$299</b></span></a>
      <button id="burger" class="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="menu"><span></span><span></span></button>
    </div>
  </div>
</nav>
<dialog id="menu" aria-label="Menu">
  <div class="menu-head"><span class="brand">${brandMark}</span><button type="button" data-close aria-label="Close menu">&#10005;</button></div>
  <div class="menu-links">${NAV.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</div>
  ${join('menu', 'Join Trader U', 'btn btn-go')}
</dialog>

<main id="main">
<div id="journey">
  <div class="stage" aria-hidden="true">
    <div class="backdrop" id="backdrop"></div>
    <canvas id="gl"></canvas>
    <div class="vignette"></div>
  </div>

  <section class="beat hero" id="hero" data-beat>
    <div class="wrap hero-in">
      <p class="lockup">Trader U <b>3.0</b><span>The next era</span></p>
      <h1>${lines('Everyone sees <br class="m">the pump.', '<em>Few understand <br class="m">the coin.</em>')}</h1>
      <div class="hero-row">
        <p class="hero-sub">The next era of Trader U is here.<br>Learn the game. Study the market.<br>Get inside the community.</p>
        <div class="hero-act">
          <div class="hero-btns">${join('hero')}<a href="#beat-engrave" class="btn btn-line" data-track="see_inside" data-magnet><span>Explore 3.0 <i aria-hidden="true">&darr;</i></span></a></div>
          <a class="hero-alt" href="#access-calls" data-track="calls_link">Just want the calls? <b>Start for $99.99 every 14 days.</b></a>
        </div>
      </div>
    </div>
  </section>

  <section class="beat" id="beat-engrave" data-beat>
    <div class="wrap beat-in">
      <h2 class="mega">${lines('Know what', '<em>you&rsquo;re buying.</em>')}</h2>
      <p>Narratives, wallets, market cap, liquidity. You learn what is underneath the ticker.</p>
    </div>
  </section>
  <section class="beat right" data-beat>
    <div class="wrap beat-in">
      <h2 class="mega">${lines('Know when', '<em>you&rsquo;re getting out.</em>')}</h2>
      <p>Entries are easy to post. Sizing, profit taking and cutting losses are the part you study.</p>
    </div>
  </section>
  <section class="beat center zero" data-beat>
    <div class="wrap beat-in">
      <p class="eyebrow">Trader U <b>3.0</b></p>
      <p class="hint">Keep scrolling. Go through the zero.</p>
    </div>
  </section>
  <section class="beat tall" id="beat-inside" data-beat>
    <div class="wrap beat-in">
      <h2 class="mega">${lines('This is the', '<em>other side.</em>')}</h2>
      <p>Call cards, member videos and the people behind them.</p>
    </div>
  </section>
</div>

<div class="after">
${tick(['Trader U 3.0', 'Everyone sees the pump', 'Few understand the coin'])}

<section id="era" class="sec era">
  <div class="wrap">
    <p class="eyebrow" data-r>Trader U <b>3.0</b></p>
    <h2 class="giant">${lines('Welcome to', '<em>the next era.</em>')}</h2>
    <div class="era-row" data-r>
      <p class="lead">You watched the charts.<br>You saw the screenshots.<br>Now see what happens behind the scenes.</p>
      <ol class="index"><li><a href="#ch-edu"><i>01</i>The education</a></li><li><a href="#ch-calls"><i>02</i>The calls</a></li><li><a href="#ch-community"><i>03</i>The community</a></li><li><a href="#ch-workshops"><i>04</i>The workshops</a></li><li><a href="#ch-mind"><i>05</i>The mindset</a></li></ol>
    </div>
  </div>
  <figure class="film" data-zoom>
    <video controls playsinline preload="none" data-poster="/assets/traderu-homepage-cut-poster.jpg" data-video="intro" aria-label="Trader U introduction film, 23 seconds">
      <source src="/assets/traderu-homepage-cut.mp4" type="video/mp4">
      <track kind="captions" src="/assets/traderu-homepage-cut.en.vtt" srclang="en" label="English" default>
    </video>
  </figure>
</section>

<section id="ch-edu" class="chapter edu">
  <div class="wrap">
    <header class="ch-head"><p class="num" aria-hidden="true">01</p><h2 class="title">${lines('The', 'education.')}</h2>${who('full')}</header>
    <ol class="modules">${MODULES.map(([t, d], i) => `<li data-r><i>${String(i + 1).padStart(2, '0')}</i><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>
    <p class="note">Never traded? The course starts at wallet setup and builds up from there.</p>
  </div>
</section>

<section id="ch-calls" class="chapter calls">
  <div class="wrap">
    <header class="ch-head"><p class="num" aria-hidden="true">02</p><h2 class="title">${lines('The', '<em>calls.</em>')}</h2>${who('full', 'calls')}</header>
    <div class="ch-intro"><p class="lead">Trade callouts in the designated calls channels. These are cards from past calls.</p>
      <div class="arrows"><button type="button" data-scroll="rail" data-dir="-1" aria-label="Previous cards">&larr;</button><button type="button" data-scroll="rail" data-dir="1" aria-label="Next cards">&rarr;</button></div></div>
  </div>
  <div class="rail" id="rail" tabindex="0" aria-label="Past call cards, scroll sideways">${rail}</div>
  <div class="wrap"><p class="risk">Each multiple is how far the token moved after the call, as tracked by Phanes. Historical moves, not member profit, and not a sign of what comes next. Most memecoins lose value.</p></div>
</section>

<section id="ch-community" class="chapter community">
  <figure class="full-photo" data-zoom><img src="/assets/img/founder.jpg" width="900" height="1200" loading="lazy" decoding="async" alt="Chepeex, founder of Trader U, at a gas station at night"></figure>
  <div class="wrap">
    <header class="ch-head"><p class="num" aria-hidden="true">03</p><h2 class="title">${lines('The', '<em>community.</em>')}</h2>${who('full')}</header>
    <ul class="channels">
      <li data-r><h3>lessons</h3><p>The core material, in order.</p></li>
      <li data-r><h3>student-chat</h3><p>Ideas, questions and people who are locked in.</p></li>
      <li data-r><h3>student-help</h3><p>Stuck on a lesson or a setup? Ask.</p></li>
      <li data-r><h3>market-discussion</h3><p>What is moving, what people are seeing and why it matters.</p></li>
    </ul>
    <p class="note">Nobody trades for you. Every decision is yours.</p>
  </div>
</section>

<section id="ch-workshops" class="chapter workshops">
  <div class="wrap">
    <header class="ch-head"><p class="num" aria-hidden="true">04</p><h2 class="title">${lines('The', 'workshops.')}</h2>${who('sep')}</header>
    <ul class="skills">${WORKSHOPS.map((s) => `<li data-r>${s}</li>`).join('')}</ul>
    <div class="ch-intro"><p class="lead">Short live sessions, about 30 minutes, two to three a month, with live Q&amp;A. A separate product from both memberships.</p><a class="btn btn-line" href="/workshops/" data-magnet><span>See workshops ${arrow}</span></a></div>
  </div>
</section>

<section id="ch-mind" class="chapter mind">
  <div class="wrap">
    <header class="ch-head"><p class="num" aria-hidden="true">05</p><h2 class="title">${lines('The', 'mindset.')}</h2></header>
    <blockquote data-r>&ldquo;People bought memecoins they did not understand. They followed calls and jumped in late. They had no place to ask questions or watch how experienced traders think. Trader U is that place.&rdquo;</blockquote>
    <p class="by">Chepeex &mdash; Founder, Trader U</p>
    <ul class="habits"><li>Keep a journal.</li><li>Review every trade.</li><li>Pick your exit first.</li></ul>
  </div>
</section>

<section id="trenches" class="trenches">
  <div class="wrap">
    <header class="sec-head"><p class="eyebrow">Inside the trenches</p><h2 class="giant">${lines('Before it was', '<em>trending.</em>')}</h2><p class="lead">One past call, $SCAM, from the story to the card.</p></header>
    <div class="study">
      <div class="scope">
        <div class="scope-frame" aria-hidden="true">
          <div class="pane on"><p class="tag">Narrative</p><p class="big">&ldquo;Scam&rdquo;<br><em>catches on</em></p></div>
          <div class="pane"><img src="/assets/img/call-scam.jpg" alt="" width="1200" height="675" loading="lazy"></div>
          <div class="pane"><p class="tag">Confirmation</p><p class="big">Volume up.<br><em>Wallets in.</em></p></div>
          <div class="pane mult"><p class="tag">Token move since the call</p><p class="big"><em id="count">383X</em></p><div class="bar"><i id="bar"></i></div><p class="ends"><span>Called: 42.4K market cap</span><span>Card: 1d 3h later</span></p><p class="fine">Two recorded points. No price path is drawn between them.</p></div>
          <div class="pane"><p class="tag">Risk</p><p class="big">Size it<br><em>first.</em></p></div>
          <div class="pane"><p class="tag">Review</p><p class="big">Why in?<br>Why then?<br><em>When out?</em></p></div>
        </div>
        <div class="meter" aria-hidden="true">${'<i></i>'.repeat(STEPS.length)}</div>
        <button type="button" class="open-card" ${full(CALLS[0])}>Open the original card ${arrow}</button>
      </div>
      <ol class="steps">${STEPS.map(([a, b, c], i) => `<li data-step="${i}"${i ? '' : ' class="on"'}><p class="tag">${String(i + 1).padStart(2, '0')} &middot; ${a}</p><h3>${b}</h3><p>${c}</p></li>`).join('')}</ol>
    </div>
    <p class="risk">A historical example, chosen because it moved. It is not a typical result or an expected outcome.</p>
  </div>
</section>

<section id="inside" class="sec inside">
  <div class="wrap">
    <header class="sec-head"><h2 class="giant small">${lines('This is what&rsquo;s', 'happening', '<em>inside Trader U.</em>')}</h2></header>
    <div class="ch-intro"><p class="lead">Member videos, past call cards and the founder. Tap anything to open it full screen.</p>
      <div class="arrows"><button type="button" data-scroll="reel" data-dir="-1" aria-label="Previous">&larr;</button><button type="button" data-scroll="reel" data-dir="1" aria-label="Next">&rarr;</button></div></div>
  </div>
  <div class="rail reel" id="reel" tabindex="0" aria-label="Trader U media, scroll sideways">
    <figure class="tile tall"><button type="button" data-view="/assets/video/member-1.mp4" data-captions="/assets/video/member-1.vtt" data-id="member_1" data-cap="Indira, Raleigh, NC"><video muted loop playsinline preload="none" data-poster="/assets/img/member-1.jpg" data-preview="/assets/video/member-1.mp4" tabindex="-1"></video><span class="play">Play</span></button><figcaption><b>Indira</b><span>Raleigh, NC</span></figcaption></figure>
    <figure class="tile wide"><button type="button" data-view="/assets/traderu-homepage-cut.mp4" data-captions="/assets/traderu-homepage-cut.en.vtt" data-id="intro" data-cap="Trader U introduction film"><video muted loop playsinline preload="none" data-poster="/assets/traderu-homepage-cut-poster.jpg" data-preview="/assets/traderu-homepage-cut.mp4" tabindex="-1"></video><span class="play">Play</span></button><figcaption><b>The film</b><span>23 seconds</span></figcaption></figure>
    <figure class="tile tall"><button type="button" data-view="/assets/video/member-2.mp4" data-captions="/assets/video/member-2.vtt" data-id="member_2" data-cap="Trader U member"><video muted loop playsinline preload="none" data-poster="/assets/img/member-2.jpg" data-preview="/assets/video/member-2.mp4" tabindex="-1"></video><span class="play">Play</span></button><figcaption><b>Member video</b><span>In their own words</span></figcaption></figure>
    ${[CALLS[1], CALLS[2], CALLS[5]].map((c) => `<figure class="tile wide"><button type="button" ${full(c)} aria-label="Open ${c[1]} call card">${cardImg(c)}</button><figcaption><b>${c[1]}</b><span>Past call &middot; ${c[2]} token move</span></figcaption></figure>`).join('')}
    <figure class="tile tall"><button type="button" data-view="/assets/img/founder.jpg" data-cap="Chepeex, founder of Trader U" aria-label="Open photo of the founder"><img src="/assets/img/founder.jpg" width="900" height="1200" loading="lazy" decoding="async" alt="Chepeex, founder of Trader U"></button><figcaption><b>Chepeex</b><span>Founder</span></figcaption></figure>
  </div>
  <div class="wrap"><p class="risk">Member videos are individual experiences, not typical results. Trading memecoins is high risk and you can lose what you put in.</p></div>
</section>

<section id="pricing" class="sec pricing">
  <div class="wrap">
    <header class="sec-head"><p class="eyebrow">Membership</p><h2 class="giant">${lines('Choose your', '<em>access.</em>')}</h2><p class="lead">Whether you&rsquo;re here for the calls or ready to learn the entire game, there&rsquo;s a place for you inside Trader U.</p></header>
    <div class="plans">
      <article class="plan full" aria-labelledby="p-full">
        <div class="pass" data-tilt><img src="/assets/fx/pass-full.webp" width="720" height="960" loading="lazy" decoding="async" alt="Black titanium Full Access pass with orange detailing"></div>
        <div class="plan-body">
          <p class="plan-name" id="p-full"><span>Full Access</span><b>Primary offer</b></p>
          <p class="price">$299</p>
          <p class="term">One-time payment</p>
          <h3>Learn the entire game.</h3>
          <ul class="yes">${['Everything in Calls Only', 'Full trading course', 'Private Discord community', 'Memecoin research strategies', 'Wallet tracking education', 'Risk management', 'Entry and exit strategies', 'Educational resources', 'Lifetime access to core lessons'].map((x) => `<li>${x}</li>`).join('')}</ul>
          <div class="plan-cta"><a href="/checkout" class="btn btn-go" data-cta="pricing" data-plan="full" data-value="299" data-magnet><span>Join Trader U 3.0 <i aria-hidden="true">&mdash;</i> <b>$299</b></span></a>
          <p class="plan-fine">One payment. No recurring membership fees.</p></div>
        </div>
      </article>
      <article class="plan calls-plan" id="access-calls" aria-labelledby="p-calls">
        <div class="pass" data-tilt><img src="/assets/fx/pass-calls.webp" width="720" height="960" loading="lazy" decoding="async" alt="Brushed steel Calls Only pass with white detailing"></div>
        <div class="plan-body">
          <p class="plan-name" id="p-calls"><span>Calls Only</span></p>
          <p class="price">$99.99</p>
          <p class="term">Billed every 14 days</p>
          <h3>Get in the trenches.</h3>
          <ul class="yes"><li>Access to the designated calls channels only</li></ul>
          <p class="not">Not included</p>
          <ul class="no"><li>Full trading course</li><li>Full community access</li><li>Educational resources</li></ul>
          <div class="plan-cta">${calls('pricing_calls')}
          <p class="plan-fine">Recurring subscription: $99.99 billed every 14 days. Not an installment plan toward Full Access.</p></div>
        </div>
      </article>
    </div>
    <p class="fineprint">Taxes and fees that apply are added at checkout. Calls are not financial advice, and you can lose what you put in. Workshops and 1-on-1 mentorship are separate products and are not included in either membership.</p>
  </div>
</section>

<section id="faq" class="sec faq">
  <div class="wrap faq-grid">
    <header><p class="eyebrow">FAQ</p><h2 class="giant small">${lines('Before', '<em>you join.</em>')}</h2><p class="lead">Something else? Hit Live Help and the team will reply by email.</p></header>
    <div class="qa">${FAQ.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
  </div>
</section>

<section id="join" class="sec final">
  <div class="wrap">
    <h2 class="giant">${lines('You&rsquo;ve seen', 'the charts.', 'Now learn', 'to read them.')}</h2>
    ${join('final', 'Join Trader U 3.0', 'btn btn-ink')}
    <p>Full Access is a one-time payment. No recurring membership fees.</p>
  </div>
</section>
</div>
</main>

<footer>
  <div class="wrap">
    <div class="foot"><span class="brand">${brandMark}</span>
      <nav aria-label="Legal"><a href="terms.html">Terms of Service</a><a href="privacy.html">Privacy Policy</a><a href="refund.html">Refund Policy</a><a href="eula.html">EULA</a></nav></div>
    <p class="legal">${read('partials/legal.html')}</p>
  </div>
</footer>

<div class="sticky" id="sticky">${join('sticky')}</div>

<button id="live-help-btn" type="button" aria-haspopup="dialog" aria-controls="help-modal" aria-label="Live Help" class="live-help">
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>Live Help</span>
</button>

<dialog id="viewer" aria-label="Full screen viewer">
  <button type="button" data-close aria-label="Close">&#10005;</button>
  <div class="viewer-body"></div>
  <p class="viewer-cap"></p>
</dialog>

<dialog id="promo" aria-labelledby="promo-h">
  <button type="button" class="promo-x" data-close aria-label="Close">&#10005;</button>
  <div class="promo-art"><img data-src="/assets/fx/promo.jpg" alt="" width="900" height="1100"></div>
  <div class="promo-body">
    <p class="promo-kicker">Not ready to go all in?</p>
    <h2 id="promo-h">Get the <br><em>calls.</em></h2>
    <p class="promo-price"><b>$99.99</b><span>Every 14 days</span></p>
    <p class="promo-copy">Get access to the Trader U calls channels with a recurring membership.</p>
    ${calls('popup', 'btn btn-go')}
    <a href="#pricing" class="btn btn-line" data-close data-track="popup_view_full"><span>View Full Access <i aria-hidden="true">&mdash;</i> <b>$299</b></span></a>
    <button type="button" class="promo-no" data-close>No thanks</button>
    <p class="promo-fine">$99.99 is billed every 14 days. Calls channels only. Not an installment plan toward the $299 membership.</p>
  </div>
</dialog>

${read('partials/support-modal.html')}${read('partials/support.js.html')}
<script>
${read('app.js')}</script>
</body>
</html>
`;
writeFileSync(root + 'index.html', page);
console.log('index.html', page.length);
