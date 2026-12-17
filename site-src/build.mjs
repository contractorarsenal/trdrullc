// Builds index.html and assets/js/scene.js.  Run: npm run build (inside site-src)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import config from './config.mjs';
import { joinPage } from './join.mjs';

const src = fileURLToPath(new URL('.', import.meta.url));
const root = src + '../';
const read = (p) => readFileSync(src + p, 'utf8');

execFileSync('node', [src + 'tools/glyphs.mjs']);
await build({ entryPoints: [src + 'scene/main.js'], bundle: true, format: 'esm', minify: true, outfile: root + 'assets/js/scene.js', legalComments: 'none' });

const PRICE = { full: '$299.99', calls: '$99.99' };
const FREE = config.freeClassBonus;
const bonus = (html) => (FREE ? html : '');
const SHOW_STARTER = config.showStarter;
const duo = (x) => (SHOW_STARTER ? x : '');
const duoRow = (row) => (SHOW_STARTER ? [row] : []);
/* Starter sales follow the Worker's own switch, so the page never offers a checkout that is closed */
const STARTER_OPEN = (process.env.STARTER_OPEN || /^\s*STARTER_CHECKOUT_OPEN\s*=\s*"(\w+)"/m.exec(readFileSync(root + 'wrangler.toml', 'utf8'))?.[1]) === 'true';
if (STARTER_OPEN && !process.env.STARTER_OPEN && !(config.starterFulfillmentVerified && config.discordInvite)) throw new Error('STARTER_CHECKOUT_OPEN is "true" but config.mjs still needs starterFulfillmentVerified: true (after a tested renewal) and discordInvite.');
const starter = (loc, cls = 'btn btn-line') =>
  STARTER_OPEN
    ? `<a href="/checkout/calls" class="${cls}" data-cta="${loc}" data-plan="calls" data-value="99.99" data-magnet><span>Start today <i aria-hidden="true">&mdash;</i> <b>$99.99</b></span></a>`
    : `<span class="btn btn-line btn-wait"><span>Opening soon</span></span>`;
const support = (topic, label = 'Contact Support') => `<a href="#support" class="js-open-help" data-topic="${topic}">${label}</a>`;
const join = (loc, label = 'Get Full Access', price = true) =>
  `<a href="/checkout" class="btn btn-go" data-cta="${loc}" data-plan="full" data-value="299.99" data-magnet><span>${label}${price ? ` <i aria-hidden="true">&mdash;</i> <b>${PRICE.full}</b>` : ''}</span></a>`;
const PRICE_LINE = `<b>${PRICE.full} USD</b> one-time payment, plus taxes and fees`;
/* the second option, for people with questions: always directly under a buy button and its price */
const ask = (loc) => `<p class="ask">Have questions before you join? <a href="https://calendly.com/dotcomjayy/new-meeting" data-track="book_call" data-loc="${loc}">Book a call to learn more</a></p>`;
const lines = (...l) => l.map((t, i) => `<span class="line"><span style="--i:${i}">${t}</span></span>`).join('');

const CALLS = [
  ['scam', '$SCAM', '383X', '42.4K', '1d 3h'], ['cate', '$CATE', '1609X', '50.5K', '8d 1h'], ['jimothy', '$JIMOTHY', '573X', '79.9K', '18d 7h'],
  ['bop', '$BOP', '116X', '40.9K', '12d 9h'], ['sharkdog', '$SHARKDOG', '95X', '12.5K', '9d 6h'], ['burnie', '$BURNIE', '68.4X', '345.8K', '25d 17h'],
  ['musk', '$MUSK', '18.4X', '35.3K', '11h 36m'],
];
const view = ([k, name, x, mc, t]) => `data-view="/assets/img/call-${k}.jpg" data-cap="${name} &middot; called at ${mc} &middot; ${x} token move after ${t}"`;
const cardTile = (c, copy) => {
  const [k, name, x, mc, t] = c;
  return `<figure class="card"${copy ? ' aria-hidden="true"' : ''}><button type="button" ${view(c)} aria-label="Open ${name} call card"${copy ? ' tabindex="-1"' : ''}><img src="/assets/img/call-${k}-880.jpg" width="880" height="495" loading="lazy" decoding="async" alt="${copy ? '' : `Phanes call card: ${name} called at ${mc} market cap, ${x} after ${t}`}"></button><figcaption><b>${name}</b><span>Called at ${mc} &middot; <em>${x}</em> after ${t}</span></figcaption></figure>`;
};
// two copies of the set, so the carousel can loop without a jump
const rail = CALLS.map((c) => cardTile(c)).join('') + CALLS.map((c) => cardTile(c, true)).join('');

const tag = (text, kind = '') => `<b class="${kind}">${text}</b>`;
const GET = [
  ['course', 'The course', 'Learn how to research coins, track wallets, read charts and manage your trades.',
    tag('Full Access: all at once', 'full') + duo(tag('Starter Access: one lesson every two weeks')), '<img src="/assets/img/chart.jpg" width="1280" height="720" loading="lazy" decoding="async" alt="A memecoin price chart on a trading screen">'],
  ['calls', 'The calls', 'See what our callers are watching and why they&rsquo;re interested.',
    tag('Full Access', 'full') + duo(tag('Starter Access')), '<img src="/assets/img/call-cate-880.jpg" width="880" height="495" loading="lazy" decoding="async" alt="A past Trader U call card for $CATE">'],
  ['community', 'The community', 'Ask questions, share ideas and learn alongside other traders in our private Discord.',
    tag('Full Access', 'full'), '<ul class="chan"><li>lessons</li><li>student-chat</li><li>student-help</li><li>market-discussion</li></ul>'],
  ['workshops', 'The workshops', 'Join live sessions covering research, entries, exits and risk management. About 30 minutes, two to three a month.',
    tag('Sold separately', 'sep'), '<ul class="topics"><li>Better entries</li><li>Risk and position sizing</li><li>Taking profit</li><li>Finding coins early</li><li>Reading memecoin charts</li><li>Your daily routine</li></ul>'],
  ['mindset', 'The mindset', 'Learn how to control your emotions, avoid chasing pumps and stick to a plan.',
    '', '<ul class="habits"><li>Pick your exit before you buy.</li><li>Don&rsquo;t chase a pump.</li><li>Write down every trade.</li></ul>'],
];

const FAQ = [
  ['What is Trader U 3.0?', 'Trader U is a private trading community where you can learn how to research memecoins, read charts, manage risk and understand when to enter and exit trades.'],
  ...duoRow([['What&rsquo;s the difference between Starter and Full Access?', `Starter Access includes calls, student questions and a new lesson every two weeks as your membership renews.</p><p>Full Access unlocks the complete course immediately, along with our entire private community and additional resources.`]]),
  ['Does Full Access include the calls channels?', 'Yes. When you purchase Full Access, you also get access to our calls channels at no additional cost.'],
  ['How am I billed?', `Full Access is a one-time payment of $299.99 USD, plus taxes and fees.${duo('</p><p>Starter Access is a recurring subscription of $99.99 every 14 days until canceled.')}`],
  ...duoRow([['How do lessons work with Starter Access?', `Your first lesson unlocks when you join. Every two weeks, your next lesson unlocks when your membership renews.`]]),
  ...duoRow([['Do my Starter payments go toward Full Access?', 'No. Starter Access is a separate recurring membership. Payments do not count toward Full Access.']]),
  ...duoRow([['Can I cancel my Starter membership?', `Yes. Simply message our support team and we&rsquo;ll cancel your membership for you.</p><p>${support('Cancel Starter Access')}`]]),
  ['I&rsquo;ve never traded before. Can I still join?', 'Absolutely. Trader U is beginner-friendly. We walk you through the fundamentals so you can start learning even if you&rsquo;ve never traded before.'],
  ['Are workshops or mentorships included?', `Workshops and private mentorships are sold separately.${bonus('</p><p>However, for a limited time, new Full Access members receive one free class when they join.')}`],
  ['What is the refund policy?', SHOW_STARTER ? read('partials/refund.html') : read('partials/refund.html').replace(/ Canceling Starter Access[^.]*\./, '')],
];

/* A video that plays muted on screen, with its own sound, play, seek and full screen controls */
const player = ({ id, file, captions, poster, label, shape }) => `<div class="player ${shape}" data-player>
  <video muted loop playsinline preload="none" data-src="${file}" data-poster="${poster}" data-video="${id}" aria-label="${label}">
    <track kind="captions" src="${captions}" srclang="en" label="English" default>
  </video>
  <p class="cue" aria-hidden="true"></p>
  <button type="button" class="sound" data-sound aria-pressed="false">Tap for sound</button>
  <div class="controls">
    <button type="button" data-toggle aria-label="Play"><span class="ico"></span></button>
    <input type="range" data-seek min="0" max="1000" value="0" aria-label="Seek">
    <button type="button" data-fs aria-label="Full screen"><span class="fs"></span></button>
  </div>
</div>`;
const member = (n) => `<figure class="member">${player({ id: `member_${n}`, file: `/assets/video/member-${n}.mp4`, captions: `/assets/video/member-${n}.vtt`, poster: `/assets/img/member-${n}.jpg`, label: `Member video ${n}`, shape: 'tall' })}<figcaption>Member video</figcaption></figure>`;

const DESC = `Learn how to find memecoins, research them and manage your risk with the Trader U community. Full Access is $299.99 one time.${duo(' Starter Access is $99.99 every 14 days.')}`;
const ld = { '@context': 'https://schema.org', '@type': 'Product', name: 'Trader U Full Access', description: DESC, brand: { '@type': 'Brand', name: 'Trader U' }, image: 'https://traderuinsider.com/assets/img/og.jpg', offers: { '@type': 'Offer', price: '299.99', priceCurrency: 'USD', url: 'https://traderuinsider.com/', availability: 'https://schema.org/InStock' } };

const NAV = [['#what', 'What you get'], ['#pricing', 'Pricing'], ['#trenches', 'Calls'], ['#members', 'Members'], ['#faq', 'FAQ']];
const brandMark = 'Trader <b>U</b> <em>3.0</em>';

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Trader U 3.0 | Memecoin Course and Community</title>
<meta name="description" content="${DESC}">
<meta name="theme-color" content="#070708">
<link rel="canonical" href="https://traderuinsider.com/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Trader U">
<meta property="og:url" content="https://traderuinsider.com/">
<meta property="og:title" content="Trader U 3.0 | Know what you're buying. Know when to get out.">
<meta property="og:description" content="${DESC}">
<meta property="og:image" content="https://traderuinsider.com/assets/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script>document.documentElement.classList.add('js');window.__safe=setTimeout(function(){document.documentElement.classList.add('failsafe','flat')},3500);</script>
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
      <a href="/checkout" class="btn btn-go btn-sm" data-cta="nav" data-plan="full" data-value="299.99"><span>Join <i aria-hidden="true">&mdash;</i> <b>$299.99</b></span></a>
      <button id="burger" class="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="menu"><span></span><span></span></button>
    </div>
  </div>
</nav>
<dialog id="menu" aria-label="Menu">
  <div class="menu-head"><span class="brand">${brandMark}</span><button type="button" data-close aria-label="Close menu">&#10005;</button></div>
  <div class="menu-links">${NAV.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</div>
  ${join('menu')}
  <a class="menu-support js-open-help" href="#support">Contact Support</a>
  ${duo(`<a class="btn btn-line menu-starter" href="#access-calls" data-close data-track="calls_link"><span>Starter Access <i aria-hidden="true">&mdash;</i> <b>$99.99</b></span></a>`)}
</dialog>

<main id="main">
<section class="hero${SHOW_STARTER ? '' : ' solo'}" id="hero">
  <div class="wrap hero-in">
    <div class="hero-art" id="art" aria-hidden="true">
      <div class="stage"><canvas id="gl"${SHOW_STARTER ? '' : ' data-solo'}></canvas></div>
      ${duo(`<img class="art-calls" src="/assets/fx/pass-calls.webp" width="720" height="960" alt="">`)}
      <img class="art-full" src="/assets/fx/pass-full.webp" width="720" height="960" alt="" fetchpriority="high">
    </div>
    <div class="hero-copy">
      <p class="lockup">Trader U <b>3.0</b></p>
      <p class="kicker">Memecoin course &middot; Calls &middot; Community</p>
      <h1>${lines('Know what', 'you&rsquo;re buying.', '<em>Know when</em>', '<em>to get out.</em>')}</h1>
      <p class="hero-sub"><span class="wide-only">Learn how to find memecoins, research them, manage your risk and build your own trading strategy alongside the Trader U community.</span><span class="phone-only">Learn to research memecoins, manage risk and plan your exit, alongside other traders.</span></p>
      <div class="hero-act">
        <div class="buy">${join('hero', 'Get Full Access', false)}<p class="buy-price">${PRICE_LINE}</p></div>
        ${ask('hero')}
        ${bonus('<p class="hero-term"><span class="bonus">Free class included, limited time</span></p>')}
      </div>
    </div>
  </div>
</section>

<section id="what" class="sec what">
  <div class="wrap">
    <h2 class="giant">${lines('What you get')}</h2>
    <div class="get">
      <div class="tabs" role="tablist" aria-label="What you get">${GET.map(([id, t], i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${!i}"${i ? ' tabindex="-1"' : ''}>${t.replace('The ', '')}</button>`).join('')}</div>
      <div class="panels">${GET.map(([id, t, d, tags, visual], i) => `<div role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" class="panel panel-${id}${i ? '' : ' on'}">
        <div class="visual">${visual}</div>
        <div class="panel-text"><h3>${t}</h3><p>${d}</p>${tags ? `<p class="who">${tags}</p>` : ''}${id === 'workshops' ? bonus('<p class="panel-bonus">Limited time: Full Access includes one free class.</p>') : ''}${id === 'workshops' ? '<a class="more" href="/workshops/">See workshops &rarr;</a>' : ''}</div>
      </div>`).join('')}</div>
    </div>
  </div>
</section>

${SHOW_STARTER ? `<section id="pricing" class="sec pricing">
  <div class="wrap">
    <h2 class="giant">${lines('Choose your <em>membership</em>')}</h2>
    <div class="plans">
      <article class="plan full" aria-labelledby="p-full">
        <div class="pass" data-tilt><img src="/assets/fx/pass-full.webp" width="720" height="960" loading="lazy" decoding="async" alt="Black Full Access card with orange detailing"></div>
        <div class="plan-body">
          <p class="plan-top"><span class="plan-name" id="p-full">Full Access</span><span class="best">Best value</span></p>
          <p class="price">$299.99</p>
          <p class="term">USD one-time payment, plus taxes and fees</p>
          <p class="pitch">Unlock everything immediately.</p>
          ${bonus('<p class="bonus-box"><b>Limited-time bonus</b> Get a free class when you join with Full Access.</p>')}
          <ul class="yes">${['Everything included in Starter Access', 'Immediate access to the complete course', 'Full private Discord community', 'All membership calls channels', 'Educational resources', 'Lifetime access to core lessons', ...(FREE ? ['One free class for a limited time'] : [])].map((x) => `<li><span>${x}</span></li>`).join('')}</ul>
          <div class="plan-cta">${join('pricing', 'Get Full Access')}
          ${ask('pricing')}
          <p class="plan-fine">One payment. No recurring membership fees.</p></div>
        </div>
      </article>
      <article class="plan calls-plan" id="access-calls" aria-labelledby="p-calls">
        <div class="pass" data-tilt><img src="/assets/fx/pass-calls.webp" width="720" height="960" loading="lazy" decoding="async" alt="Silver Starter Access card"></div>
        <div class="plan-body">
          <p class="plan-top"><span class="plan-name" id="p-calls">Starter Access</span></p>
          <p class="price">$99.99</p>
          <p class="term">Every 14 days</p>
          <p class="pitch">Learn progressively.</p>
          <ul class="yes"><li><span>Access to our calls channels</span></li><li><span>Progressive access to course lessons</span></li><li><span>A new lesson every two weeks</span></li><li><span>Access to student questions and support</span></li></ul>
          <ul class="no" aria-label="Not included"><li>No full Discord community, general chat, Yap or giveaways</li></ul>
          <div class="plan-cta">${starter('pricing_calls')}
          <p class="plan-fine">Unlock a new lesson every two weeks as your membership renews. $99.99 recurs every 14 days until canceled. To cancel, ${support('Cancel Starter Access', 'message our team')}.</p></div>
        </div>
      </article>
    </div>
    <table class="compare">
      <caption><span class="wide-only">Side by side</span><span class="phone-only">What&rsquo;s different</span></caption>
      <thead><tr><th scope="col"><span class="sr">What you get</span></th><th scope="col">Starter</th><th scope="col">Full Access</th></tr></thead>
      <tbody>
        <tr class="same"><th scope="row">Calls channels</th><td>Yes</td><td>Yes</td></tr>
        <tr class="same"><th scope="row">Student questions and support</th><td>Yes</td><td>Yes</td></tr>
        <tr><th scope="row">Course lessons</th><td>One every 2 weeks</td><td>All at once</td></tr>
        <tr><th scope="row">Full community, general chat, Yap, giveaways</th><td class="none">No</td><td>Yes</td></tr>
        ${bonus('<tr><th scope="row">Free class (limited time)</th><td class="none">No</td><td>Yes</td></tr>')}
        <tr><th scope="row">You pay</th><td>$99.99 every 14 days</td><td>$299.99 once</td></tr>
      </tbody>
    </table>
    <p class="fineprint">Taxes and fees are added at checkout. Trading memecoins is high risk and you can lose what you put in. Workshops and private mentorship are separate purchases.</p>
  </div>
</section>

` : `<section id="pricing" class="sec pricing solo">
  <div class="wrap">
    <h2 class="giant">${lines('Get <em>Full Access</em>')}</h2>
    <article class="plan full offer" aria-labelledby="p-full">
      <div class="offer-buy">
        <p class="plan-top"><span class="plan-name" id="p-full">Full Access</span></p>
        <p class="price">$299.99</p>
        <p class="term">USD one-time payment, plus taxes and fees</p>
        ${bonus('<p class="bonus-box"><b>Limited-time bonus</b> Get a free class when you join with Full Access.</p>')}
        <div class="plan-cta">${join('pricing', 'Get Full Access')}
        ${ask('pricing')}
        <p class="plan-fine">One payment. No recurring membership fees.</p></div>
      </div>
      <ul class="yes">${['Immediate access to the complete course', 'Full private Discord community', 'All membership calls channels', 'Student questions and support', 'Educational resources', 'Lifetime access to core lessons', ...(FREE ? ['One free class for a limited time'] : [])].map((x) => `<li><span>${x}</span></li>`).join('')}</ul>
    </article>
    <p class="fineprint">Taxes and fees are added at checkout. Trading memecoins is high risk and you can lose what you put in. Workshops and private mentorship are separate purchases.</p>
  </div>
</section>

`}
<section id="trenches" class="sec trenches">
  <div class="wrap">
    <div class="head-row">
      <h2 class="giant">${lines('Inside the <em>trenches</em>')}</h2>
      <div class="rail-controls">
        <button type="button" data-step="-1" aria-label="Previous card">&larr;</button>
        <button type="button" id="rail-pause" aria-pressed="false">Pause</button>
        <button type="button" data-step="1" aria-label="Next card">&rarr;</button>
      </div>
    </div>
    <p class="lead">Past calls from the server. Tap a card to look closer.</p>
  </div>
  <div class="rail" id="rail" tabindex="0" role="group" aria-label="Past call cards">${rail}</div>
  <div class="wrap">
    <p class="risk">Each number is how far the token moved after the call, tracked by Phanes. It is not member profit and says nothing about the next one. Most memecoins lose value.</p>
    <div class="how">
      <div>
        <h3 class="sub">How a call works</h3>
        <ol class="flow"><li>We find it.</li><li>We research it.</li><li>We share it with the community.</li><li>We follow what happens next.</li></ol>
      </div>
      <figure class="example">
        <button type="button" ${view(CALLS[0])} aria-label="Open the $SCAM call card"><img src="/assets/img/call-scam-880.jpg" width="880" height="495" loading="lazy" decoding="async" alt="Phanes call card for $SCAM"></button>
        <figcaption>
          <p class="example-h">One past call: $SCAM</p>
          <dl><div><dt>Posted by</dt><dd>AVOID.CHRIS</dd></div><div><dt>Market cap at call</dt><dd>42.4K</dd></div><div><dt>Card reads</dt><dd>383X after 1d 3h</dd></div></dl>
          <p class="note">A past example picked because it moved. Most don&rsquo;t do this.</p>
        </figcaption>
      </figure>
    </div>
  </div>
</section>

<section id="members" class="sec members">
  <div class="wrap">
    <h2 class="giant">${lines('The <em>community</em>')}</h2>
    <div class="community">
      <figure class="photo"><img src="/assets/img/founder.jpg" width="900" height="1200" loading="lazy" decoding="async" alt="Chepeex, founder of Trader U, at a gas station at night"><figcaption>Chepeex, founder</figcaption></figure>
      <div class="film">
        ${player({ id: 'intro', file: '/assets/video/intro.mp4', captions: '/assets/video/intro.vtt', poster: '/assets/img/intro-poster.jpg', label: 'Trader U introduction, 16 seconds', shape: 'wide' })}
        <p class="lead">Lessons, student chat, student help and people talking about the market. Nobody trades for you.</p>
      </div>
    </div>
    <h2 class="giant hear">${lines('Hear from <em>our members.</em>')}</h2>
    <div class="videos">${member(1)}${member(2)}</div>
    <p class="risk">Individual experiences, not typical results. Trading memecoins is high risk and you can lose what you put in.</p>
  </div>
</section>

<section id="faq" class="sec faq">
  <div class="wrap faq-grid">
    <header><h2 class="giant">${lines('FAQ')}</h2><p class="lead">Still stuck? Send us a message and we&rsquo;ll email you back.</p></header>
    <div class="qa">${FAQ.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
  </div>
</section>

<section id="join" class="sec final">
  <div class="wrap">
    <div class="coin" data-coin aria-hidden="true"><img src="/assets/fx/coin.webp" width="640" height="640" loading="lazy" decoding="async" alt=""><canvas width="260" height="260" data-sheet="/assets/fx/coin-sheet.webp"></canvas></div>
    <h2 class="giant">${lines('Join Trader U <em>3.0</em>')}</h2>
    ${bonus('<p class="bonus-line"><b>Join today.</b> Get your first class free with Full Access.</p>')}
    ${join('final', 'Get Full Access', false)}
    <p class="buy-price">${PRICE_LINE}</p>
    ${ask('final')}
    ${bonus('<p class="final-fine">Free class is a limited-time bonus.</p>')}
  </div>
</section>
</main>

<footer>
  <div class="wrap">
    <div class="foot"><span class="brand">${brandMark}</span>
      <nav aria-label="Legal"><a href="terms.html">Terms of Service</a><a href="privacy.html">Privacy Policy</a><a href="refund.html">Refund Policy</a><a href="eula.html">EULA</a><a href="#support" class="js-open-help foot-support">Contact Support</a></nav></div>
    <p class="legal">${read('partials/legal.html')}</p>
  </div>
</footer>

<div class="sticky" id="sticky"><a href="/checkout" class="btn btn-go" data-cta="sticky" data-plan="full" data-value="299.99"><span>Get Full Access</span><span><b>$299.99</b> <i aria-hidden="true">&rarr;</i></span></a></div>

<button id="live-help-btn" type="button" aria-haspopup="dialog" aria-controls="help-modal" aria-label="Contact Support" class="live-help">
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>Contact Support</span>
</button>

<dialog id="viewer" aria-label="Full screen viewer">
  <button type="button" data-close aria-label="Close">&#10005;</button>
  <div class="viewer-body"></div>
  <p class="viewer-cap"></p>
</dialog>

${duo(`<dialog id="promo" aria-labelledby="promo-h"${STARTER_OPEN ? '' : ' data-off'}>
  <button type="button" class="promo-x" data-close aria-label="Close">&#10005;</button>
  <div class="promo-art"><img data-src="/assets/fx/pass-calls.webp" alt="Silver Starter Access card" width="720" height="960"></div>
  <div class="promo-body">
    <h2 id="promo-h">Start with <em>Trader U.</em></h2>
    <p class="promo-price"><b>$99.99</b><span>Every 14 days</span></p>
    <p class="promo-copy">Get access to our calls, ask questions and unlock new lessons as you go.</p>
    ${starter('popup', 'btn btn-go')}
    <a href="#pricing" class="btn btn-line" data-close data-track="popup_view_full"><span>Get Full Access <i aria-hidden="true">&mdash;</i> <b>$299.99</b></span></a>
    <p class="promo-fine">$99.99 recurs every 14 days until canceled. To cancel, message our team.</p>
  </div>
</dialog>`)}

${read('partials/support-modal.html')}${read('partials/support.js.html')}
<script>
${read('app.js')}</script>
</body>
</html>
`;
writeFileSync(root + 'index.html', page);

mkdirSync(root + 'join', { recursive: true });
writeFileSync(root + 'join/index.html', joinPage({ css: read('styles.css'), bonus }));

/* where Calendly sends someone after they finish booking */
mkdirSync(root + 'call-booked', { recursive: true });
writeFileSync(root + 'call-booked/index.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex"><meta name="referrer" content="strict-origin-when-cross-origin"><meta name="theme-color" content="#070708"><title>Your call is booked | Trader U</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
@font-face{font-family:Anton;src:url(/assets/fonts/anton-400.woff2) format('woff2');font-display:swap}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:radial-gradient(60% 45% at 50% 20%,#23130f,#070708 70%);color:#F5F3EE;font:17px/1.55 system-ui,sans-serif;text-align:center}
main{width:100%;max-width:640px;padding:28px 20px calc(28px + env(safe-area-inset-bottom))}
h1{font:400 clamp(36px,10vw,54px)/1.02 Anton,'Arial Narrow',sans-serif;text-transform:uppercase;margin:0 0 12px}
p{color:#C4C0B8;margin:0 0 18px}
video{display:block;width:100%;aspect-ratio:16/9;background:#000;margin:0 0 24px}
p.ready{color:#F5F3EE;margin-bottom:12px}
a{display:block;max-width:420px;margin:0 auto;padding:18px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:15px;text-decoration:none;background:#FF5A36;color:#070708}
</style></head>
<body><main>
<h1>Your call is booked.</h1>
<p>Before we talk, watch this quick video to see what&rsquo;s inside Trader U.</p>
<video controls playsinline preload="metadata" poster="/assets/img/intro-poster.jpg" aria-label="Trader U overview video">
<source src="/assets/video/intro.mp4" type="video/mp4">
<track kind="captions" src="/assets/video/intro.vtt" srclang="en" label="English" default>
</video>
<p class="ready">Ready to get started now?</p>
<a href="/checkout">Get Full Access</a>
</main></body></html>
`);

/* plain standalone pages buyers land on after paying */
const notePage = (title, body) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex"><meta name="theme-color" content="#070708"><title>${title} | Trader U</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
@font-face{font-family:Anton;src:url(/assets/fonts/anton-400.woff2) format('woff2');font-display:swap}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:radial-gradient(60% 45% at 50% 25%,#23130f,#070708 70%);color:#F5F3EE;font:17px/1.6 system-ui,sans-serif}
main{padding:32px 22px;max-width:460px}
h1{font:400 40px/1.02 Anton,'Arial Narrow',sans-serif;text-transform:uppercase;margin:0 0 14px}
p,li{color:#C4C0B8}li{margin-bottom:8px}
a{display:block;padding:16px;margin-top:12px;text-align:center;font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:14px;text-decoration:none;color:#F5F3EE;box-shadow:inset 0 0 0 1px rgba(255,255,255,.3)}
a.go{background:#FF5A36;color:#070708;box-shadow:none}
</style></head>
<body><main>
${body}
<a href="/">Back to the home page</a>
</main></body></html>
`;
writeFileSync(root + 'free-class/index.html', notePage(FREE ? 'Claim your free class' : 'Free class offer ended', FREE ? `<h1>Claim your free class</h1>
<p>Your Full Access purchase comes with one free class.</p>
<ol><li>Tap the button below.</li><li>Enter the same email you used at checkout, and your Instagram username.</li><li>Send the message. Our team will check your purchase and reply by email with your class details.</li></ol>
<a class="go" href="/#support-free-class">Claim my free class</a>` : `<h1>This offer has ended</h1>
<p>The free class offer is no longer available. If you joined while it was running, send us a message with the email you used at checkout.</p>
<a class="go" href="/#support-free-class">Contact support</a>`));
writeFileSync(root + 'starter-welcome/index.html', notePage('Set up Starter Access', `<h1>Set up your access</h1>
<p>Two steps and your calls, student questions and first lesson appear in Discord.</p>
<ol><li>Connect your Discord account to Whop. Use the same Whop account you just paid with.</li><li>Join the Trader U Discord server with that Discord account.</li></ol>
<p>Your access is added within a few minutes of doing both.</p>
<a class="go" href="https://whop.com/@me/settings/external-accounts/" target="_blank" rel="noopener">1. Connect Discord</a>
${config.discordInvite ? `<a class="go" href="${config.discordInvite}" target="_blank" rel="noopener">2. Join the server</a>` : ''}
<a href="/#support">Contact support</a>`));
console.log('index.html', page.length);
