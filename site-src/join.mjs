// Builds /join: a short landing page in English and Spanish. Sells Full Access; Telegram for people still deciding.
// Both languages are in the page and share one set of links. Written by build.mjs.
const TELEGRAM = 'https://t.me/+9yaCOQhFVAcxYTZh';

// The amount the Full Access checkout charges before taxes and fees.
const PRICE = 299.99;

export function joinPage({ css, bonus }) {
  // one string in each language; the CSS shows the one matching <html lang>
  const t = (en, es) => `<span data-l="en">${en}</span><span data-l="es" lang="es">${es}</span>`;
  const join = (loc) =>
    `<a href="/checkout" class="btn btn-go" data-cta="${loc}">${t(`Join Full Access`, `Únete a Full Access`)}</a>`;
  const telegram = (cta, label) =>
    `<a class="tg" href="${TELEGRAM}" target="_blank" rel="noopener" data-cta="${cta}">${label}</a>`;
  const img = (src, w, h, en, es, extra = 'loading="lazy"') =>
    `<img src="${src}" width="${w}" height="${h}" ${extra} decoding="async" alt="${en}" data-alt-en="${en}" data-alt-es="${es}">`;

  const LEARN = [
    [t('Research a coin before you buy it.', 'Investiga una moneda antes de comprarla.')],
    [t('Read charts and track wallets.', 'Lee gráficas y rastrea billeteras.')],
    [t('Plan your entry, your exit and your risk.', 'Planea tu entrada, tu salida y tu riesgo.')],
  ];
  const INSIDE = [
    [img('/assets/img/chart.jpg', 1280, 720, 'A memecoin price chart', 'Gráfica de precio de una memecoin'),
      t('The complete course', 'El curso completo'),
      t('Every lesson is open to you as soon as you join.', 'Tienes todas las lecciones disponibles desde que entras.')],
    [img('/assets/img/founder.jpg', 900, 1200, 'Chepeex, founder of Trader U', 'Chepeex, fundador de Trader U'),
      t('The private Discord', 'El Discord privado'),
      t('Ask questions and learn alongside other traders.', 'Haz preguntas y aprende junto a otros traders.')],
    [img('/assets/img/call-cate-880.jpg', 880, 495, 'A past call card for $CATE', 'Tarjeta de una alerta pasada de $CATE'),
      t('The member calls channels', 'Los canales de calls para miembros'),
      t('See what our callers are watching and why.', 'Mira qué monedas siguen nuestros callers y por qué.')],
  ];
  const TITLE = { en: 'Join Trader U | Memecoin Course and Community', es: 'Únete a Trader U | Curso y comunidad de memecoins' };
  const DESC = 'Learn how to research memecoins, plan your trades and manage your risk with Trader U.';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${TITLE.en}</title>
<meta name="description" content="${DESC}">
<meta name="theme-color" content="#070708">
<link rel="canonical" href="https://traderuinsider.com/join/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Trader U">
<meta property="og:url" content="https://traderuinsider.com/join/">
<meta property="og:title" content="Trader U | Know what you're buying. Know when to get out.">
<meta property="og:description" content="${DESC}">
<meta property="og:image" content="https://traderuinsider.com/assets/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<script>
/* language before first paint: ?lang=, then the last choice, then the phone's language */
(function(){var l=(/[?&]lang=(en|es)/.exec(location.search)||[])[1];try{l=l||localStorage.getItem('u-lang')}catch(e){}
document.documentElement.lang=l||(/^es/i.test(navigator.language||'')?'es':'en')})();
</script>
<link rel="preload" href="/assets/fonts/anton-400.woff2" as="font" type="font/woff2" crossorigin>
<style>
${css}
/* ── /join ── */
html[lang=en] [data-l=es],html[lang=es] [data-l=en]{display:none}
.lang{display:flex;box-shadow:inset 0 0 0 1px var(--line-2)}
.lang button{min-width:44px;min-height:44px;padding:0 12px;font:600 14px/1 var(--label);letter-spacing:.14em;text-transform:uppercase;color:var(--grey)}
.lang button[aria-pressed=true]{background:var(--white);color:var(--black)}
.j-hero{padding:calc(var(--nav) + env(safe-area-inset-top) + 4px) 0 var(--s4);min-height:100svh;display:flex;align-items:center;
  background:radial-gradient(90% 34% at 50% 22%,rgba(255,90,54,.17),transparent 72%)}
.j-hero .wrap{width:100%;display:grid;gap:10px;text-align:center;justify-items:center}
.j-hero .card-art{height:clamp(120px,calc(100svh - 472px),340px);width:auto;filter:drop-shadow(0 24px 26px rgba(0,0,0,.7))}
.j-hero h1{position:relative;z-index:1;font-size:clamp(31px,9.2vw,76px);text-wrap:balance}
.j-hero h1 em{display:block}
.j-sub{color:var(--grey);max-width:40ch;line-height:1.45;font-size:16px;text-wrap:balance}
.j-hero .btn,.j-final .btn{width:100%;max-width:420px;padding:0 16px}
.j-term{font-size:14px;color:var(--grey);line-height:1.45}
.j-term b{color:var(--white);font-weight:600}
.tg{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 8px;text-align:center;text-underline-offset:4px;text-decoration-color:var(--orange)}
.j-sec h2{text-align:left;margin-bottom:var(--s3)}
.j-learn{counter-reset:n;display:grid;border-top:1px solid var(--line)}
.j-learn li{counter-increment:n;display:flex;gap:18px;align-items:baseline;padding:18px 0;border-bottom:1px solid var(--line);font-size:18px;line-height:1.4}
.j-learn li::before{content:"0" counter(n);font:400 24px/1 var(--display);color:var(--orange)}
.j-inside{display:grid;gap:var(--s3)}
.j-inside img{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;object-position:50% 25%;background:var(--coal)}
.j-inside h3{font:600 24px/1.1 var(--label);letter-spacing:.06em;text-transform:uppercase;margin:14px 0 4px}
.j-inside p{color:var(--grey)}
.j-final{text-align:center}
.j-final .wrap{display:grid;justify-items:center;gap:14px}
.j-wide{max-width:820px}
.j-bonus{color:var(--orange);font:600 15px/1.3 var(--label);letter-spacing:.14em;text-transform:uppercase}
@media(min-width:760px){.j-inside{grid-template-columns:repeat(3,1fr)}}
@media(max-height:620px){.j-hero .card-art{display:none}}
</style>
</head>
<body>
<a href="#main" class="skip-link">${t('Skip to main content', 'Saltar al contenido')}</a>
<nav id="nav" class="solid">
  <div class="nav-in">
    <a href="/" class="brand">Trader <b>U</b> <em>3.0</em></a>
    <div class="lang" role="group" aria-label="Language / Idioma">
      <button type="button" data-lang="en" lang="en" aria-label="English">EN</button>
      <button type="button" data-lang="es" lang="es" aria-label="Español">ES</button>
    </div>
  </div>
</nav>

<main id="main">
<section class="j-hero">
  <div class="wrap">
    ${img('/assets/fx/pass-full.webp', 720, 960, 'Trader U Full Access card', 'Tarjeta Full Access de Trader U', 'class="card-art" fetchpriority="high"')}
    <h1>${t("Know what you’re buying. <em>Know when to get out.</em>", 'Entiende lo que compras. <em>Aprende cuándo salir.</em>')}</h1>
    <p class="j-sub">${t('Learn how to research memecoins, plan your trades, and manage your risk with Trader U.', 'Aprende a investigar memecoins, planear tus trades y manejar tu riesgo con Trader U.')}</p>
    ${join('join_hero')}
    <p class="j-term"><b>$${PRICE} USD</b> ${t('one time, plus taxes and fees.', 'en un solo pago, más impuestos y cargos.')}</p>
    ${telegram('telegram_hero', t('Still deciding? Join us on Telegram', '¿Todavía lo piensas? Únete en Telegram'))}
  </div>
</section>

<section class="sec j-sec">
  <div class="wrap j-wide">
    <h2 class="giant">${t('What you’ll learn', 'Lo que vas a aprender')}</h2>
    <ol class="j-learn">${LEARN.map(([x]) => `<li><span>${x}</span></li>`).join('')}</ol>
  </div>
</section>

<section class="sec j-sec">
  <div class="wrap">
    <h2 class="giant">${t('Inside Full Access', 'Qué incluye Full Access')}</h2>
    <div class="j-inside">${INSIDE.map(([pic, h, p]) => `<article>${pic}<h3>${h}</h3><p>${p}</p></article>`).join('')}</div>
  </div>
</section>

<section class="sec j-final">
  <div class="wrap j-wide">
    <h2 class="giant">${t('Ready when you are.', 'Cuando tú quieras.')}</h2>
    <p class="j-term"><b>$${PRICE} USD</b> ${t('one time, plus taxes and fees. No recurring membership fees.', 'en un solo pago, más impuestos y cargos. Sin cuotas recurrentes.')}</p>
    ${bonus(`<p class="j-bonus">${t('Limited time: one free class included', 'Por tiempo limitado: incluye una clase gratis')}</p>`)}
    ${join('join_final')}
    <p class="j-sub">${t('Not sure yet? Get to know Trader U on Telegram first.', '¿Aún no estás seguro? Primero conoce Trader U en Telegram.')}</p>
    ${telegram('telegram_final', t('Join us on Telegram', 'Únete en Telegram'))}
  </div>
</section>
</main>

<footer>
  <div class="wrap">
    <div class="foot"><span class="brand">Trader <b>U</b> <em>3.0</em></span>
      <nav aria-label="Legal"><a href="/terms.html">${t('Terms of Service', 'Términos (en inglés)')}</a><a href="/privacy.html">${t('Privacy Policy', 'Privacidad (en inglés)')}</a><a href="/refund.html">${t('Refund Policy', 'Reembolsos (en inglés)')}</a><a href="/#support">${t('Contact Support', 'Soporte')}</a></nav></div>
    <p class="legal">${t('© 2026 Trader U. Memecoin trading involves significant risk. Most memecoins lose value, and you may lose all capital used in a trade. Past performance is not indicative of future results. Trader U provides educational content and does not provide financial, investment, legal, or tax advice. Never trade more than you can afford to lose.',
      '© 2026 Trader U. Operar con memecoins implica un riesgo considerable. La mayoría de las memecoins pierden valor y puedes perder todo el dinero que uses en una operación. Los resultados pasados no indican resultados futuros. Trader U ofrece contenido educativo y no da asesoría financiera, de inversión, legal ni fiscal. Nunca arriesgues más de lo que puedas perder.')}</p>
  </div>
</footer>

<script>
(function () {
  var doc = document.documentElement, titles = ${JSON.stringify(TITLE)};
  function show(l, chosen) {
    doc.lang = l;
    document.title = titles[l];
    document.querySelectorAll('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.lang === l); });
    document.querySelectorAll('[data-alt-es]').forEach(function (i) { i.alt = i.getAttribute('data-alt-' + l); });
    if (!chosen) return;
    try { localStorage.setItem('u-lang', l); } catch (e) {}
    history.replaceState(null, '', '?lang=' + l);
  }
  document.querySelectorAll('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.lang, true); }); });
  show(doc.lang);
  /* same event names as the home page */
  window.dataLayer = window.dataLayer || [];
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-cta]');
    if (!a) return;
    var data = { cta_location: a.dataset.cta, language: doc.lang }, buy = a.getAttribute('href') === '/checkout';
    var name = buy ? 'checkout_initiated' : 'telegram_click';
    if (buy) { data.plan = 'full'; data.value = ${PRICE}; data.currency = 'USD'; }
    window.dataLayer.push(Object.assign({ event: name }, data));
    if (window.zaraz) window.zaraz.track(name, data);
  });
})();
</script>
</body>
</html>
`;
}
