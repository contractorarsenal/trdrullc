// The official Whop Pixel (https://docs.whop.com/developer/ads/pixel), installed on every page we host.
// One source for the build (site-src/build.mjs, join.mjs) and the Worker (src/index.js), so a new page
// or a rebuild always carries the same snippet. The loader returns at once if `whop` already exists,
// so a page can never load it twice.

export const WHOP_ACCOUNT = "biz_3eVJUF2cOGYU3z";
export const PIXEL_MARK = "<!-- whop-pixel -->";

// Whop's loader, copied from the install guide.
const LOADER = "!function(w,d,s,u,n,a,b){if(w[n])return;a=w[n]={q:[],t:+new Date,s:[],o:u,track:function(){a.q.push([+new Date].concat([].slice.call(arguments)))},setScope:function(){a.s=[].slice.call(arguments).filter(function(x){return typeof x===\"string\"});a.q.push([+new Date,\"setScope\"].concat(a.s))},scope:function(){var c=[].slice.call(arguments);return{track:function(){a.q.push([+new Date].concat([].slice.call(arguments)).concat([{__scope:c}]))}}}};b=d.createElement(s);b.async=1;b.src=u+\"/s.js\";d.getElementsByTagName(s)[0].parentNode.insertBefore(b,d.getElementsByTagName(s)[0])}(window,document,\"script\",\"https://t.whop.tw\",\"whop\");";

// Checkout buttons. Where the page already links straight to whop.com (the /dcj route and affiliate visitors),
// ad IDs and UTMs from this page's address are copied onto those links, and the affiliate code (a=) is never touched.
//
// Where a button is <a data-checkout href="/checkout"> (the rotating main site), a click asks POST /checkout/next
// which link is next (counted once, per click) and then follows it as a normal anchor click, so the pixel adds the
// visitor to the whop.com link (a redirect or location change would skip that). Modified clicks, a missing fetch,
// an error or a slow answer fall through to /checkout, which rotates on its own, so a button always works.
const CARRY = `(function(){var K=/^(utm_[a-z_]+|fbclid|ttclid|gclid|wbraid|gbraid|msclkid|twclid)$/i;
function carry(u){new URLSearchParams(location.search).forEach(function(v,k){if(K.test(k)&&v&&v.length<=512&&!u.searchParams.has(k))u.searchParams.set(k,v)});return u}
function go(){document.querySelectorAll('a[data-checkout]').forEach(function(a){var u;try{u=new URL(a.href,location.href)}catch(e){return}
if(!/^(www\\.)?whop\\.com$/i.test(u.hostname))return;a.href=carry(u).href})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go();
function follow(url){var t=document.createElement("a");t.href=carry(new URL(url,location.href)).href;t.style.display="none";document.body.appendChild(t);t.click();setTimeout(function(){t.remove()},3000)}
document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[data-checkout]");
if(!a||a.getAttribute("href")!=="/checkout"||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!window.fetch)return;
e.preventDefault();if(a.hasAttribute("aria-busy"))return;a.setAttribute("aria-busy","true");var done=false;
function end(url){if(done)return;done=true;clearTimeout(timer);a.removeAttribute("aria-busy");follow(url||"/checkout")}
var timer=setTimeout(function(){end(null)},2000);
fetch("/checkout/next",{method:"POST",cache:"no-store",credentials:"same-origin"}).then(function(r){return r.ok?r.json():null}).then(function(j){end(j&&j.url&&/^https:\\/\\/whop\\.com\\//.test(j.url)?j.url:null)},function(){end(null)})})})();`;

export const pixelHead = () => `${PIXEL_MARK}
<script>
${LOADER}
whop.setScope("${WHOP_ACCOUNT}");
whop.track("page");
${CARRY}
</script>
<!-- /whop-pixel -->`;
