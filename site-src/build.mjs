// Builds index.html and assets/js/scene.js.  Run: npm run build (inside site-src)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import config from './config.mjs';
import { joinPage } from './join.mjs';
import { pixelHead } from '../src/pixel.js';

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
/* English is the page at /, Spanish is the same page at /?lang=es (the Worker serves es/index.html there) */
let ES = false;
const t = (en, es) => (ES ? es : en);
/* Starter sales follow the Worker's own switch, so the page never offers a checkout that is closed */
const STARTER_OPEN = (process.env.STARTER_OPEN || /^\s*STARTER_CHECKOUT_OPEN\s*=\s*"(\w+)"/m.exec(readFileSync(root + 'wrangler.toml', 'utf8'))?.[1]) === 'true';
if (STARTER_OPEN && !process.env.STARTER_OPEN && !(config.starterFulfillmentVerified && config.discordInvite)) throw new Error('STARTER_CHECKOUT_OPEN is "true" but config.mjs still needs starterFulfillmentVerified: true (after a tested renewal) and discordInvite.');
const starter = (loc, cls = 'btn btn-line') =>
  STARTER_OPEN
    ? `<a href="/checkout/calls" class="${cls}" data-cta="${loc}" data-plan="calls" data-value="99.99" data-magnet><span>${t('Start today', 'Empieza hoy')} <i aria-hidden="true">&mdash;</i> <b>$99.99</b></span></a>`
    : `<span class="btn btn-line btn-wait"><span>${t('Opening soon', 'Pronto disponible')}</span></span>`;
const support = (topic, label) => `<a href="#support" class="js-open-help" data-topic="${topic}">${label ?? t('Contact Support', 'Contactar a soporte')}</a>`;
const join = (loc, label, price = true) =>
  `<a href="/checkout" data-checkout class="btn btn-go" data-cta="${loc}" data-plan="full" data-value="299.99" data-magnet><span>${label ?? t('Get Full Access', 'Únete a Trader U')}${price ? ` <i aria-hidden="true">&mdash;</i> <b>${PRICE.full}</b>` : ''}</span></a>`;
const priceLine = () => `<b>${PRICE.full} USD</b> ${t('one-time payment, plus taxes and fees', 'en un solo pago, más impuestos y cargos')}`;
const planName = () => t('Full Access', 'Acceso completo');
/* the second option, for people with questions: always directly under a buy button and its price */
const ask = (loc) => `<p class="ask">${t('Have questions before you join?', '¿Tienes preguntas antes de unirte?')} <a href="https://calendly.com/dotcomjayy/new-meeting" data-track="book_call" data-loc="${loc}">${t('Book a call to learn more', 'Agenda una llamada para saber más')}</a></p>`;
const lines = (...l) => l.map((x, i) => `<span class="line"><span style="--i:${i}">${x}</span></span>`).join('');

const CALLS = [
  ['scam', '$SCAM', '383X', '42.4K', '1d 3h'], ['cate', '$CATE', '1609X', '50.5K', '8d 1h'], ['jimothy', '$JIMOTHY', '573X', '79.9K', '18d 7h'],
  ['bop', '$BOP', '116X', '40.9K', '12d 9h'], ['sharkdog', '$SHARKDOG', '95X', '12.5K', '9d 6h'], ['burnie', '$BURNIE', '68.4X', '345.8K', '25d 17h'],
  ['musk', '$MUSK', '18.4X', '35.3K', '11h 36m'],
];
const view = ([k, name, x, mc, tm]) => `data-view="/assets/img/call-${k}.jpg" data-cap="${name} &middot; ${t(`called at ${mc} &middot; ${x} token move after ${tm}`, `compartida en ${mc} &middot; el token se movió ${x} después de ${tm}`)}"`;
const cardTile = (c, copy) => {
  const [k, name, x, mc, tm] = c;
  return `<figure class="card"${copy ? ' aria-hidden="true"' : ''}><button type="button" ${view(c)} aria-label="${t(`Open ${name} call card`, `Abrir la tarjeta de la idea de ${name}`)}"${copy ? ' tabindex="-1"' : ''}><img src="/assets/img/call-${k}-880.jpg" width="880" height="495" loading="lazy" decoding="async" alt="${copy ? '' : t(`Phanes call card: ${name} called at ${mc} market cap, ${x} after ${tm}`, `Tarjeta de Phanes: idea de ${name} compartida en ${mc} de capitalización, ${x} después de ${tm}`)}"></button><figcaption><b>${name}</b><span>${t('Called at', 'Compartida en')} ${mc} &middot; <em>${x}</em> ${t('after', 'después de')} ${tm}</span></figcaption></figure>`;
};

const tag = (text, kind = '') => `<b class="${kind}">${text}</b>`;

/* A video that plays muted on screen, with its own sound, play, seek and full screen controls */
const player = ({ id, file, captions, poster, label, shape }) => `<div class="player ${shape}" data-player>
  <video muted loop playsinline preload="none" data-src="${file}" data-poster="${poster}" data-video="${id}" aria-label="${label}">
    <track kind="captions" src="${captions}" srclang="en" label="English" default>
  </video>
  <p class="cue" aria-hidden="true"></p>
  <button type="button" class="sound" data-sound aria-pressed="false">${t('Tap for sound', 'Toca para activar el sonido')}</button>
  <div class="controls">
    <button type="button" data-toggle aria-label="${t('Play', 'Reproducir')}"><span class="ico"></span></button>
    <input type="range" data-seek min="0" max="1000" value="0" aria-label="${t('Seek', 'Buscar')}">
    <button type="button" data-fs aria-label="${t('Full screen', 'Pantalla completa')}"><span class="fs"></span></button>
  </div>
</div>`;
const member = (n) => `<figure class="member">${player({ id: `member_${n}`, file: `/assets/video/member-${n}.mp4`, captions: `/assets/video/member-${n}.vtt`, poster: `/assets/img/member-${n}.jpg`, label: t(`Member video ${n}`, `Video de un miembro ${n}`), shape: 'tall' })}<figcaption>${t('Member video', 'Video de un miembro')}</figcaption></figure>`;

const brandMark = 'Trader <b>U</b> <em>3.0</em>';
const SITE = 'https://traderuinsider.com/';

/* Spanish for the support form and the script strings that live in shared partials and app.js */
const ES_PARTS = [
  ['aria-label="Close support form"', 'aria-label="Cerrar formulario de soporte"'],
  ['>Contact Support</h2>', '>Contactar a soporte</h2>'],
  ['Send us a message and our team will reply by email.', 'Envíanos un mensaje y nuestro equipo te responderá por correo.'],
  ['Trader U support will never ask for your seed phrase, private key, or wallet recovery information.', 'El soporte de Trader U nunca te pedirá tu frase semilla, tu llave privada ni datos para recuperar tu billetera.'],
  ['>Full name</label>', '>Nombre completo</label>'],
  ['placeholder="Your full name"', 'placeholder="Tu nombre completo"'],
  ['>Email address</label>', '>Correo electrónico</label>'],
  ['Use the email you bought with so we can find your membership.', 'Usa el correo con el que compraste para que podamos encontrar tu membresía.'],
  ['>Instagram username</label>', '>Usuario de Instagram</label>'],
  ['>Message</label>', '>Mensaje</label>'],
  ['placeholder="How can we help you?"', 'placeholder="¿En qué podemos ayudarte?"'],
  ['<span id="help-submit-label">Send message</span>', '<span id="help-submit-label">Enviar mensaje</span>'],
  ['We couldn&rsquo;t send your message. Please try again.', 'No pudimos enviar tu mensaje. Inténtalo de nuevo.'],
  ['>Message sent.</h3>', '>Mensaje enviado.</h3>'],
  ["We've received your message and will reply to the email you provided.", 'Recibimos tu mensaje y te responderemos al correo que nos diste.'],
  ['>Done</button>', '>Listo</button>'],
  ["'Enter your full name.'", "'Escribe tu nombre completo.'"],
  ["'Enter a valid email address, like you@example.com.'", "'Escribe un correo válido, como tu@ejemplo.com.'"],
  ["'Enter your Instagram username: letters, numbers, periods and underscores.'", "'Escribe tu usuario de Instagram: letras, números, puntos y guiones bajos.'"],
  ["'Write a short message.'", "'Escribe un mensaje corto.'"],
  ["'Sending...'", "'Enviando...'"],
  ["label.textContent = 'Send message'", "label.textContent = 'Enviar mensaje'"],
  ["'About: '", "'Sobre: '"],
  ["v.paused ? 'Play' : 'Pause'", "v.paused ? 'Reproducir' : 'Pausar'"],
  ["v.muted ? 'Tap for sound' : 'Mute'", "v.muted ? 'Toca para activar el sonido' : 'Silenciar'"],
  ["paused ? 'Play' : 'Pause'", "paused ? 'Reanudar' : 'Pausar'"],
];
const partial = (file) => {
  let s = read(file);
  if (ES) for (const [a, b] of ES_PARTS) s = s.split(a).join(b);
  return s;
};
/* the toggle: plain links, so each language is its own address and works without scripts */
const langSwitch = (cls) => `<div class="lang ${cls}" role="group" aria-label="${t('Language', 'Idioma')}"><a href="/?lang=en" hreflang="en" lang="en"${ES ? '' : ' aria-current="true"'} data-track="lang_en" data-setlang="en">EN</a><span aria-hidden="true">/</span><a href="/?lang=es" hreflang="es" lang="es"${ES ? ' aria-current="true"' : ''} data-track="lang_es" data-setlang="es">ES</a></div>`;

function pageFor(loc) {
  ES = loc === 'es';
  const GET = [
    ['course', t('The course', 'El curso'), t('Learn how to research coins, track wallets, read charts and manage your trades.', 'Aprende a investigar monedas, seguir billeteras, leer gráficas y manejar tus trades.'),
      tag(t('Full Access: all at once', 'Acceso completo: todo de una vez'), 'full') + duo(tag(t('Starter Access: one lesson every two weeks', 'Starter Access: una lección cada dos semanas'))),
      `<img src="/assets/img/chart.jpg" width="1280" height="720" loading="lazy" decoding="async" alt="${t('A memecoin price chart on a trading screen', 'Gráfica de precio de una memecoin en una pantalla de trading')}">`, t('Course', 'Curso')],
    ['calls', t('The calls', 'Ideas de trading'), t('See what our callers are watching and why they&rsquo;re interested.', 'Mira qué ideas compartimos en Discord y por qué nos interesaron.'),
      tag(planName(), 'full') + duo(tag('Starter Access')),
      `<img src="/assets/img/call-cate-880.jpg" width="880" height="495" loading="lazy" decoding="async" alt="${t('A past Trader U call card for $CATE', 'Tarjeta de una idea anterior de Trader U para $CATE')}">`, t('Calls', 'Ideas')],
    ['community', t('The community', 'La comunidad'), t('Ask questions, share ideas and learn alongside other traders in our private Discord.', 'Haz preguntas, comparte ideas y aprende con otros traders en nuestro Discord privado.'),
      tag(planName(), 'full'), '<ul class="chan"><li>lessons</li><li>student-chat</li><li>student-help</li><li>market-discussion</li></ul>', t('Community', 'Comunidad')],
    ['workshops', t('The workshops', 'Los talleres'), t('Join live sessions covering research, entries, exits and risk management. About 30 minutes, two to three a month.', 'Únete a sesiones en vivo sobre investigación, entradas, salidas y manejo de riesgo. Unos 30 minutos, de dos a tres al mes.'),
      tag(t('Sold separately', 'Se vende por separado'), 'sep'),
      `<ul class="topics">${[t('Better entries', 'Mejores entradas'), t('Risk and position sizing', 'Riesgo y tamaño de posición'), t('Taking profit', 'Tomar ganancias'), t('Finding coins early', 'Encontrar monedas temprano'), t('Reading memecoin charts', 'Leer gráficas de memecoins'), t('Your daily routine', 'Tu rutina diaria')].map((x) => `<li>${x}</li>`).join('')}</ul>`, t('Workshops', 'Talleres')],
    ['mindset', t('The mindset', 'Mentalidad'), t('Learn how to control your emotions, avoid chasing pumps and stick to a plan.', 'Aprende a controlar tus emociones, no perseguir los pumps y seguir un plan.'),
      '', `<ul class="habits">${[t('Pick your exit before you buy.', 'Elige tu salida antes de comprar.'), t('Don&rsquo;t chase a pump.', 'No persigas un pump.'), t('Write down every trade.', 'Anota cada trade.')].map((x) => `<li>${x}</li>`).join('')}</ul>`, t('Mindset', 'Mentalidad')],
  ];

  const GET_SHOWN = ES ? GET.filter(([id]) => id !== 'workshops') : GET;
  const refund = t(read('partials/refund.html'), `Los pagos únicos son finales y no se reembolsan una vez que se da el acceso, salvo donde la ley diga otra cosa.${duo(' Cancelar Starter Access detiene los pagos futuros, pero no reembolsa los pagos ya hechos.')} Lee la <a href="/refund.html">política de reembolsos completa</a> (en inglés). Los resultados del trading nunca están garantizados.`);
  const FAQ = [
    [t('What is Trader U 3.0?', '¿Qué es Trader U 3.0?'), t('Trader U is a private trading community where you can learn how to research memecoins, read charts, manage risk and understand when to enter and exit trades.', 'Trader U es una comunidad privada de trading. Aprendes a investigar memecoins, leer gráficas, manejar el riesgo y saber cuándo entrar y salir de un trade.')],
    ...duoRow([[t('What&rsquo;s the difference between Starter and Full Access?', '¿Cuál es la diferencia entre Starter y el acceso completo?'), t(`Starter Access includes calls, student questions and a new lesson every two weeks as your membership renews.</p><p>Full Access unlocks the complete course immediately, along with our entire private community and additional resources.`, `Starter Access incluye las ideas de trading, preguntas de estudiantes y una lección nueva cada dos semanas cuando se renueva tu membresía.</p><p>El acceso completo abre el curso completo de inmediato, con toda nuestra comunidad privada y más recursos.`)]]),
    [t('Does Full Access include the calls channels?', '¿Incluye los canales de ideas de trading?'), t('Yes. When you purchase Full Access, you also get access to our calls channels at no additional cost.', 'Sí. Con el acceso completo también entras a los canales donde compartimos ideas de compra y venta. Sin costo extra.')],
    [t('How am I billed?', '¿Cómo se cobra?'), t(`Full Access is a one-time payment of $299.99 USD, plus taxes and fees.${duo('</p><p>Starter Access is a recurring subscription of $99.99 every 14 days until canceled.')}`, `El acceso completo es un solo pago de $299.99 USD, más impuestos y cargos.${duo('</p><p>Starter Access es una suscripción recurrente de $99.99 cada 14 días hasta que la canceles.')}`)],
    ...duoRow([[t('How do lessons work with Starter Access?', '¿Cómo funcionan las lecciones con Starter Access?'), t(`Your first lesson unlocks when you join. Every two weeks, your next lesson unlocks when your membership renews.`, `Tu primera lección se abre cuando te unes. Cada dos semanas, se abre la siguiente cuando se renueva tu membresía.`)]]),
    ...duoRow([[t('Do my Starter payments go toward Full Access?', '¿Mis pagos de Starter cuentan para el acceso completo?'), t('No. Starter Access is a separate recurring membership. Payments do not count toward Full Access.', 'No. Starter Access es una membresía aparte. Sus pagos no cuentan para el acceso completo.')]]),
    ...duoRow([[t('Can I cancel my Starter membership?', '¿Puedo cancelar mi membresía Starter?'), t(`Yes. Simply message our support team and we&rsquo;ll cancel your membership for you.</p><p>${support('Cancel Starter Access')}`, `Sí. Escribe a nuestro equipo de soporte y cancelamos tu membresía por ti.</p><p>${support('Cancel Starter Access')}`)]]),
    [t('I&rsquo;ve never traded before. Can I still join?', 'Nunca he hecho trading. ¿Puedo unirme?'), t('Absolutely. Trader U is beginner-friendly. We walk you through the fundamentals so you can start learning even if you&rsquo;ve never traded before.', 'Claro. Trader U es para principiantes. Te explicamos lo básico, paso a paso, aunque nunca hayas hecho trading.')],
    [t('Are workshops or mentorships included?', '¿Incluye mentorías?'), t(`Workshops and private mentorships are sold separately.${bonus('</p><p>However, for a limited time, new Full Access members receive one free class when they join.')}`, `Las mentorías privadas se venden por separado.${bonus('</p><p>Por tiempo limitado, los miembros nuevos reciben una clase gratis al unirse.')}`)],
    [t('What is the refund policy?', '¿Cuál es la política de reembolsos?'), SHOW_STARTER ? refund : refund.replace(/ Canceling Starter Access[^.]*\./, '')],
  ];

  const DESC = t(`Learn how to find memecoins, research them and manage your risk with the Trader U community. Full Access is $299.99 one time.${duo(' Starter Access is $99.99 every 14 days.')}`, `Aprende a comprar y vender memecoins, paso a paso, con la comunidad de Trader U. El acceso completo cuesta $299.99 en un solo pago.${duo(' Starter Access cuesta $99.99 cada 14 días.')}`);
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: 'Trader U Full Access', description: DESC, brand: { '@type': 'Brand', name: 'Trader U' }, image: 'https://traderuinsider.com/assets/img/og.jpg', offers: { '@type': 'Offer', price: '299.99', priceCurrency: 'USD', url: SITE, availability: 'https://schema.org/InStock' } };
  const NAV = [['#what', t('What you get', 'Qué incluye')], ['#pricing', t('Pricing', 'Precios')], ['#trenches', t('Calls', 'Ideas de trading')], ['#members', t('Members', 'Comunidad')], ['#faq', t('FAQ', 'Preguntas')]];
  const rail = CALLS.map((c) => cardTile(c)).join('') + CALLS.map((c) => cardTile(c, true)).join('');
  const url = ES ? `${SITE}?lang=es` : SITE;
  const planFeatures = (first) => [...first, t('Full private Discord community', 'Comunidad privada en Discord'), t('All membership calls channels', 'Acceso a todos los canales donde compartimos ideas de compra y venta'), t('Student questions and support', 'Preguntas y ayuda para estudiantes'), t('Educational resources', 'Recursos educativos'), t('Lifetime access to core lessons', 'Acceso de por vida a las lecciones principales'), ...(FREE ? [t('One free class for a limited time', 'Una clase gratis por tiempo limitado')] : [])];
  const fineprint = t('Taxes and fees are added at checkout. Trading memecoins is high risk and you can lose what you put in. Workshops and private mentorship are separate purchases.', 'Los impuestos y cargos se suman al pagar. Operar con memecoins es de alto riesgo y puedes perder lo que pongas. La mentoría privada se compra por separado.');

  return `<!DOCTYPE html>
<html lang="${loc}">
<head>
<meta charset="utf-8">
${ES ? '' : `<script>/* someone who chose Spanish before lands on Spanish; their ad IDs and UTMs come along */(function(){try{var q=new URLSearchParams(location.search),l=q.get('lang');if(l==='en'){localStorage.setItem('u-lang','en')}else if(!l&&localStorage.getItem('u-lang')==='es'){q.set('lang','es');location.replace(location.pathname+'?'+q.toString()+location.hash)}}catch(e){}})();</script>\n`}${pixelHead()}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${t('Trader U 3.0 | Memecoin Course and Community', 'Trader U 3.0 | Curso y comunidad de memecoins')}</title>
<meta name="description" content="${DESC}">
<meta name="theme-color" content="#070708">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${SITE}">
<link rel="alternate" hreflang="es" href="${SITE}?lang=es">
<link rel="alternate" hreflang="x-default" href="${SITE}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Trader U">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="${ES ? 'es_MX' : 'en_US'}">
<meta property="og:title" content="${t('Trader U 3.0 | Learn how to trade.', 'Trader U 3.0 | Aprende a hacer trading.')}">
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
<a href="#main" class="skip-link">${t('Skip to main content', 'Saltar al contenido')}</a>

<nav id="nav" aria-label="${t('Main', 'Principal')}">
  <div class="nav-in">
    <a href="#hero" class="brand">${brandMark}</a>
    <div class="nav-links">${NAV.map(([h, x]) => `<a href="${h}">${x}</a>`).join('')}</div>
    <div class="nav-right">
      ${langSwitch('lang-nav')}
      <a href="/checkout" data-checkout class="btn btn-go btn-sm" data-cta="nav" data-plan="full" data-value="299.99"><span>${t('Join', 'Unirme')} <i aria-hidden="true">&mdash;</i> <b>$299.99</b></span></a>
      <button id="burger" class="burger" type="button" aria-label="${t('Open menu', 'Abrir menú')}" aria-expanded="false" aria-controls="menu"><span></span><span></span></button>
    </div>
  </div>
</nav>
<dialog id="menu" aria-label="${t('Menu', 'Menú')}">
  <div class="menu-head"><span class="brand">${brandMark}</span><button type="button" data-close aria-label="${t('Close menu', 'Cerrar menú')}">&#10005;</button></div>
  <div class="menu-links">${NAV.map(([h, x]) => `<a href="${h}">${x}</a>`).join('')}</div>
  ${join('menu')}
  <a class="menu-support js-open-help" href="#support">${t('Contact Support', 'Contactar a soporte')}</a>
  ${duo(`<a class="btn btn-line menu-starter" href="#access-calls" data-close data-track="calls_link"><span>Starter Access <i aria-hidden="true">&mdash;</i> <b>$99.99</b></span></a>`)}
</dialog>

<main id="main">
<section class="hero${SHOW_STARTER ? '' : ' solo'}" id="hero">
  <div class="wrap hero-in">
    <div class="hero-copy">
      <h1><span class="line"><span style="--i:0">${t('Learn how to <em>trade.</em>', 'Aprende a hacer <em>trading.</em>')}</span></span></h1>
      <p class="hero-sub">${t('Learn to trade memecoins with the Trader U community.', 'Te enseñamos cómo comprar y vender memecoins, paso a paso.')}</p>
      <div class="hero-act">${join('hero', undefined, false)}<a href="#what" class="hero-more" data-track="see_included">${t('See what&rsquo;s included', 'Ver qué incluye')} &darr;</a></div>
    </div>
    <div class="hero-art" id="art" aria-hidden="true">
      <div class="stage"><canvas id="gl"${SHOW_STARTER ? '' : ' data-solo'}></canvas></div>
      ${duo(`<img class="art-calls" src="/assets/fx/pass-calls.webp" width="720" height="960" alt="">`)}
      <img class="art-full" src="/assets/fx/pass-hero.webp" width="720" height="960" alt="" fetchpriority="high">
    </div>
  </div>
</section>

<section id="what" class="sec what">
  <div class="wrap">
    <h2 class="giant">${lines(t('What you get', 'Qué incluye'))}</h2>
    <div class="get">
      <div class="tabs" role="tablist" aria-label="${t('What you get', 'Qué incluye')}">${GET_SHOWN.map(([id, , , , , tab], i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${!i}"${i ? ' tabindex="-1"' : ''}>${tab}</button>`).join('')}</div>
      <div class="panels">${GET_SHOWN.map(([id, title, d, tags, visual], i) => `<div role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" class="panel panel-${id}${i ? '' : ' on'}">
        <div class="visual">${visual}</div>
        <div class="panel-text"><h3>${title}</h3><p>${d}</p>${tags ? `<p class="who">${tags}</p>` : ''}${id === 'workshops' ? bonus(`<p class="panel-bonus">${t('Limited time: Full Access includes one free class.', 'Por tiempo limitado: Full Access incluye una clase gratis.')}</p>`) : ''}${id === 'workshops' ? `<a class="more" href="/workshops/">${t('See workshops', 'Ver talleres')} &rarr;</a>` : ''}</div>
      </div>`).join('')}</div>
    </div>
  </div>
</section>

${SHOW_STARTER ? `<section id="pricing" class="sec pricing">
  <div class="wrap">
    <h2 class="giant">${lines(t('Choose your <em>membership</em>', 'Elige tu <em>membresía</em>'))}</h2>
    <div class="plans">
      <article class="plan full" aria-labelledby="p-full">
        <div class="pass" data-tilt><img src="/assets/fx/pass-full.webp" width="720" height="960" loading="lazy" decoding="async" alt="${t('Black Full Access card with orange detailing', 'Tarjeta negra de Full Access con detalles naranja')}"></div>
        <div class="plan-body">
          <p class="plan-top"><span class="plan-name" id="p-full">Full Access</span><span class="best">${t('Best value', 'Mejor valor')}</span></p>
          <p class="price">$299.99</p>
          <p class="term">${t('USD one-time payment, plus taxes and fees', 'USD en un solo pago, más impuestos y cargos')}</p>
          <p class="pitch">${t('Unlock everything immediately.', 'Desbloquea todo de inmediato.')}</p>
          ${bonus(`<p class="bonus-box"><b>${t('Limited-time bonus', 'Bono por tiempo limitado')}</b> ${t('Get a free class when you join with Full Access.', 'Recibe una clase gratis cuando te unes.')}</p>`)}
          <ul class="yes">${planFeatures([t('Everything included in Starter Access', 'Todo lo incluido en Starter Access'), t('Immediate access to the complete course', 'Acceso inmediato al curso completo')]).map((x) => `<li><span>${x}</span></li>`).join('')}</ul>
          <div class="plan-cta">${join('pricing')}
          ${ask('pricing')}
          <p class="plan-fine">${t('One payment. No recurring membership fees.', 'Un solo pago. Sin pagos mensuales.')}</p></div>
        </div>
      </article>
      <article class="plan calls-plan" id="access-calls" aria-labelledby="p-calls">
        <div class="pass" data-tilt><img src="/assets/fx/pass-calls.webp" width="720" height="960" loading="lazy" decoding="async" alt="${t('Silver Starter Access card', 'Tarjeta plateada de Starter Access')}"></div>
        <div class="plan-body">
          <p class="plan-top"><span class="plan-name" id="p-calls">Starter Access</span></p>
          <p class="price">$99.99</p>
          <p class="term">${t('Every 14 days', 'Cada 14 días')}</p>
          <p class="pitch">${t('Learn progressively.', 'Aprende poco a poco.')}</p>
          <ul class="yes">${[t('Access to our calls channels', 'Acceso a nuestros canales de calls'), t('Progressive access to course lessons', 'Acceso progresivo a las lecciones del curso'), t('A new lesson every two weeks', 'Una lección nueva cada dos semanas'), t('Access to student questions and support', 'Acceso a preguntas y soporte para estudiantes')].map((x) => `<li><span>${x}</span></li>`).join('')}</ul>
          <ul class="no" aria-label="${t('Not included', 'No incluido')}"><li>${t('No full Discord community, general chat, Yap or giveaways', 'Sin la comunidad completa de Discord, chat general, Yap ni sorteos')}</li></ul>
          <div class="plan-cta">${starter('pricing_calls')}
          <p class="plan-fine">${t(`Unlock a new lesson every two weeks as your membership renews. $99.99 recurs every 14 days until canceled. To cancel, ${support('Cancel Starter Access', 'message our team')}.`, `Desbloquea una lección nueva cada dos semanas cuando se renueva tu membresía. Los $99.99 se cobran cada 14 días hasta que canceles. Para cancelar, ${support('Cancel Starter Access', 'escribe a nuestro equipo')}.`)}</p></div>
        </div>
      </article>
    </div>
    <table class="compare">
      <caption><span class="wide-only">${t('Side by side', 'Lado a lado')}</span><span class="phone-only">${t('What&rsquo;s different', 'Qué cambia')}</span></caption>
      <thead><tr><th scope="col"><span class="sr">${t('What you get', 'Qué incluye')}</span></th><th scope="col">Starter</th><th scope="col">Full Access</th></tr></thead>
      <tbody>
        <tr class="same"><th scope="row">${t('Calls channels', 'Canales de calls')}</th><td>${t('Yes', 'Sí')}</td><td>${t('Yes', 'Sí')}</td></tr>
        <tr class="same"><th scope="row">${t('Student questions and support', 'Preguntas y soporte para estudiantes')}</th><td>${t('Yes', 'Sí')}</td><td>${t('Yes', 'Sí')}</td></tr>
        <tr><th scope="row">${t('Course lessons', 'Lecciones del curso')}</th><td>${t('One every 2 weeks', 'Una cada 2 semanas')}</td><td>${t('All at once', 'Todas de una vez')}</td></tr>
        <tr><th scope="row">${t('Full community, general chat, Yap, giveaways', 'Comunidad completa, chat general, Yap, sorteos')}</th><td class="none">No</td><td>${t('Yes', 'Sí')}</td></tr>
        ${bonus(`<tr><th scope="row">${t('Free class (limited time)', 'Clase gratis (tiempo limitado)')}</th><td class="none">No</td><td>${t('Yes', 'Sí')}</td></tr>`)}
        <tr><th scope="row">${t('You pay', 'Pagas')}</th><td>${t('$99.99 every 14 days', '$99.99 cada 14 días')}</td><td>${t('$299.99 once', '$299.99 una vez')}</td></tr>
      </tbody>
    </table>
    <p class="fineprint">${fineprint}</p>
  </div>
</section>

` : `<section id="pricing" class="sec pricing solo">
  <div class="wrap">
    <h2 class="giant">${lines(t('Get <em>Full Access</em>', 'Acceso <em>completo</em>'))}</h2>
    <article class="plan full offer" aria-labelledby="p-full">
      <div class="offer-buy">
        <p class="plan-top"><span class="plan-name" id="p-full">${planName()}</span></p>
        <p class="price">$299.99</p>
        <p class="term">${t('USD one-time payment, plus taxes and fees', 'USD en un solo pago, más impuestos y cargos')}</p>
        ${bonus(`<p class="bonus-box"><b>${t('Limited-time bonus', 'Bono por tiempo limitado')}</b> ${t('Get a free class when you join with Full Access.', 'Recibe una clase gratis cuando te unes.')}</p>`)}
        <div class="plan-cta">${join('pricing')}
        ${ask('pricing')}
        <p class="plan-fine">${t('One payment. No recurring membership fees.', 'Un solo pago. Sin pagos mensuales.')}</p></div>
      </div>
      <ul class="yes">${planFeatures([t('Immediate access to the complete course', 'Acceso inmediato al curso completo')]).map((x) => `<li><span>${x}</span></li>`).join('')}</ul>
    </article>
    <p class="fineprint">${fineprint}</p>
  </div>
</section>

`}
<section id="trenches" class="sec trenches">
  <div class="wrap">
    <div class="head-row">
      <h2 class="giant">${lines(t('Inside the <em>trenches</em>', 'Ideas de <em>trading</em>'))}</h2>
      <div class="rail-controls">
        <button type="button" data-step="-1" aria-label="${t('Previous card', 'Tarjeta anterior')}">&larr;</button>
        <button type="button" id="rail-pause" aria-pressed="false">${t('Pause', 'Pausar')}</button>
        <button type="button" data-step="1" aria-label="${t('Next card', 'Tarjeta siguiente')}">&rarr;</button>
      </div>
    </div>
    <p class="lead">${t('Past calls from the server. Tap a card to look closer.', 'Estas son ideas que compartimos antes en Discord. Toca una tarjeta para ver los detalles.')}</p>
  </div>
  <div class="rail" id="rail" tabindex="0" role="group" aria-label="${t('Past call cards', 'Tarjetas de ideas anteriores')}">${rail}</div>
  <div class="wrap">
    <p class="risk">${t('Each number is how far the token moved after the call, tracked by Phanes. It is not member profit and says nothing about the next one. Most memecoins lose value.', 'Cada número es cuánto se movió el token después de que compartimos la idea, según Phanes. No es ganancia de los miembros y no dice nada de la próxima. La mayoría de las memecoins pierden valor.')}</p>
    <div class="how">
      <div>
        <h3 class="sub">${t('How a call works', 'Cómo compartimos una idea de trading')}</h3>
        <ol class="flow">${[t('We find it.', 'Encontramos una moneda.'), t('We research it.', 'La investigamos.'), t('We share it with the community.', 'La compartimos en la comunidad y explicamos qué vimos.'), t('We follow what happens next.', 'Seguimos lo que pasa después.')].map((x) => `<li>${x}</li>`).join('')}</ol>
      </div>
      <figure class="example">
        <button type="button" ${view(CALLS[0])} aria-label="${t('Open the $SCAM call card', 'Abrir la tarjeta de la idea de $SCAM')}"><img src="/assets/img/call-scam-880.jpg" width="880" height="495" loading="lazy" decoding="async" alt="${t('Phanes call card for $SCAM', 'Tarjeta de Phanes para $SCAM')}"></button>
        <figcaption>
          <p class="example-h">${t('One past call: $SCAM', 'Una idea anterior: $SCAM')}</p>
          <dl><div><dt>${t('Posted by', 'Compartida por')}</dt><dd>AVOID.CHRIS</dd></div><div><dt>${t('Market cap at call', 'Capitalización al compartirla')}</dt><dd>42.4K</dd></div><div><dt>${t('Card reads', 'La tarjeta marca')}</dt><dd>383X ${t('after', 'después de')} 1d 3h</dd></div></dl>
          <p class="note">${t('A past example picked because it moved. Most don&rsquo;t do this.', 'Un ejemplo anterior que elegimos porque se movió. La mayoría no hace esto.')}</p>
        </figcaption>
      </figure>
    </div>
  </div>
</section>

<section id="members" class="sec members">
  <div class="wrap">
    <h2 class="giant">${lines(t('The <em>community</em>', 'La <em>comunidad</em>'))}</h2>
    <div class="community">
      <figure class="photo"><img src="/assets/img/founder.jpg" width="900" height="1200" loading="lazy" decoding="async" alt="${t('Chepeex, founder of Trader U, at a gas station at night', 'Chepeex, fundador de Trader U, en una gasolinera de noche')}"><figcaption>${t('Chepeex, founder', 'Chepeex, fundador')}</figcaption></figure>
      <div class="film">
        ${player({ id: 'intro', file: '/assets/video/intro.mp4', captions: '/assets/video/intro.vtt', poster: '/assets/img/intro-poster.jpg', label: t('Trader U introduction, 16 seconds', 'Presentación de Trader U, 16 segundos'), shape: 'wide' })}
        <p class="lead">${t('Lessons, student chat, student help and people talking about the market. Nobody trades for you.', 'Lecciones, chat de estudiantes, ayuda y gente hablando del mercado. Nadie opera por ti.')}</p>
      </div>
    </div>
    <h2 class="giant hear">${lines(t('Hear from <em>our members.</em>', 'Lo que dicen <em>nuestros miembros.</em>'))}</h2>
    <div class="videos">${member(1)}${member(2)}</div>
    <p class="risk">${t('Individual experiences, not typical results. Trading memecoins is high risk and you can lose what you put in.', 'Son experiencias personales, no resultados típicos. Operar con memecoins es de alto riesgo y puedes perder lo que pongas.')}</p>
  </div>
</section>

<section id="faq" class="sec faq">
  <div class="wrap faq-grid">
    <header><h2 class="giant">${lines(t('FAQ', 'Preguntas'))}</h2><p class="lead">${t('Still stuck? Send us a message and we&rsquo;ll email you back.', '¿Sigues con dudas? Envíanos un mensaje y te respondemos por correo.')}</p></header>
    <div class="qa">${FAQ.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
  </div>
</section>

<section id="join" class="sec final">
  <div class="wrap">
    <div class="coin" data-coin aria-hidden="true"><img src="/assets/fx/coin.webp" width="640" height="640" loading="lazy" decoding="async" alt=""><canvas width="260" height="260" data-sheet="/assets/fx/coin-sheet.webp"></canvas></div>
    <h2 class="giant">${lines(t('Join Trader U <em>3.0</em>', 'Únete a <em>Trader U</em>'))}</h2>
    ${ES ? '<p class="final-sub">Aprende a comprar y vender memecoins y únete a nuestra comunidad.</p>' : ''}
    ${bonus(`<p class="bonus-line"><b>${t('Join today.', 'Únete hoy.')}</b> ${t('Get your first class free with Full Access.', 'Recibe tu primera clase gratis.')}</p>`)}
    ${join('final', undefined, false)}
    <p class="buy-price">${priceLine()}</p>
    ${ask('final')}
    ${bonus(`<p class="final-fine">${t('Free class is a limited-time bonus.', 'La clase gratis es un bono por tiempo limitado.')}</p>`)}
  </div>
</section>
</main>

<footer>
  <div class="wrap">
    <div class="foot"><span class="brand">${brandMark}</span>
      <nav aria-label="${t('Legal', 'Legal')}"><a href="/terms.html">${t('Terms of Service', 'Términos (en inglés)')}</a><a href="/privacy.html">${t('Privacy Policy', 'Privacidad (en inglés)')}</a><a href="/refund.html">${t('Refund Policy', 'Reembolsos (en inglés)')}</a><a href="/eula.html">${t('EULA', 'EULA (en inglés)')}</a><a href="#support" class="js-open-help foot-support">${t('Contact Support', 'Contactar a soporte')}</a></nav></div>
    <p class="legal">${t(read('partials/legal.html'), '© 2026 Trader U. Operar con memecoins implica un riesgo considerable. La mayoría de las memecoins pierden valor y puedes perder todo el dinero que uses en una operación. Los resultados pasados no indican resultados futuros. Trader U ofrece contenido educativo y no da asesoría financiera, de inversión, legal ni fiscal. Nunca arriesgues más de lo que puedas perder.')}</p>
  </div>
</footer>

${ES ? '' : `<div class="langask" id="langask" role="group" aria-label="Idioma / Language" hidden><a href="/?lang=es" hreflang="es" lang="es" data-setlang="es" data-track="lang_prompt_es">Español (México)</a><button type="button" lang="en" data-lang-en data-track="lang_prompt_en">English</button><button type="button" class="langask-x" data-lang-x aria-label="Close / Cerrar">&#10005;</button></div>`}
<div class="sticky" id="sticky"><a href="/checkout" data-checkout class="btn btn-go" data-cta="sticky" data-plan="full" data-value="299.99"><span>${t('Get Full Access', 'Únete a Trader U')}</span><span><b>$299.99</b> <i aria-hidden="true">&rarr;</i></span></a></div>

<button id="live-help-btn" type="button" aria-haspopup="dialog" aria-controls="help-modal" aria-label="${t('Contact Support', 'Contactar a soporte')}" class="live-help">
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>${t('Contact Support', 'Contactar a soporte')}</span>
</button>

<dialog id="viewer" aria-label="${t('Full screen viewer', 'Visor a pantalla completa')}">
  <button type="button" data-close aria-label="${t('Close', 'Cerrar')}">&#10005;</button>
  <div class="viewer-body"></div>
  <p class="viewer-cap"></p>
</dialog>

${duo(`<dialog id="promo" aria-labelledby="promo-h"${STARTER_OPEN ? '' : ' data-off'}>
  <button type="button" class="promo-x" data-close aria-label="${t('Close', 'Cerrar')}">&#10005;</button>
  <div class="promo-art"><img data-src="/assets/fx/pass-calls.webp" alt="${t('Silver Starter Access card', 'Tarjeta plateada de Starter Access')}" width="720" height="960"></div>
  <div class="promo-body">
    <h2 id="promo-h">${t('Start with <em>Trader U.</em>', 'Empieza con <em>Trader U.</em>')}</h2>
    <p class="promo-price"><b>$99.99</b><span>${t('Every 14 days', 'Cada 14 días')}</span></p>
    <p class="promo-copy">${t('Get access to our calls, ask questions and unlock new lessons as you go.', 'Accede a nuestras calls, haz preguntas y desbloquea lecciones nuevas a medida que avanzas.')}</p>
    ${starter('popup', 'btn btn-go')}
    <a href="#pricing" class="btn btn-line" data-close data-track="popup_view_full"><span>${t('Get Full Access', 'Obtener Full Access')} <i aria-hidden="true">&mdash;</i> <b>$299.99</b></span></a>
    <p class="promo-fine">${t('$99.99 recurs every 14 days until canceled. To cancel, message our team.', 'Los $99.99 se cobran cada 14 días hasta que canceles. Para cancelar, escribe a nuestro equipo.')}</p>
  </div>
</dialog>`)}

${partial('partials/support-modal.html')}${partial('partials/support.js.html')}
<script>
/* language: each language is its own address. The choice is remembered, ad IDs and UTMs ride along, and a first visit to / is asked once */
(function () {
  var K = /^(utm_[a-z_]+|fbclid|ttclid|gclid|wbraid|gbraid|msclkid|twclid)$/i, keep = [], store = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  new URLSearchParams(location.search).forEach(function (v, k) { if (K.test(k) && v && v.length <= 512) keep.push([k, v]); });
  document.querySelectorAll('a[data-setlang]').forEach(function (a) {
    var u = new URL(a.getAttribute('href'), location.href);
    keep.forEach(function (p) { u.searchParams.set(p[0], p[1]); });
    a.setAttribute('href', u.pathname + u.search);
    a.addEventListener('click', function () { store('u-lang', a.getAttribute('data-setlang')); });
  });
  if (document.documentElement.lang === 'es') store('u-lang', 'es');
  var box = document.getElementById('langask');
  if (!box) return;
  try {
    var q = new URLSearchParams(location.search);
    if (q.has('nopromo') || q.get('lang') || localStorage.getItem('u-lang') || localStorage.getItem('u-lang-asked')) return;
    localStorage.setItem('u-lang-asked', '1');
  } catch (e) { return; }
  var hide = function () { box.hidden = true; window.removeEventListener('scroll', onScroll); };
  var onScroll = function () { if (window.scrollY > 80) hide(); };
  box.hidden = false;
  box.querySelector('[data-lang-en]').addEventListener('click', function () { store('u-lang', 'en'); hide(); });
  box.querySelector('[data-lang-x]').addEventListener('click', hide);
  window.addEventListener('scroll', onScroll, { passive: true });
})();
</script>
<script>
${ES ? ES_PARTS.reduce((s, [a, b]) => s.split(a).join(b), read('app.js')) : read('app.js')}</script>
</body>
</html>
`;
}
writeFileSync(root + 'index.html', pageFor('en'));
mkdirSync(root + 'es', { recursive: true });
writeFileSync(root + 'es/index.html', pageFor('es'));
ES = false;

mkdirSync(root + 'join', { recursive: true });
writeFileSync(root + 'join/index.html', joinPage({ css: read('styles.css'), bonus }));

/* where Calendly sends someone after they finish booking */
mkdirSync(root + 'call-booked', { recursive: true });
writeFileSync(root + 'call-booked/index.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
${pixelHead()}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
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
<a href="/checkout" data-checkout>Get Full Access</a>
</main>
<script>
/* A booking counts only when Calendly sends the booker here with their details ("Pass event details to your
   redirected page"). Opening this page directly, or refreshing it, can never report one: the booking's own ID
   is the event ID and is remembered in this browser. */
(function () {
  var q = new URLSearchParams(location.search), id = q.get('invitee_uuid') || '', email = (q.get('invitee_email') || '').trim();
  if (!/^[0-9a-f-]{8,64}$/i.test(id) || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !window.whop) return;
  var seen = 'tu_scheduled_' + id;
  try { if (localStorage.getItem(seen)) return; } catch (e) {}
  whop.track('schedule', { event_id: 'cal_' + id, email: email, name: (q.get('invitee_full_name') || '').trim() || undefined });
  try { localStorage.setItem(seen, '1'); } catch (e) {}
})();
</script>
</body></html>
`);

/* plain standalone pages buyers land on after paying */
const notePage = (title, body) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
${pixelHead()}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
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
/* the older hand-written pages get the same pixel; it is replaced in place on every build, never doubled */
const OLD_PAGES = ['1-on-1', 'free-access', 'test-your-skills', 'tys', 'workshops', 'workshops/after-purchase', 'careers', 'careers/video-editor'].map((p) => p + '/index.html').concat(['privacy.html', 'terms.html', 'refund.html', 'eula.html']);
for (const page of OLD_PAGES) {
  let html = readFileSync(root + page, 'utf8');
  html = html.replace(/<!-- whop-pixel -->[\s\S]*?<!-- \/whop-pixel -->\n?/, '');
  /* after the charset tag, which must stay within the first 1024 bytes */
  const m = /<meta[^>]*charset[^>]*>/i.exec(html) || /<head>/.exec(html);
  if (!m) throw new Error('no <head> in ' + page);
  const at = m.index + m[0].length;
  writeFileSync(root + page, html.slice(0, at) + '\n' + pixelHead() + html.slice(at));
}
console.log('built index.html and es/index.html');
