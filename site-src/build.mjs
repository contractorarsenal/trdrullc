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
const TBC = '<span class="tbc">To be confirmed before launch</span>';
const join = (loc, label = 'Join Trader U', cls = 'btn btn-go') =>
  `<a href="/checkout" class="${cls}" data-cta="${loc}" data-plan="full" data-value="299" data-magnet><span>${label} <i aria-hidden="true">&mdash;</i> <b>${PRICE.full}</b></span></a>`;
const calls = (loc, label, cls = 'btn btn-line') =>
  `<a href="/checkout/calls" class="${cls}" data-cta="${loc}" data-plan="calls" data-value="99.99" data-magnet><span>${label}</span></a>`;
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
    tag('Full Access', 'full'), '<img src="/assets/img/chart.jpg" width="1280" height="720" loading="lazy" decoding="async" alt="A memecoin price chart on a trading screen">'],
  ['calls', 'The calls', 'See what our callers are watching and why they&rsquo;re interested.',
    tag('Calls Only') + tag(`Full Access: ${TBC.replace(/<[^>]+>/g, '').toLowerCase()}`, 'sep'), '<img src="/assets/img/call-cate-880.jpg" width="880" height="495" loading="lazy" decoding="async" alt="A past Trader U call card for $CATE">'],
  ['community', 'The community', 'Ask questions, share ideas and learn alongside other traders in our private Discord.',
    tag('Full Access', 'full'), '<ul class="chan"><li>lessons</li><li>student-chat</li><li>student-help</li><li>market-discussion</li></ul>'],
  ['workshops', 'The workshops', 'Join live sessions covering research, entries, exits and risk management. About 30 minutes, two to three a month.',
    tag('Sold separately', 'sep'), '<ul class="topics"><li>Better entries</li><li>Risk and position sizing</li><li>Taking profit</li><li>Finding coins early</li><li>Reading memecoin charts</li><li>Your daily routine</li></ul>'],
  ['mindset', 'The mindset', 'Learn how to control your emotions, avoid chasing pumps and stick to a plan.',
    '', '<ul class="habits"><li>Pick your exit before you buy.</li><li>Don&rsquo;t chase a pump.</li><li>Write down every trade.</li></ul>'],
];

const FAQ = [
  ['What is Trader U?', 'A memecoin trading community with a course. You learn how to find coins, research them and manage your risk.'],
  ['What&rsquo;s the difference between Full Access and Calls Only?', 'Full Access is one $299 payment for the course and the private Discord. Calls Only is $99.99 every 14 days for the calls channels and nothing else.'],
  ['Does Full Access include the calls channels?', `${TBC}.`],
  ['How am I billed?', 'Full Access is charged once. Calls Only is charged $99.99 every 14 days. Taxes and fees are added at checkout.'],
  ['How do I cancel Calls Only?', `${TBC}: how to cancel, when it takes effect and what happens to your channel access.`],
  ['I&rsquo;ve never traded. Can I join?', 'Yes. The course starts with wallet setup and the basics.'],
  ['Are the calls financial advice?', 'No. They show what traders are watching. You make your own decisions, and you can lose money.'],
  ['Are workshops or mentorship included?', 'No. Both are sold separately.'],
  ['What is the refund policy?', read('partials/refund.html')],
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

const DESC = 'Learn how to find memecoins, research them and manage your risk with the Trader U community. Full Access is $299, one time.';
const ld = { '@context': 'https://schema.org', '@type': 'Product', name: 'Trader U Full Access', description: DESC, brand: { '@type': 'Brand', name: 'Trader U' }, image: 'https://traderuinsider.com/assets/img/og.jpg', offers: { '@type': 'Offer', price: '299.00', priceCurrency: 'USD', url: 'https://traderuinsider.com/', availability: 'https://schema.org/InStock' } };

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
      <a href="/checkout" class="btn btn-go btn-sm" data-cta="nav" data-plan="full" data-value="299"><span>Join <i aria-hidden="true">&mdash;</i> <b>$299</b></span></a>
      <button id="burger" class="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="menu"><span></span><span></span></button>
    </div>
  </div>
</nav>
<dialog id="menu" aria-label="Menu">
  <div class="menu-head"><span class="brand">${brandMark}</span><button type="button" data-close aria-label="Close menu">&#10005;</button></div>
  <div class="menu-links">${NAV.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</div>
  ${join('menu')}
</dialog>

<main id="main">
<section class="hero" id="hero">
  <div class="stage" aria-hidden="true"><canvas id="gl"></canvas><div class="vignette"></div></div>
  <div class="wrap hero-in">
    <div class="hero-art" id="art" aria-hidden="true">
      <img class="art-calls" src="/assets/fx/pass-calls.webp" width="720" height="960" alt="">
      <img class="art-full" src="/assets/fx/pass-full.webp" width="720" height="960" alt="" fetchpriority="high">
    </div>
    <div class="hero-copy">
      <p class="lockup">Trader U <b>3.0</b></p>
      <h1>${lines('Know what', 'you&rsquo;re buying.', '<em>Know when</em>', '<em>to get out.</em>')}</h1>
      <p class="hero-sub">Learn how to find memecoins, research them, manage your risk and build your own trading strategy alongside the Trader U community.</p>
      <div class="hero-act">
        <div class="hero-btns">
          <div>${join('hero')}<p class="hero-term">One-time payment.</p></div>
          <a href="#what" class="btn btn-line" data-track="see_inside" data-magnet><span>See what&rsquo;s inside</span></a>
        </div>
        <a class="hero-alt" href="#access-calls" data-track="calls_link">Just want the calls? <b>$99.99 every 14 days.</b></a>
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
        <div class="panel-text"><h3>${t}</h3><p>${d}</p>${tags ? `<p class="who">${tags}</p>` : ''}${id === 'workshops' ? '<a class="more" href="/workshops/">See workshops &rarr;</a>' : ''}</div>
      </div>`).join('')}</div>
    </div>
  </div>
</section>

<section id="pricing" class="sec pricing">
  <div class="wrap">
    <h2 class="giant">${lines('Choose your <em>membership</em>')}</h2>
    <div class="plans">
      <article class="plan full" aria-labelledby="p-full">
        <div class="pass" data-tilt><img src="/assets/fx/pass-full.webp" width="720" height="960" loading="lazy" decoding="async" alt="Black Full Access card with orange detailing"></div>
        <div class="plan-body">
          <h3 class="plan-name" id="p-full">Full Access</h3>
          <p class="price">$299</p>
          <p class="term">One-time payment</p>
          <ul class="yes">${['Full trading course', 'Private Discord community', `Calls channels ${TBC}`, 'Memecoin research', 'Wallet tracking', 'Risk management', 'Entry and exit strategies', 'Lifetime access to core lessons'].map((x) => `<li><span>${x}</span></li>`).join('')}</ul>
          <div class="plan-cta">${join('pricing', 'Join Trader U 3.0')}
          <p class="plan-fine">One payment. No recurring membership fees.</p></div>
        </div>
      </article>
      <article class="plan calls-plan" id="access-calls" aria-labelledby="p-calls">
        <div class="pass" data-tilt><img src="/assets/fx/pass-calls.webp" width="720" height="960" loading="lazy" decoding="async" alt="Silver Calls Only card"></div>
        <div class="plan-body">
          <h3 class="plan-name" id="p-calls">Calls Only</h3>
          <p class="price">$99.99</p>
          <p class="term">Every 14 days</p>
          <ul class="yes"><li>Access to the designated calls channels</li></ul>
          <ul class="no" aria-label="Not included"><li>No full course</li><li>No general community access</li></ul>
          <div class="plan-cta">${calls('pricing_calls', `Get the calls <i aria-hidden="true">&mdash;</i> <b>${PRICE.calls}</b>`)}
          <p class="plan-fine">Recurring: $99.99 is charged every 14 days. Cancellation terms ${TBC.toLowerCase()}. Not a payment toward Full Access.</p></div>
        </div>
      </article>
    </div>
    <p class="fineprint">Taxes and fees are added at checkout. Calls are not financial advice, and you can lose what you put in. Workshops and 1-on-1 mentorship are sold separately.</p>
  </div>
</section>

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
    <header><h2 class="giant">${lines('FAQ')}</h2><p class="lead">Still stuck? Hit Live Help and we&rsquo;ll email you back.</p></header>
    <div class="qa">${FAQ.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
  </div>
</section>

<section id="join" class="sec final">
  <div class="wrap">
    <h2 class="giant">${lines('Join Trader U.')}</h2>
    ${join('final', 'Join Trader U', 'btn btn-ink')}
    <p>One-time payment. No recurring membership fees.</p>
  </div>
</section>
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
  <div class="promo-art"><img data-src="/assets/fx/pass-calls.webp" alt="Silver Calls Only card" width="720" height="960"></div>
  <div class="promo-body">
    <h2 id="promo-h">Just want the <em>calls?</em></h2>
    <p class="promo-price"><b>$99.99</b><span>Every 14 days</span></p>
    <p class="promo-copy">Get access to our private calls channels.</p>
    ${calls('popup', 'Start today', 'btn btn-go')}
    <a href="#pricing" class="btn btn-line" data-close data-track="popup_view_full"><span>View Full Access <i aria-hidden="true">&mdash;</i> <b>$299</b></span></a>
    <p class="promo-fine">$99.99 is charged every 14 days. Cancellation terms ${TBC.toLowerCase()}.</p>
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
