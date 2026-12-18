// The official Whop Pixel (https://docs.whop.com/developer/ads/pixel), installed on every page we host.
// One source for the build (site-src/build.mjs, join.mjs) and the Worker (src/index.js), so a new page
// or a rebuild always carries the same snippet. The loader returns at once if `whop` already exists,
// so a page can never load it twice.

export const WHOP_ACCOUNT = "biz_3eVJUF2cOGYU3z";
export const PIXEL_MARK = "<!-- whop-pixel -->";

// Whop's loader, copied from the install guide.
const LOADER = "!function(w,d,s,u,n,a,b){if(w[n])return;a=w[n]={q:[],t:+new Date,s:[],o:u,track:function(){a.q.push([+new Date].concat([].slice.call(arguments)))},setScope:function(){a.s=[].slice.call(arguments).filter(function(x){return typeof x===\"string\"});a.q.push([+new Date,\"setScope\"].concat(a.s))},scope:function(){var c=[].slice.call(arguments);return{track:function(){a.q.push([+new Date].concat([].slice.call(arguments)).concat([{__scope:c}]))}}}};b=d.createElement(s);b.async=1;b.src=u+\"/s.js\";d.getElementsByTagName(s)[0].parentNode.insertBefore(b,d.getElementsByTagName(s)[0])}(window,document,\"script\",\"https://t.whop.tw\",\"whop\");";

// Checkout buttons link straight to whop.com so the pixel can add the visitor to the link when it is
// followed (a redirect through /checkout skips that). Ad IDs and UTMs on this page's address are copied onto
// those links. The affiliate code (a=) is never touched.
const CARRY = `(function(){var K=/^(utm_[a-z_]+|fbclid|ttclid|gclid|wbraid|gbraid|msclkid|twclid)$/i;
function go(){var s=new URLSearchParams(location.search),keep=[];
s.forEach(function(v,k){if(K.test(k)&&v&&v.length<=512)keep.push([k,v])});
if(!keep.length)return;
document.querySelectorAll('a[data-checkout]').forEach(function(a){var u;try{u=new URL(a.href,location.href)}catch(e){return}
if(!/^(www\\.)?whop\\.com$/i.test(u.hostname))return;
keep.forEach(function(p){if(!u.searchParams.has(p[0]))u.searchParams.set(p[0],p[1])});a.href=u.href})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go()})();`;

export const pixelHead = () => `${PIXEL_MARK}
<script>
${LOADER}
whop.setScope("${WHOP_ACCOUNT}");
whop.track("page");
${CARRY}
</script>
<!-- /whop-pixel -->`;
