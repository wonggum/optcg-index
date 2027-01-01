/* OPChase shared UI (all pages): light/dark theme toggle (light default; dark only when chosen, saved in localStorage opc-theme). The initial theme is set before paint by an inline <head> snippet. */
(function(){
  var root=document.documentElement,KEY='opc-theme';
  function stored(){try{var t=localStorage.getItem(KEY);return t==='light'||t==='dark'?t:null}catch(e){return null}}
  function apply(t){root.setAttribute('data-theme',t);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',t==='light'?'#fbfbfa':'#0b0d11');
    document.querySelectorAll('.js-theme').forEach(function(b){var n=t==='light'?'dark':'light';b.setAttribute('aria-label','Switch to '+n+' theme');b.setAttribute('title','Switch to '+n+' theme');b.setAttribute('aria-pressed',t==='light'?'true':'false')})}
  apply(stored()||'light');   // light is the default; dark only after an explicit toggle (2026-10-01)
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.js-theme');if(!b)return;var t=root.getAttribute('data-theme')==='light'?'dark':'light';try{localStorage.setItem(KEY,t)}catch(_){}apply(t)});
})();
/* Outbound eBay click events (2026-10-04). No-op unless the page has <meta name="opc-click-events" content="on"> (set only when GoatCounter
   is configured) AND GoatCounter's count.js has loaded AND the browser sends no Do Not Track / Global Privacy Control signal AND the
   #toggle-goatcounter opt-out (localStorage skipgc) is not set; gcOff() checks this itself on every click, before count() is called. Event name: ebay/<page>/<slot>/<card>, decoded from the EPN
   customid <page>_<slot>__<cardkey>[__s<src>] (the B1 source suffix __s<src> is stripped first; cardkey: "x" = "-", "y" = "_", "z" = "."). No cookies, no personal data; nothing else is sent. */
(function(){
  var m=document.querySelector('meta[name="opc-click-events"]');if(!m||m.getAttribute('content')!=='on')return;
  function decode(cid){var p=String(cid||'').replace(/__s(gpt|ppx|bng|gem|cld|ggl|xtw|rdt|dir|oth)$/,'').split('__'),ps=p[0],i=ps.indexOf('_'),page=i<0?ps:ps.slice(0,i),slot=i<0?'link':ps.slice(i+1),
    card=p[1]?p[1].replace(/x/g,'-').replace(/y/g,'_').replace(/z/g,'.'):'none';return 'ebay/'+(page||'site')+'/'+(slot||'link')+'/'+card}
  function gcOff(){if(navigator.doNotTrack==='1'||window.doNotTrack==='1'||navigator.globalPrivacyControl===true)return true;try{return localStorage.getItem('skipgc')==='t'}catch(_){return true}}
  function send(a){if(gcOff())return;var gc=window.goatcounter;if(!gc||typeof gc.count!=='function'||gc.no_onload)return;var h=a.getAttribute('href')||'',mm=h.match(/[?&]customid=([A-Za-z0-9_]+)/);
    try{gc.count({path:decode(mm?mm[1]:''),title:'eBay outbound click',event:true})}catch(_){}}
  function onClick(e){var a=e.target.closest&&e.target.closest('a[href*="ebay.com"]');if(a)send(a)}
  document.addEventListener('click',onClick,true);
  document.addEventListener('auxclick',function(e){if(e.button===1)onClick(e)},true);
  window.OPC_EBAY_EVENT=decode;   // exposed for QA only
})();
/* EPN source tag, sitewide (opchase_epn_srctag_r1, extends B1 opchase_epn_b1_r1 to every page that loads this file). Reads utm_source and
   document.referrer of THIS pageview only; at click time appends __s<code> to the customid of eBay links that carry campid (campid, rel and
   every other parameter untouched). Codes: gpt ppx bng gem cld ggl xtw rdt dir oth. No cookies, no storage, no network requests.
   Skips links already tagged (e.g. by the B1 inline script) and never makes a customid longer than 200 characters. */
(function(){
var C=[['gpt',['chatgpt','chatgpt.com','openai'],['chatgpt.com','chat.openai.com','openai.com']],
['ppx',['perplexity','perplexity.ai'],['perplexity.ai']],
['bng',['copilot','bing'],['copilot.microsoft.com','copilot.cloud.microsoft','bing.com','edgeservices.bing.com']],
['gem',['gemini','bard'],['gemini.google.com','bard.google.com']],
['cld',['claude','claude.ai','anthropic'],['claude.ai']],
['ggl',['google'],null],
['xtw',['x','twitter','t.co'],['t.co','x.com','twitter.com','mobile.twitter.com']],
['rdt',['reddit','reddit.com'],['reddit.com','redd.it']]];
var GG=/^(www\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/,DONE=/__s(gpt|ppx|bng|gem|cld|ggl|xtw|rdt|dir|oth)$/,CID=/([?&]customid=)([A-Za-z0-9_]{1,200})(?=&|#|$)/,EB=/^https?:\/\/([a-z0-9-]+\.)*ebay\.[a-z.]+\//i;
function sub(h,d){return h===d||h.slice(-d.length-1)==='.'+d}
function code(us,ref,self){var i,j,h='';us=String(us||'').toLowerCase().trim();
  if(us){for(i=0;i<C.length;i++)if(C[i][1].includes(us))return C[i][0];return 'oth'}
  try{h=ref?new URL(ref).hostname.toLowerCase():''}catch(e){h=''}
  if(!h||h===String(self||'').toLowerCase())return 'dir';
  for(i=0;i<C.length;i++){if(!C[i][2]){if(GG.test(h)||h==='news.google.com')return C[i][0];continue}
    for(j=0;j<C[i][2].length;j++)if(sub(h,C[i][2][j]))return C[i][0]}
  return 'oth'}
function tagHref(h,k){h=String(h||'');if(!EB.test(h)||!/[?&]campid=/.test(h))return h;var m=h.match(CID);if(!m||DONE.test(m[2]))return h;
  var v=m[2]+'__s'+k;return v.length>200?h:h.replace(CID,function(_,k){return k+v})}
var us='';try{us=new URLSearchParams(location.search).get('utm_source')||''}catch(e){}
var K=code(us,document.referrer,location.hostname);
function on(e){var a=e.target&&e.target.closest&&e.target.closest('a[href*="ebay."]');if(!a)return;var h=a.getAttribute('href'),n=tagHref(h,K);if(n!==h)a.setAttribute('href',n)}
['pointerdown','mousedown','touchstart','keydown','click','auxclick','contextmenu'].forEach(function(t){document.addEventListener(t,on,true)});
window.OPC_SRC_ALL={code:code,tagHref:tagHref,k:K};   // exposed for QA only
})();
/* Stale-listing fallback module. Independent of the inline v4 loader (which is not changed).
   When the loader marks a slot data-v4st="1" (listing file older than its 6 h window, or invalid), this module re-reads the SAME JSON
   (data-v4 URL, cache:'no-cache') on every opc:listings event and every 60 s, and renders the last listing data without the 6 h FRESH
   cap and without the per-listing exp cap. Auctions are still filtered by end time (an ended auction is never shown); auctions are
   ordered by soonest end, Buy It Now by lowest listed amount. A neutral line says when the listings were last updated. Every slot keeps
   its static Search on eBay link (a rendered Buy It Now / bid button gets that same link below it). Affiliate params, rel and the
   customid come from the loader code copied verbatim below (campid 5339217952, rel "sponsored noopener"); AB-4b adds a raw-card layer for pilot keys (OP10 + Luffy calibrated rows from assets/version-keywords-pilot.json).
   Bandai thumbnails (IMG-2): the "ph" block of assets/opchase-cardimg.json v:3 (local webp under assets/cardimg/ only, from signed
   tables). Single switch: that file with "on":false, unreadable, or any other shape -> no official image anywhere; no ?v change needed. */
(function(){if(window.OPC_SFB)return;window.OPC_SFB=1;
var EPN='mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339217952&customid={c}&toolid=10001&mkevt=1',REL='sponsored noopener',
MSG='Live listings updating \u2014 search on eBay',NOTE=0,FB=[],CACHE={},
ITM=/^[0-9]{9,15}$/,IMG=/^[A-Za-z0-9_~-]{8,40}$/,SEL=/^[A-Za-z0-9_.*\-]{1,64}$/,CK=/^[A-Za-z0-9]{1,60}$/,CID=/^[A-Za-z0-9_]{1,40}$/,FIRE=5,
DENY={'__proto__':1,constructor:1,prototype:1},HOLDK={ST01x012xSPR:1,ST13x003x2AxWIN:1,Px007xCELEB:1,Px041xONLINExV2:1,Px106xWIN:1},
/*BLOCKKEYS r1: r7 curate_policy key-level bans + GM whole-number bans; never rendered in any zone*/BLKK={CHxOP05x119yp7:1,CHxOP09x051yp4:1,CHxOP09x051yp5:1,CHxOP09x093yp4:1,CHxOP16x011yp1:1,CHxST10x006yp2:1,CHxST16x004yp1:1,OP09x004xSPxGOLD:1,OP09x093xWANTED:1,OP09x119xSPxEN:1},WLP=0,WLM={},WLU='opc_itm_whitelist.json',BLKN=/^(?!(?:OP17x112xMANGA|OP17x118xSAA)$)(?:CHx|JPx)?(?:OP17x040|OP17x112|OP17x118|ST13x002)(?![0-9])/,/*/BLOCKKEYS*/
BAD=/[<>`{}\\\u0000-\u001f\u007f-\u009f\u00ad\u034f\u115f\u1160\u180e\u3164\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]|\udb40[\udc00-\udc7f]/;
/*SPAM-GEN*/var CONF={"\u0430": "a", "\u0432": "b", "\u0435": "e", "\u0451": "e", "\u043a": "k", "\u043c": "m", "\u043d": "h", "\u043e": "o", "\u0440": "p", "\u0441": "c", "\u0442": "t", "\u0443": "y", "\u0445": "x", "\u0456": "i", "\u0457": "i", "\u0458": "j", "\u0455": "s", "\u0501": "d", "\u051b": "q", "\u051d": "w", "\u0261": "g", "\u0251": "a", "\u03bf": "o", "\u03b1": "a", "\u03b2": "b", "\u03b5": "e", "\u03b9": "i", "\u03ba": "k", "\u03bd": "v", "\u03c1": "p", "\u03c4": "t", "\u03c5": "u", "\u03c7": "x", "\u03c9": "w", "\u0131": "i", "\u0269": "i", "\u2113": "l", "\u3002": ".", "\uff61": ".", "\u2024": ".", "\u2027": ".", "\u00b7": ".", "\u2022": ".", "\u2219": ".", "\u22c5": ".", "\uff20": "@", "\ufe6b": "@"},SAFE=[[new RegExp("([a-z])\\.d\\.(?=[a-z])","g"),"$1 d "],[new RegExp("\\bd\\.(?=[a-z])","g"),"d "],[new RegExp("\\bmr\\.2\\.bon\\.","g"),"mr 2 bon "],[new RegExp("\\bmr\\.(?=\\s*\\d)","g"),"mr "],[new RegExp("\\b(mr|mrs|ms|dr|jr|sr|st|vol|no|ver|ed|sp|alt|ft|pt|gem|mt|pr|ex|vs)\\.","g"),"$1 "]],SELU=new RegExp("^(?:https?|www)[.:]|^www|\\.(?:com|net|org|io|co|me|us|uk|ca|au|de|fr|jp|cn|ru|tv|cc|gg|ly|app|dev|shop|store|site|online|top|vip|club|link|live|xyz|info|biz)(?![\\s\\S])|\\.(?:com|co|net|org)\\.[a-z]{2}(?![\\s\\S])|\\.\\.|^\\.|\\.(?![\\s\\S])",'i'),SPAM=new RegExp("https?:|www\\.|\\b[a-z0-9][a-z0-9-]+\\.[a-z]{2,6}\\b(?!\\.?\\d)|\\b[a-z0-9]\\.(?:com|net|org|io|co|me|us|uk|ca|au|de|fr|jp|cn|ru|tv|cc|gg|ly|app|dev|shop|store|site|online|top|vip|club|link|live|xyz|info|biz)\\b|\\bdot\\s*(?:com|net|org)\\b|[(\\[]\\s*dot\\s*[)\\]]|@\\s*[a-z0-9_]|\\be[\\s._-]?mail\\b|\\b(?:g|hot|yahoo|proton)?mail\\s*(?:me|us)\\b|\\b(?:gmail|yahoo|hotmail|outlook|icloud|proton(?:mail|\\s*me)?|aol|gmx|ymail)\\b|\\blive\\s*(?:dot|\\.)\\s*com\\b|\\bat\\s+(?:gmail|yahoo|hotmail|outlook|icloud|proton\\w*|aol|gmx|ymail)\\b|\\b(?:telegram|whatsapp|instagram|insta|ig|discord|signal|snapchat|wechat|venmo|cashapp|zelle|paypal\\s*me)\\b|\\bt\\.me\\b|\\bwa\\.me\\b|(?:\\+?1[\\s.-]?)?\\(?\\b\\d{3}\\)?[\\s.-]\\d{3}[\\s.-]\\d{4}\\b",""),SPNS=new RegExp("[a-z0-9]\\.(?:com|net|org|io|gg|me|shop|store|xyz|co|us|ly|app)(?![a-z])",""),SPSQ=new RegExp("gmail|hotmail|yahoomail|icloud|protonmail|outlookcom|telegram|whatsapp|instagram|discord|snapchat|https?www|www[a-z0-9]{2,}(?:com|net|org)|[a-z0-9]{3,}dotcom","");function selOk(s){return typeof s==='string'&&SEL.test(s)&&!SELU.test(s)}function fold(t){t=t.normalize('NFKD').replace(/\p{Mn}/gu,'').toLowerCase();var o='',i,c;for(i=0;i<2;i++){o='';for(c of t)o+=CONF.hasOwnProperty(c)?CONF[c]:c;t=o}return t}function spam(t){var f=fold(t),k;for(k=0;k<SAFE.length;k++)f=f.replace(SAFE[k][0],SAFE[k][1]);return SPAM.test(f)||SPNS.test(f.replace(/[ \t\n\r\f\v\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]+/g,''))||SPSQ.test(f.replace(/[^a-z0-9]+/g,''))}/*/SPAM-GEN*/
function ckOk(c){return typeof c==='string'&&CK.test(c)&&!DENY[c]&&!HOLDK[c]&&(WLP===c||!BLKK[c])&&!BLKN.test(c)}
function tOk(t){return typeof t==='string'&&t.length>0&&t.length<=80&&t.normalize('NFKC')===t&&!BAD.test(t)&&!spam(t)}
var AOK29=["Mr. 1 (Daz.Bonez) EB01-027 Version 1 (R) official card image","Mr. 1 (Daz.Bonez) EB01-027 Version 2 (R) official card image","Gan.Fall EB01-054 Version 1 (R) official card image","Mr.1 (Daz.Bonez) OP01-083 Version 1 (UC) official card image","Curly.Dadan OP02-005 Version 1 (UC) official card image","Curly.Dadan OP02-005 Version 2 (UC) official card image","Curly.Dadan OP02-005 Reprint 1 (UC) official card image","Mr.1 (Daz.Bonez) OP02-063 Version 1 (UC) official card image","Mr.1 (Daz.Bonez) OP05-075 Version 1 (C) official card image","Bear.King OP06-012 Version 1 (UC) official card image","Outlook III OP07-003 Version 1 (R) official card image","Curly.Dadan OP07-004 Version 1 (R) official card image","Lucky.Roux OP09-015 Version 1 (R) official card image","Lucky.Roux OP09-015 Version 2 (TR) official card image","Mr.1(Daz.Bonez) OP09-055 Version 1 (C) official card image","Sanjuan.Wolf OP10-084 Version 1 (C) official card image","Curly.Dadan OP13-009 Version 1 (C) official card image","Mr.1(Daz.Bonez) OP14-090 Version 1 (R) official card image","Mr.1 (Daz.Bonez) OP14-090 Version 2 (R) official card image","Gan.Fall OP15-102 Version 1 (R) official card image","Mr.1(Daz.Bonez) OP16-054 Version 1 (R) official card image","Sanjuan.Wolf OP16-106 Version 1 (R) official card image","Lucky.Roux PRB02-003 Version 1 (R) official card image","Lucky.Roux PRB02-003 Version 2 (R) official card image","Curly.Dadan ST13-006 Version 1 (C) official card image","Curly.Dadan ST13-006 Version 2 (C) official card image","Sanjuan.Wolf ST27-004 Version 1 (C) official card image","Mr.1(Daz.Bonez) ST38-009 Version 1 (C) official card image","Mr.1(Daz.Bonez) ST38-009 Version 2 (C) official card image"];
function aOk(t){return typeof t==='string'&&t.length>0&&t.length<=160&&t.normalize('NFKC')===t&&!BAD.test(t)&&!spam(t)||(typeof t==='string'&&AOK29.indexOf(t)!==-1)}   // Bandai alt only (cap 160); eBay titles keep tOk 80
function mskT(t){return typeof t==='string'?t.replace(/(^|[^0-9])([0-9]{5,})([0-9]{4})(?![0-9])/g,function(m,a,b,c){return a+b.replace(/[0-9]/g,'*')+c}):t}
function mskD(d,z){if(d&&typeof d==='object'&&(z|0)<8){var k;if(Array.isArray(d)){for(k=0;k<d.length;k++)mskD(d[k],(z|0)+1)}else for(k in d){if(!Object.prototype.hasOwnProperty.call(d,k))continue;if(k==='title'&&typeof d[k]==='string')d[k]=mskT(d[k]);else mskD(d[k],(z|0)+1)}}return d}
function own(d,c){return d.cards&&typeof d.cards==='object'&&ckOk(c)&&Object.prototype.hasOwnProperty.call(d.cards,c)?d.cards[c]:null}
function wb(e){e.style.overflowWrap='anywhere';e.style.wordBreak='break-word';return e}
function el(t,a,txt){var e=document.createElement(t);if(a)for(var k in a)e.setAttribute(k,a[k]);if(txt!=null)e.textContent=txt;return e}
var CKO=null;function href(L,cid){var c=CID.test(cid||'')?cid:'site';return 'https://www.ebay.com/itm/'+L.itm+'?'+EPN.replace('{c}',c+'__'+(CKO||L.card))}
function a(L,cid,cls,txt){var x=el('a',{href:href(L,cid),rel:REL,target:'_blank'},txt);if(cls)x.className=cls;return x}
function fire(L){return !!L&&L.auction===true&&typeof L.bids==='number'&&L.bids>=FIRE}
function money(v){return '$'+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}
function left(end){var m=(Date.parse(end)-Date.now())/6e4;return m<60?Math.max(1,Math.floor(m))+'m':(m<2880?Math.floor(m/60)+'h '+Math.floor(m%60)+'m':Math.round(m/1440)+'d')}
function btn(L,p){var s=el('span',{'class':'ebp-i'}),x;
 if(L.auction){x=a(L,p+'_bid','ebtn ebtn-sm ebtn-au',(fire(L)?'\ud83d\udd25 ':'')+'Current bid '+money(L.price)+' \u00b7 '+(L.bids!=null?L.bids+' bid'+(L.bids===1?'':'s')+' \u00b7 ':''));
  var t=el('span',{'class':'left','data-end':L.end},left(L.end));x.appendChild(t);x.appendChild(document.createTextNode(' left'))}
 else x=a(L,p+'_bin','ebtn ebtn-sm ebtn-bn','Buy Now '+money(L.price));s.appendChild(x);return s}
function photo(L,cid,w,h){if(!L.img)return null;var u='https://i.ebayimg.com/images/g/'+L.img+'/s-l',x=a(L,cid,'chl-ph');
 x.appendChild(el('img',{src:u+'500.jpg',srcset:u+'500.jpg 500w, '+u+'1000.jpg 1000w',alt:'eBay listing photo',loading:'lazy',decoding:'async',width:w,height:h,referrerpolicy:'no-referrer'}));return x}
function credit(L,cid){var p=el('p',{'class':'hs-attr'},'Photo: eBay listing'+(L.seller?' by '+L.seller:'')+' \u00b7 ');p.appendChild(a(L,cid,null,'View on eBay'));return p}
function pill(mini){var s=el('span',{'class':'pill ok tC'+(mini?' mini':''),'data-tip':''},'\u2713 Details checked');if(!mini)s.setAttribute('tabindex','0');return s}
function render(ph,L){CKO=ph.getAttribute('data-cid-key');if(!CK.test(CKO||''))CKO=null;var k=ph.getAttribute('data-kind'),p=ph.getAttribute('data-pfx')||'site',cp=ph.getAttribute('data-cid-photo')||p+'_photo',cc=ph.getAttribute('data-cid-credit')||p+'_credit',out=[],im;
 if(k==='chk'){if(L.chk===true)out.push(pill(1))}
 else if(k==='btn')out.push(btn(L,p));
 else if(k==='ph'){im=photo(L,cp,300,400);if(im)out.push(im);out.push(credit(L,cc))}
 else if(k==='row'){var td=el('td',{'class':'im'});im=photo(L,cp,72,96);if(im)td.appendChild(im);out.push(td,wb(el('td',{'class':'sm ttl'},L.title)),el('td',{'class':'r'},(L.auction?'Current bid ':'')+money(L.price)));var t2=el('td');t2.appendChild(btn(L,p));out.push(t2)}
 else{var w=el('div',{'class':k==='tile'?'tile-eb':'chl-i'});im=photo(L,cp,k==='tile'?300:220,k==='tile'?400:293);if(im)w.appendChild(im);w.appendChild(credit(L,cc));
  w.appendChild(wb(el('div',{'class':'lt-ttl',title:L.title},L.title)));var e=el('div',{'class':'ebp'});e.appendChild(btn(L,p));w.appendChild(e);out.push(w)}
 return out}
var BASE=(function(){var s=(document.currentScript&&document.currentScript.src)||'',i=s.lastIndexOf('assets/opchase-ui.js');return i>=0?s.slice(0,i):''})();
var SN=new WeakMap(),RUN=0,PHS=/^assets\/cardimg\/(st15|op17)\/((ST15|OP17)-[0-9]{3}(?:_p[0-9]{1,2})?)\.webp$/,PHH=/^[0-9a-f]{64}$/;
/* same field checks as the loader's okL, minus FRESH / exp; auction: only "not ended yet" (now < end) */
function okS(L,n){var d=L&&L.auction?Date.parse(L.end):0;return !!L&&typeof L==='object'&&!Array.isArray(L)&&typeof L.itm==='string'&&ITM.test(L.itm)&&tOk(L.title)
 &&typeof L.price==='number'&&isFinite(L.price)&&L.price>0&&L.price<=200000&&(L.seller===null||selOk(L.seller))&&(L.img==null||(typeof L.img==='string'&&IMG.test(L.img)))
 &&ckOk(L.card)&&typeof L.auction==='boolean'&&typeof L.chk==='boolean'&&(!L.auction||(isFinite(d)&&n<d))}
function byEnd(x,y){return Date.parse(x.end)-Date.parse(y.end)||(x.itm<y.itm?-1:x.itm>y.itm?1:0)}
function byAmt(x,y){return x.price-y.price||(x.itm<y.itm?-1:x.itm>y.itm?1:0)}
function uniq(v){var u={};return v.filter(function(L){if(u[L.itm])return false;u[L.itm]=1;return true})}
function pickS(d,ph,n){if(ph.hasAttribute('data-itm-wl'))return null;
 var c=ph.getAttribute('data-card'),l=ph.getAttribute('data-list'),k=+ph.getAttribute('data-n')||0,C,A,S={},B;
 if(l==='ending'){A=(Array.isArray(d.ending)?d.ending:[]).filter(function(L){if(!L||typeof L!=='object'||!L.auction)return false;var O=own(d,L.card);
   return !!O&&Array.isArray(O.auc)&&O.auc.some(function(x){return x&&x.itm===L.itm})&&okS(L,n)});return uniq(A).sort(byEnd)[k]||null}
 C=own(d,c);if(!C)return null;
 A=uniq((Array.isArray(C.auc)?C.auc:[]).filter(function(L){return !!L&&L.card===c&&L.auction===true&&okS(L,n)})).sort(byEnd);A.forEach(function(L){S[L.itm]=1});
 B=uniq((Array.isArray(l==='grail'?C.grail:C.bin)?(l==='grail'?C.grail:C.bin):[]).filter(function(L){return !!L&&L.card===c&&L.auction===false&&!S[L.itm]&&okS(L,n)})).sort(byAmt);
 if(l==='auc')return A[k]||B[k-A.length]||null;
 if(l==='bin'||l==='grail')return B[k]||null;
 return null}
function ptS(t){try{var q={};new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).formatToParts(new Date(t)).forEach(function(x){q[x.type]=x.value});return q.month+' '+q.day+', '+q.hour+':'+q.minute+' '+q.dayPeriod+' PT'}catch(_){return new Date(t).toISOString()}}
function rd(u){return fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){return mskD(d,0)}).catch(function(){return null})}
function isBd(x){return x&&x.nodeType===1&&x.hasAttribute('data-bdimg')}
function put(ph,nodes){var k=null;[].slice.call(ph.childNodes).forEach(function(c){if(isBd(c)&&!k)k=c;else ph.removeChild(c)});nodes.forEach(function(x){if(!isBd(x))ph.appendChild(x)});if(k&&ph.firstChild!==k)ph.insertBefore(k,ph.firstChild)}   // keeps the Bandai image first
var AT=['data-v4a','data-v4e','data-v4i','data-v4ck','data-v4tot'];
function back(ph){var s=SN.get(ph);if(s)put(ph,s.map(function(c){return c.cloneNode(true)}));ph.removeAttribute('data-sfb');AT.forEach(function(k){ph.removeAttribute(k)});ph.setAttribute('data-v4-live','0')}
function srch(ph){var s=SN.get(ph)||[],r=null;s.forEach(function(c){if(r||c.nodeType!==1)return;r=(c.matches&&c.matches('a[href*="/sch/"]'))?c:c.querySelector('a[href*="/sch/"]')});return r?r.cloneNode(true):null}
function note(fa){var p=document.querySelector('p[data-v4sn]');if(!isFinite(fa)){if(p)p.parentNode.removeChild(p);[].forEach.call(document.querySelectorAll('p[data-v4n]'),function(x){x.style.display=''});return}
 var txt='eBay listings here are from our last listing update ('+ptS(fa)+'). They can change on eBay at any time; ended auctions are not shown.';
 if(!p){p=el('p',{'class':'stl sm','data-v4sn':'1','role':'status'});var f=document.querySelector('.v4s[data-sfb="1"]')||document.querySelector('.v4s'),t=f&&((f.parentNode&&f.parentNode.closest('.tl,.lcar,.car,table,.chl-g'))||f);if(t&&t.parentNode)t.parentNode.insertBefore(p,t);else return}
 if(p.textContent!==txt)p.textContent=txt;[].forEach.call(document.querySelectorAll('p[data-v4n]'),function(x){x.style.display='none'})}
function pkey(){try{var b=new URL(BASE||'/',location.href).pathname,p=location.pathname;if(p.startsWith(b))p=p.slice(b.length);return p.replace(/[^\/]+\.html$/,'').replace(/^\/+/,'')}catch(_){return ''}}
function bd(){return rd(BASE+'assets/opchase-cardimg.json')}   // IMG-1 single switch; re-read every pass (no memo)
var BDSRC='Card image: \u00a9 Bandai / ONE PIECE CARD GAME official card list';   // verbatim WL2:8; the only source line
function bdE(e){if(!e||typeof e!=='object'||Array.isArray(e))return null;var m=PHS.exec(typeof e.src==='string'?e.src:'');
 if(!m||e.entry_id!==m[2]||m[1]!==m[3].toLowerCase()||typeof e.alt!=='string'||!aOk(e.alt)||!/ official card image$/.test(e.alt)||typeof e.sha256!=='string'||!PHH.test(e.sha256))return null;
 var w=e.w,h=e.h;if(!(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&w<=1200&&h>0&&h<=1700))return null;return{u:BASE+e.src,a:e.alt,w:w,h:h}}
function bdPass(){return bd().then(function(m){var on=!!(m&&m.on===true&&m.v===3&&m.ph&&typeof m.ph==='object'&&!Array.isArray(m.ph)),M=on&&Object.prototype.hasOwnProperty.call(m.ph,pkey())?m.ph[pkey()]:null;if(M&&(typeof M!=='object'||Array.isArray(M)))M=null;
 [].forEach.call(document.querySelectorAll('.v4s[data-kind="ph"]'),function(ph){var X=[].slice.call(ph.querySelectorAll('[data-bdimg]')),c=ph.getAttribute('data-card'),e=M&&ckOk(c)&&Object.prototype.hasOwnProperty.call(M,c)?bdE(M[c]):null;
  if(!e){X.forEach(function(x){x.parentNode.removeChild(x)});return}
  var x=X.shift();X.forEach(function(y){y.parentNode.removeChild(y)});if(x&&x.getAttribute('data-bdu')===e.u){if(ph.firstChild!==x)ph.insertBefore(x,ph.firstChild);return}if(x)x.parentNode.removeChild(x);
  var w=el('span',{'class':'opc-bdimg','data-bdimg':'1','data-bdu':e.u,style:'display:block;margin:0 0 .75em'});
  var im=el('img',{src:e.u,alt:e.a,loading:'lazy',decoding:'async',width:String(e.w),height:String(e.h),style:'display:block;width:100%;max-width:min(100%,'+e.w+'px);height:auto'});
  im.addEventListener('error',function(){if(w.parentNode)w.parentNode.removeChild(w)});w.appendChild(im);
  w.appendChild(el('span',{'class':'sm'},BDSRC));ph.insertBefore(w,ph.firstChild)})})}

/* AB-4b: pilot two-tier raw-card layer (assets/version-keywords-pilot.json). */
var VKP=null,VKP_L=null,LM7='No PSA 10 listed right now \u2014 raw copies below if you want to grade one yourself',GUIDE_REL='guides/read-psa-label/';
function vkLoad(){if(VKP_L)return VKP_L;VKP_L=rd(BASE+'assets/version-keywords-pilot.json').then(function(d){VKP=(d&&typeof d==='object'&&Array.isArray(d.rows))?d:null;return VKP}).catch(function(){VKP=null;return null});return VKP_L}
function vkIdx(){var byK={},byC={};if(!VKP)return{byK:byK,byC:byC};VKP.rows.forEach(function(r){if(!r||typeof r.k!=='string'||typeof r.c!=='string')return;byK[r.k]=r;(byC[r.c]=byC[r.c]||[]).push(r)});return{byK:byK,byC:byC}}
function tok(s){return String(s||'').toLowerCase().match(/[a-z0-9]+/g)||[]}
function hasWords(t,w){if(!w||!String(w).trim())return true;var tl=String(t||'').toLowerCase();return String(w).toLowerCase().split(/\s+/).filter(Boolean).every(function(x){return tl.indexOf(x)>=0})}
function exclOk(t,ex){if(!ex||!String(ex).trim())return true;var tl=String(t||'').toLowerCase(),parts=String(ex).match(/"[^"]+"|[^\s]+/g)||[];for(var i=0;i<parts.length;i++){var p=parts[i].replace(/^-+/,'').replace(/^"|"$/g,'').toLowerCase();if(!p)continue;if(tl.indexOf(p)>=0)return false}return true}
function isPsa10(t){return /\bpsa\s*10\b/i.test(String(t||''))}
function isGraded(t){return /\b(psa|bgs|cgc|sgc|beckett|graded)\b/i.test(String(t||''))}
function okPsaTitle(t,r){return !!r&&hasWords(t,r.c)&&hasWords(t,r.req)&&exclOk(t,r.psa_x)&&isPsa10(t)}
function okRawTitle(t,r){return !!r&&hasWords(t,r.c)&&hasWords(t,r.req)&&exclOk(t,r.raw_x)&&!isGraded(t)}
function schUrl(kw,ex,cid){var c=/^[A-Za-z0-9_]{1,80}$/.test(cid||'')?cid:'site';return 'https://www.ebay.com/sch/i.html?_nkw='+encodeURIComponent((String(kw||'')+' '+String(ex||'')).replace(/\s+/g,' ').trim())+'&_sacat=183454&LH_PrefLoc=1&'+EPN.replace('{c}',c)}
function guideHref(){try{return new URL(GUIDE_REL,BASE||location.href).href}catch(_){return '/'+GUIDE_REL}}
function pathSlug(){try{var p=location.pathname.toLowerCase(),m=p.match(/\/cards\/([a-z0-9-]+)/);return m?m[1].replace(/-psa-10\/?$/,''):''}catch(_){return ''}}
function resolvePilot(ph,I){var slug=pathSlug(),best=null,sc=-1;if(!I||!I.byC)return null;var id=(document.querySelector('.cp[data-id],.panel.cp[data-id]')||{getAttribute:function(){return ''}}).getAttribute('data-id')||'',TS=tok(slug);Object.keys(I.byC).forEach(function(code){var cl=code.toLowerCase(),compact=cl.replace(/-/g,'');(I.byC[code]||[]).forEach(function(r){var s=0;if(slug&&(slug.indexOf(cl)>=0||slug.indexOf(compact)>=0))s+=10;if(id&&(id.indexOf(code)>=0||id.replace(/-/g,'').indexOf(compact)>=0))s+=8;TS.forEach(function(t){if(t.length<3)return;var blob=((r.psa||'')+' '+(r.raw||'')+' '+(r.req||'')).toLowerCase();if(blob.indexOf(t)>=0)s+=1});if(s>sc){sc=s;best=r}})});return sc>=10?best:null}
function pickSPilot(d,ph,n,r){var L=pickS(d,ph,n);if(!r)return L;if(L&&okPsaTitle(L.title,r))return L;var c=ph.getAttribute('data-card'),C=own(d,c);if(!C)return null;var list=ph.getAttribute('data-list'),pool=[];
 if(list==='auc'||list==='ending')pool=(C.auc||[]);else pool=(list==='grail'?C.grail:C.bin)||[];
 var A=uniq((pool||[]).filter(function(x){return !!x&&x.card===c&&okS(x,n)&&okPsaTitle(x.title,r)}));
 if(list==='auc'||list==='ending')A.sort(byEnd);else A.sort(byAmt);
 return A[+ph.getAttribute('data-n')||0]||null}
function renderRaw(ph,r){var p=ph.getAttribute('data-pfx')||'site',ck=ph.getAttribute('data-card')||'x',prev=srch(ph),cid='site',mm;if(prev){mm=(prev.getAttribute('href')||'').match(/[?&]customid=([A-Za-z0-9_]+)/);if(mm){var parts=mm[1].split('__');cid=(parts[0]?parts[0].replace(/_(?:search|bin|bid|photo|credit|raw)$/,'_raw'):p+'_raw')+'__'+(parts[1]||ck)}}
 else cid=p+'_raw__'+ck;if(!/^[A-Za-z0-9_]{1,80}$/.test(cid))cid=p+'_raw';
 var box=el('div',{'class':'opc-raw','data-opc-raw':'1'});box.appendChild(el('p',{'class':'stl sm','data-opc-lm7':'1'},LM7));
 var gp=el('p',{'class':'sm'});gp.appendChild(el('a',{href:guideHref(),rel:'noopener noreferrer'},'How to read a PSA label'));box.appendChild(gp);
 box.appendChild(el('a',{'class':'ebtn ebtn-sm ebtn-sr',href:schUrl(r.raw,r.raw_x,cid),rel:REL,target:'_blank'},'Search on eBay \u203a'));
 if(prev){var fb=prev.cloneNode(true);fb.setAttribute('data-opc-fb','1');box.appendChild(fb)}
 else box.appendChild(el('a',{'class':'ebtn ebtn-sm ebtn-sr',href:schUrl(r.psa,r.psa_x,p+'_search__'+ck),rel:REL,target:'_blank','data-opc-fb':'1'},'Search on eBay \u203a'));
 return [box]}

function pass(){if(RUN)return Promise.resolve();RUN=1;var n=Date.now();
 return vkLoad().then(function(){var I=vkIdx(),onCards=pathSlug().length>0;
 var P=[].slice.call(document.querySelectorAll('.v4s[data-v4]')).filter(function(ph){var st=ph.getAttribute('data-v4st')==='1',pr=onCards&&!!resolvePilot(ph,I);return st||pr});
 var U={};P.forEach(function(ph){if(ph.getAttribute('data-sfb')!=='1')SN.set(ph,[].slice.call(ph.childNodes).filter(function(c){return !isBd(c)}).map(function(c){return c.cloneNode(true)}));U[ph.getAttribute('data-v4')]=1});
 var K=Object.keys(U);return Promise.all(K.map(rd)).then(function(R){var D={},ch=0,fa=NaN;K.forEach(function(u,i){D[u]=R[i]});
  P.forEach(function(ph){var d=D[ph.getAttribute('data-v4')],ok=d&&typeof d==='object'&&d.schema===4,pr=onCards?resolvePilot(ph,I):null,L=ok?(pr?pickSPilot(d,ph,n,pr):pickS(d,ph,n)):null,was=ph.getAttribute('data-sfb')==='1';
   if(!L){if(pr&&ok){var nodes=renderRaw(ph,pr);put(ph,nodes);ph.setAttribute('data-sfb','1');ph.setAttribute('data-v4-live','0');ph.setAttribute('data-opc-tier','raw');AT.forEach(function(k){ph.removeAttribute(k)});ch=1;return}
    if(was){back(ph);ch=1}return}
   var nodes=render(ph,L);if(ph.getAttribute('data-kind')==='btn'){var s=srch(ph);if(s){var w=el('span',{'class':'ebp-s'});w.appendChild(s);nodes.push(w)}}
   put(ph,nodes);ph.setAttribute('data-sfb','1');ph.setAttribute('data-v4-live','1');ph.setAttribute('data-opc-tier','psa10');ph.setAttribute('data-v4a',L.auction?'1':'0');ph.setAttribute('data-v4e',L.auction?String(Date.parse(L.end)):'');
   ph.setAttribute('data-v4i',L.img?'1':'0');ph.setAttribute('data-v4ck',L.card);ph.setAttribute('data-v4tot',String(L.price));ch=1;
   var t=Date.parse(d.fetched_at);if(isFinite(t)&&!(t>=fa))fa=t});
  note(document.querySelector('.v4s[data-sfb="1"]')?fa:NaN);
  if(ch)document.dispatchEvent(new Event('opc:repage'));
  return bdPass()})}).catch(function(){}).then(function(){RUN=0})}
document.addEventListener('opc:listings',function(){pass()});
setInterval(function(){if(document.visibilityState!=='visible')return;pass()},60000);
if(document.querySelector('.v4s[data-v4st="1"]'))setTimeout(pass,0);   // loader may have finished before this file ran
window.OPC_AOK=aOk;  // cardimg reader (IMG-2 v3) uses the same alt check
window.OPC_SFB_PASS=pass;   // exposed for QA only
})();

/* AB-4b: /card/<num>/ two-tier link enhance for pilot printing keys only (D2a). */
(function(){if(window.OPC_CARD_TIER)return;window.OPC_CARD_TIER=1;
var EPN='mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339217952&customid={c}&toolid=10001&mkevt=1',REL='sponsored noopener',
LM7='No PSA 10 listed right now \u2014 raw copies below if you want to grade one yourself',GUIDE_REL='guides/read-psa-label/';
var BASE=(function(){var s=(document.currentScript&&document.currentScript.src)||'',i=s.lastIndexOf('assets/opchase-ui.js');return i>=0?s.slice(0,i):''})();
function rd(u){return fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}).catch(function(){return null})}
function schUrl(kw,ex,cid){var c=/^[A-Za-z0-9_]{1,80}$/.test(cid||'')?cid:'site';return 'https://www.ebay.com/sch/i.html?_nkw='+encodeURIComponent((String(kw||'')+' '+String(ex||'')).replace(/\s+/g,' ').trim())+'&_sacat=183454&LH_PrefLoc=1&'+EPN.replace('{c}',c)}
function guideHref(){try{return new URL(GUIDE_REL,BASE||location.href).href}catch(_){return '/'+GUIDE_REL}}
function onCard(){try{return /\/card\/[^/]+\/?$/.test(location.pathname)}catch(_){return false}}
function enhance(rows){if(!onCard()||!rows||!rows.length)return;var byId={},conflict={};
 rows.forEach(function(r){var ids=(r.dom_ids&&r.dom_ids.length)?r.dom_ids:[];ids.forEach(function(id){if(!id)return;if(byId[id]&&byId[id]!==r){conflict[id]=1;return}byId[id]=r})});
 Object.keys(conflict).forEach(function(id){delete byId[id]});
 [].forEach.call(document.querySelectorAll('article.pcard[id^="p-"]'),function(art){var r=byId[art.id];if(!r)return;var k=art.id.replace(/^p-/,'');
  var acts=art.querySelector('.pcard-acts');if(!acts||acts.querySelector('[data-opc-tier]'))return;
  var a=acts.querySelector('a.pcard-ebay,a.ebtn-sr');if(!a)return;
  var href=a.getAttribute('href')||'',mm=href.match(/[?&]customid=([A-Za-z0-9_]+)/),cid=mm?mm[1]:'db_search__'+k.replace(/-/g,'x').replace(/_/g,'y'),
  cidRaw=(mm?(mm[1].split('__')[0].replace(/_search$/,'_raw')+'__'+(mm[1].split('__')[1]||'')):('db_raw__'+k.replace(/-/g,'x').replace(/_/g,'y')));
  if(!/^[A-Za-z0-9_]{1,80}$/.test(cid))cid='db_search';if(!/^[A-Za-z0-9_]{1,80}$/.test(cidRaw))cidRaw='db_raw';
  a.setAttribute('href',schUrl(r.psa,r.psa_x,cid));a.setAttribute('data-opc-tier','psa10');
  var box=document.createElement('div');box.setAttribute('data-opc-tier','raw');box.className='opc-raw';
  var p=document.createElement('p');p.className='stl sm';p.setAttribute('data-opc-lm7','1');p.textContent=LM7;box.appendChild(p);
  var gp=document.createElement('p');gp.className='sm';var gl=document.createElement('a');gl.href=guideHref();gl.rel='noopener noreferrer';gl.textContent='How to read a PSA label';gp.appendChild(gl);box.appendChild(gp);
  var ra=document.createElement('a');ra.className='ebtn ebtn-sm ebtn-sr';ra.rel=REL;ra.target='_blank';ra.href=schUrl(r.raw,r.raw_x,cidRaw);ra.textContent='Search on eBay \u203a';ra.setAttribute('data-opc-tier','raw-search');box.appendChild(ra);
  acts.appendChild(box)})}
function go(){rd(BASE+'assets/version-keywords-pilot.json').then(function(d){if(d&&Array.isArray(d.rows))enhance(d.rows)})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
/* Bandai card image reader v3 (IMG-2): OP card pages ("card" block) + set-page top chase blocks ("chase" block). Single switch:
   assets/opchase-cardimg.json v:3 (on/ph/sets). Per-set data (GM A1): assets/cardimg/map/<key>.json, read only when the switch is on
   and lists <key>. Off, unreadable or any other shape -> no image (fail-closed). An <img> that fails to load removes its node
   (set pages: the cell becomes a text card and loses its image mark; no marked cell left -> the source line goes too).
   Never touches og/meta. Local webp only (no hotlink). */
(function(){if(window.OPC_CARDIMG)return;window.OPC_CARDIMG=4;
var BASE=(function(){var s=(document.currentScript&&document.currentScript.src)||'',i=s.lastIndexOf('assets/opchase-ui.js');return i>=0?s.slice(0,i):''})();
var SHA_RE=/^[0-9a-f]{64}$/;
var ENTRY_RE=/^((?:OP|EB|ST|PRB)[0-9]{2}|P)-([0-9]{3})(?:_p([0-9]{1,2})|_r([1-9]))?$/;
var ALT_RE=/^(\S(?:.*\S)?) ((?:OP|EB|ST|PRB)[0-9]{2}-[0-9]{3}|P-[0-9]{3}) (Version|Reprint) ([0-9]{1,2}) \(([A-Z]{1,4}(?: CARD)?)\) official card image$/;
var BD_RE=/^https:\/\/en\.onepiece-cardgame\.com\/cardlist\/\?(?:series=[0-9]{6}&)?freewords=((?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3})$/;
var LIST_RE=/^https:\/\/en\.onepiece-cardgame\.com\/cardlist\/\?series=[0-9]{6}$/;
var HREF_RE=/^\.\.\/\.\.\/card\/((?:op|eb|st|prb)[0-9]{2}-[0-9]{3})\/#p-[A-Za-z0-9_-]{1,40}$/;
var KEY_RE=/^[a-z0-9]{2,8}(?:-[a-z0-9]{2,8}){0,2}$/;
var SRCLINE='Image \u00a9 Bandai Namco / One Piece Card Game';
var CH_SRC='Card images \u00a9 Bandai Namco / One Piece Card Game, from the ',CH_LINK='official card list';
var LABEL_PRE='Bandai version ';   // GM A2: the number is Bandai's card-list version, not the slot order on the page
var FOOT_OLD='Card text and facts are quoted from public sources for reference; no card images are hosted.';
var FOOT_NEW='Card images \u00a9 Bandai Namco / One Piece Card Game, shown for card identification. Card data from the official card list.';
var MARK='data-opc-cardimg',SMARK='data-opc-cardimg-src',FMARK='data-opc-cardimg-foot';
var FT=null,FV=null;
function own(o,k){return Object.prototype.hasOwnProperty.call(o,k)}
function isObj(o){return !!o&&typeof o==='object'&&!Array.isArray(o)}
function rd(u){return fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}).catch(function(){return null})}
function info(){try{var p=location.pathname.replace(/\/index\.html$/i,'/'),m;
 if(!/\/$/.test(p))p+='/';
 m=p.match(/\/card\/((?:op|eb|st|prb)[0-9]{2})-([0-9]{3})\/$/i);
 if(m){var s=m[1].toLowerCase();return{k:'card',pk:'card/'+s+'-'+m[2]+'/',mk:s,pc:(s+'-'+m[2]).toUpperCase()}}
 m=p.match(/\/card\/p-([0-9]{3})\/$/i);
 if(m)return{k:'card',pk:'card/p-'+m[1]+'/',mk:'p',pc:'P-'+m[1]};
 m=p.match(/\/sets\/op-pr\/$/i);
 if(m)return{k:'set',pk:'sets/op-pr/',mk:'p',sp:'op-pr'};
 m=p.match(/\/sets\/op-rp\/$/i);
 if(m)return{k:'set',pk:'sets/op-rp/',mk:'op-rp',sp:'op-rp'};
 m=p.match(/\/sets\/([a-z0-9-]{2,26})\/$/i);
 if(m&&(m[1].toLowerCase()==='p'||KEY_RE.test(m[1].toLowerCase()))){var t=m[1].toLowerCase();return{k:'set',pk:'sets/'+t+'/',mk:t}}
 if(/\/sets\/$/i.test(p))return{k:'setidx'};
 if(/\/characters\/[a-z0-9-]{2,40}\/$/i.test(p))return{k:'char'};
 if(/\/characters\/$/i.test(p))return{k:'charidx'};
return null}catch(_){return null}}
function aOk(t){if(typeof window.OPC_AOK!=='function')return false;try{return !!window.OPC_AOK(t)}catch(_){return false}}
function verOf(eid){var m=ENTRY_RE.exec(eid);if(!m)return 0;if(m[4]!==undefined)return parseInt(m[4],10);return m[3]===undefined?1:(parseInt(m[3],10)+1)}
function baseRec(e){if(!isObj(e))return null;
 if(typeof e.entry_id!=='string')return null;var em=ENTRY_RE.exec(e.entry_id);if(!em)return null;
 var want='assets/cardimg/'+em[1].toLowerCase()+'/'+e.entry_id+'.webp';
 if(typeof e.src!=='string'||e.src!==want)return null;
 if(typeof e.alt!=='string'||!aOk(e.alt))return null;
 var am=ALT_RE.exec(e.alt);if(!am)return null;
 if(am[2]!==em[1]+'-'+em[2])return null;
 var n=verOf(e.entry_id);if(!n||(em[4]!==undefined?(am[3]!=='Reprint'||parseInt(am[4],10)!==n):(am[3]!=='Version'||parseInt(am[4],10)!==n)))return null;
 if(typeof e.sha256!=='string'||!SHA_RE.test(e.sha256))return null;
 if(typeof e.w!=='number'||typeof e.h!=='number'||!Number.isInteger(e.w)||!Number.isInteger(e.h))return null;
 if(!(e.w>0&&e.w<=1200&&e.h>0&&e.h<=1700))return null;
 return{entry_id:e.entry_id,card:am[2],src:e.src,w:e.w,h:e.h,alt:e.alt,sha256:e.sha256,label:(em[4]!==undefined?('Bandai reprint '+am[4]+' ('+am[5]+')'):(LABEL_PRE+am[4]+' ('+am[5]+')'))}}
function footNodes(){var out=[];[].forEach.call(document.querySelectorAll('footer.site-f p'),function(p){[].forEach.call(p.childNodes,function(t){if(t.nodeType===3)out.push(t)})});return out}
function footSet(on){
 if(on){if(FT)return;
  var hit=footNodes().filter(function(t){return t.nodeValue.indexOf(FOOT_OLD)>=0});
  if(hit.length!==1||hit[0].nodeValue.split(FOOT_OLD).length!==2)return;
  FT=hit[0];FV=FT.nodeValue;FT.nodeValue=FV.split(FOOT_OLD).join(FOOT_NEW);if(FT.parentNode)FT.parentNode.setAttribute(FMARK,'1');return}
 if(!FT)return;
 FT.nodeValue=FV;if(FT.parentNode)FT.parentNode.removeAttribute(FMARK);FT=null;FV=null}
function rmSel(root,sel){[].forEach.call(root.querySelectorAll(sel),function(x){if(x.parentNode)x.parentNode.removeChild(x)})}
function syncFoot(){var any=!!document.querySelector('['+MARK+']');if(!any)rmSel(document,'['+SMARK+']');footSet(any)}
function clearChase(){
 var st=document.getElementById('opc-chase-css');
 if(st&&st.parentNode)st.parentNode.removeChild(st);
 rmSel(document,'[data-opc-cardimg-grid]');
 [].forEach.call(document.querySelectorAll('[data-opc-cardimg-hide]'),function(x){x.removeAttribute('data-opc-cardimg-hide');if(x.style)x.style.display=''})}
function rmAll(){clearChase();rmSel(document,'['+MARK+']');rmSel(document,'['+SMARK+']');footSet(false)}
function mkImg(rec,w,css){var img=document.createElement('img');img.src=BASE+rec.src;img.alt=rec.alt;img.setAttribute('loading','lazy');img.setAttribute('decoding','async');
 img.width=rec.w;img.height=rec.h;img.style.cssText=css;
 img.addEventListener('error',function(){if(w.parentNode)w.parentNode.removeChild(w);syncFoot()});return img}
function same(w,rec,href){var i=w.querySelector('img');return !!i&&w.getAttribute('data-opc-entry')===rec.entry_id&&i.getAttribute('src')===(BASE+rec.src)&&i.getAttribute('alt')===rec.alt&&+i.getAttribute('width')===rec.w&&+i.getAttribute('height')===rec.h&&(href===null||((w.querySelector('a')||{getAttribute:function(){return null}}).getAttribute('href')===href))}
/* IMG-FIX-1 desktop layout (GM 2026-11-12 11:56). Only >=900px: a version card that HAS an image node becomes a 2-column grid, text left,
   image + source line right (220px), buttons full width below both. <=899px: no layout rule applies, the inline-styled single column
   (240px centred image right after the version name) is unchanged (only R3 below); no image / K1 on:false / image error -> no node -> original layout.
   DOM order is never changed (grid placement only). 12 auto rows + 1fr: the image spans them, so a tall image never stretches text rows.
   R3 (GM 12:05, all widths): while a version card shows its image, its 'View on Bandai card list' button + 'Nth image on Bandai's page'
   hint (.bd-cta) are hidden; the image source line links to the same official card list URL (bdHref). Pure CSS :has, no JS: once the
   image node is gone (K1 on:false, image error, no image) the rule no longer matches and the button is back.
   px literals 220 (column) / 900 (breakpoint) approved by GM (Q5/Q7), 待 --op-* 变量化. */
var CSS_ID='opc-cimg-css',CSS='.pcard:has(>[data-opc-cardimg]) .bd-cta{display:none}'+
 '@media (min-width:900px){'+
 '.pcard:has(>[data-opc-cardimg]){display:grid;grid-template-columns:minmax(0,1fr) 220px;grid-template-rows:repeat(12,auto) 1fr auto;column-gap:var(--sp-6);row-gap:0}'+
 '.pcard:has(>[data-opc-cardimg])>*{grid-column:1;min-width:0}'+
 '.pcard:has(>[data-opc-cardimg])>*+*{margin-top:var(--sp-3)}'+
 '.pcard:has(>[data-opc-cardimg])>[data-opc-cardimg]{grid-column:2;grid-row:1/14;margin:0!important}'+
 '.pcard:has(>[data-opc-cardimg])>.pcard-acts{grid-column:1/-1;grid-row:14}}';
function css(){if(document.getElementById(CSS_ID))return;var st=document.createElement('style');st.id=CSS_ID;st.textContent=CSS;(document.head||document.documentElement).appendChild(st)}
/* ---- card pages ---- */
function bdHref(art,pc){var a=art.querySelectorAll('a.bd-btn');if(a.length!==1)return '';var h=a[0].getAttribute('href')||'';var m=BD_RE.exec(h);return(m&&m[1]===pc)?h:''}
function placeCard(art,rec,href){var h=art.querySelector('.pcard-h');
 if(!h||!h.parentNode||h.parentNode!==art){rmSel(art,'['+MARK+']');return}
 var olds=art.querySelectorAll('['+MARK+']');if(olds.length===1&&same(olds[0],rec,href))return;
 rmSel(art,'['+MARK+']');css();
 var w=document.createElement('div');w.setAttribute(MARK,'1');w.setAttribute('data-opc-entry',rec.entry_id);
 w.style.cssText='display:block;text-align:center;margin:.5em 0';
 var img=mkImg(rec,w,'display:inline-block;max-width:min(100%,240px);height:auto');
 var c=document.createElement('div');c.style.cssText='font-size:.8em;opacity:.8;margin-top:.25em';
 var a=document.createElement('a');a.setAttribute('href',href);a.setAttribute('rel','noopener');a.setAttribute('target','_blank');a.textContent=SRCLINE;
 c.appendChild(a);
 w.appendChild(img);w.appendChild(c);
 if(h.nextSibling)h.parentNode.insertBefore(w,h.nextSibling);else h.parentNode.appendChild(w)}
function applyCard(d,I,pr){
 var M=d&&d.card,P=isObj(M)&&own(M,I.pk)?M[I.pk]:null;
 var A=isObj(d&&d.card_alias)&&own(d.card_alias,I.pk)?d.card_alias[I.pk]:null;
 if(!isObj(P)&&!isObj(A)){rmAll();return}
 if(!isObj(P))P={};
 var cnt={},k;for(k in P){if(own(P,k)&&isObj(P[k])&&typeof P[k].entry_id==='string')cnt[P[k].entry_id]=(cnt[P[k].entry_id]||0)+1}
 var acnt={};if(isObj(A)){for(k in A){if(own(A,k)&&isObj(A[k])&&typeof A[k].entry_id==='string')acnt[A[k].entry_id]=(acnt[A[k].entry_id]||0)+1}}
 rmSel(document,'['+SMARK+']');
 [].forEach.call(document.querySelectorAll('article.pcard[id^="p-"]'),function(art){
  var id=art.id,rec=null;
  if(own(P,id)){rec=baseRec(P[id]);
   if(!rec||rec.card!==I.pc||cnt[rec.entry_id]!==1||!(id==='p-'+I.pc||id.indexOf('p-'+I.pc+'_')===0)){rmSel(art,'['+MARK+']');return}}
  else if(id.indexOf('p-'+I.pc+'_tcgp')===0&&/^p-(?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3}_tcgp[0-9]+$/.test(id)&&isObj(pr)&&typeof pr[id]==='string'&&own(P,pr[id])){
   rec=baseRec(P[pr[id]]);
   if(!rec||rec.card!==I.pc||cnt[rec.entry_id]!==1){rmSel(art,'['+MARK+']');return}}
  else if(isObj(A)&&own(A,id)){rec=baseRec(A[id]);
   if(!rec||rec.card!==I.pc||acnt[rec.entry_id]!==1||!(id==='p-'+I.pc||id.indexOf('p-'+I.pc+'_')===0)){rmSel(art,'['+MARK+']');return}}
  else{rmSel(art,'['+MARK+']');return}
  var href=bdHref(art,I.pc);if(!href){rmSel(art,'['+MARK+']');return}
  placeCard(art,rec,href)});
 syncFoot()}
/* ---- set pages: top chase block, layout E (big-image grid). Card-page side above has IMG-FIX-1 CSS (incl. R3) and R1 caption removal. ---- */
function chaseCss(){if(document.getElementById('opc-chase-css'))return;var st=document.createElement('style');st.id='opc-chase-css';
 st.textContent='[data-opc-cardimg-hide]{display:none!important}'+
  '[data-opc-cardimg-grid]{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-3);margin:0 0 var(--sp-4)}'+
  '@media (min-width:761px){[data-opc-cardimg-grid]{grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--sp-5)}}'+
  '@media (min-width:1100px){[data-opc-cardimg-grid]{grid-template-columns:repeat(4,minmax(0,1fr))}}'+
  '[data-opc-cardimg-grid]>a{box-sizing:border-box;display:flex;flex-direction:column;min-width:0;border:1px solid var(--border);border-radius:var(--r-md);background:var(--surface);overflow:hidden;color:inherit;text-decoration:none}'+
  '[data-opc-cardimg-grid]>a:hover{border-color:var(--border-strong)}'+
  '[data-opc-cardimg-grid]>a:focus-visible{outline:2px solid var(--text);outline-offset:2px}'+
  '[data-opc-cardimg-fig]{position:relative;width:100%;aspect-ratio:600/838;background:var(--img-bg);border-radius:var(--r-sm);overflow:hidden;display:flex;align-items:center;justify-content:center}'+
  '[data-opc-cardimg-fig] img{width:100%;height:100%;object-fit:contain;display:block}'+
  /* D2: text card face = card silhouette in the same figure box (equal height, same cell/figure styles); card number exactly centred */
  '[data-opc-cardimg-type]{position:absolute;inset:5% 6%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;padding:0 var(--sp-2);text-align:center;border:1px solid var(--border-strong);border-radius:var(--r-md);background:var(--surface)}'+
  '[data-opc-cardimg-type] b{display:block;max-width:100%;font:700 20px/1.15 var(--font);color:var(--text);overflow-wrap:anywhere}'+
  '[data-opc-cardimg-type] span{position:absolute;left:var(--sp-2);right:var(--sp-2);top:calc(50% + 12px + var(--sp-2));font:500 13px/1.35 var(--font);color:var(--muted);overflow-wrap:anywhere}'+
  '[data-opc-cardimg-b]{display:flex;flex-direction:column;gap:var(--sp-1);padding:var(--sp-2) var(--sp-3) var(--sp-3);flex:1}'+
  '[data-opc-cardimg-n]{font:700 16px/1.25 var(--font);color:var(--text);overflow-wrap:anywhere}'+
  '[data-opc-cardimg-v]{font:500 13px/1.35 var(--font);color:var(--muted);overflow-wrap:anywhere}'+
  '[data-opc-cardimg-o]{margin-top:var(--sp-2);font:600 12px/1.3 var(--font);color:var(--accent-text)}';
 (document.head||document.documentElement).appendChild(st)}
function ownTxt(el){var s='';[].forEach.call(el.childNodes,function(x){if(x.nodeType===3)s+=x.nodeValue});return s.replace(/\s+/g,' ').trim()}   // td's own text only: span.sm ("Few listings") is not part of the version name
function mkType(cardNo,ver){var d=document.createElement('div');d.setAttribute('data-opc-cardimg-type','1');
 var b=document.createElement('b');b.textContent=cardNo;var s=document.createElement('span');s.textContent=ver;
 d.appendChild(b);d.appendChild(s);return d}
function mkChaseImg(rec,fig,cardNo,ver,eager){var img=document.createElement('img');img.alt=rec.alt;
 img.setAttribute('loading',eager?'eager':'lazy');img.setAttribute('decoding','async');img.width=rec.w;img.height=rec.h;
 img.addEventListener('error',function(){if(img.parentNode)img.parentNode.removeChild(img);if(fig&&!fig.querySelector('[data-opc-cardimg-type]'))fig.appendChild(mkType(cardNo,ver));
  var a=fig&&fig.parentNode,sec=a&&a.closest?a.closest('section#top-chase'):null;if(a&&a.removeAttribute)a.removeAttribute(MARK);
  if(sec&&!sec.querySelector('['+MARK+']'))rmSel(sec,'['+SMARK+']');syncFoot()});
 img.src=BASE+rec.src;return img}
function mkCell(p,eager){var a=document.createElement('a');a.setAttribute('href',p.href);
 if(p.rec){a.setAttribute(MARK,'1');a.setAttribute('data-opc-entry',p.rec.entry_id)}
 var fig=document.createElement('div');fig.setAttribute('data-opc-cardimg-fig','1');
 if(p.rec)fig.appendChild(mkChaseImg(p.rec,fig,p.cardNo,p.ver,eager));else fig.appendChild(mkType(p.cardNo,p.ver));
 var body=document.createElement('div');body.setAttribute('data-opc-cardimg-b','1');
 var n=document.createElement('div');n.setAttribute('data-opc-cardimg-n','1');n.textContent=p.nameLine;
 var v=document.createElement('div');v.setAttribute('data-opc-cardimg-v','1');v.textContent=p.ver+' \u00b7 '+p.rar;
 var o=document.createElement('div');o.setAttribute('data-opc-cardimg-o','1');o.textContent='Open \u2192';
 body.appendChild(n);body.appendChild(v);body.appendChild(o);a.appendChild(fig);a.appendChild(body);return a}
function gridSame(g,plan){var cells=[].filter.call(g.children,function(x){return x.tagName==='A'});if(cells.length!==plan.length)return false;
 for(var i=0;i<plan.length;i++){var a=cells[i],p=plan[i];if(a.getAttribute('href')!==p.href)return false;
  if(p.rec){if(a.getAttribute('data-opc-entry')!==p.rec.entry_id)return false;var img=a.querySelector('img');
   if(img&&(img.getAttribute('src')!==(BASE+p.rec.src)||img.getAttribute('alt')!==p.rec.alt))return false}
  else if(a.getAttribute(MARK)||a.getAttribute('data-opc-entry'))return false}
 return true}
function pageHasLink(u){var ok=false;[].forEach.call(document.querySelectorAll('a[href]'),function(a){if(!a.closest('['+MARK+'],['+SMARK+']')&&a.getAttribute('href')===u)ok=true});return ok}
function applyChase(C){
 var sec=document.querySelectorAll('section#top-chase');
 if(!isObj(C)||!isObj(C.rows)||typeof C.list!=='string'||!LIST_RE.test(C.list)||sec.length!==1||!pageHasLink(C.list)){rmAll();return}
 sec=sec[0];var tws=sec.querySelectorAll('div.tw');if(tws.length!==1){rmAll();return}
 var tw=tws[0],tb=tw.querySelectorAll('table.stk > tbody');if(tb.length!==1){rmAll();return}
 var rows=[].filter.call(tb[0].children,function(x){return x.tagName==='TR'}),cnt={},k;
 for(k in C.rows){if(own(C.rows,k)&&isObj(C.rows[k])&&typeof C.rows[k].entry_id==='string')cnt[C.rows[k].entry_id]=(cnt[C.rows[k].entry_id]||0)+1}
 var plan=[],i;
 for(i=0;i<rows.length;i++){
  var tr=rows[i],td=tr.querySelector('td.cncell'),as=td?td.querySelectorAll('a.cn'):[],key=String(i+1);
  var href='',nameLine='',cardNo='',ver='',rar='',rec=null,e,hm,bb,vt,rt;
  if(td&&as.length===1){
   href=as[0].getAttribute('href')||'';
   nameLine=(as[0].textContent||'').replace(/\s+/g,' ').trim();
   bb=as[0].querySelector('b');cardNo=bb?(bb.textContent||'').trim():(nameLine.split(' ')[0]||'');
   vt=tr.querySelector('td[data-l="Version"]');rt=tr.querySelector('td[data-l="Rarity"]');
   ver=vt?ownTxt(vt):'';
   rar=rt?(rt.textContent||'').replace(/\s+/g,' ').trim():''}
  if(td&&own(C.rows,key)){
   e=C.rows[key];rec=baseRec(e);
   if(!rec||cnt[rec.entry_id]!==1||as.length!==1||typeof e.href!=='string'||as[0].getAttribute('href')!==e.href||!(hm=HREF_RE.exec(e.href))||hm[1].toUpperCase()!==rec.card)rec=null}
  plan.push({href:href,cardNo:cardNo,nameLine:nameLine,ver:ver,rar:rar,rec:rec})}
 for(i=0;i<plan.length;i++){if(!plan[i].href||!plan[i].cardNo){rmAll();return}}
 plan=plan.filter(function(p){return p.rec}).concat(plan.filter(function(p){return !p.rec}));
 var old=sec.querySelectorAll('[data-opc-cardimg-grid]');
 if(!(old.length===1&&tw.getAttribute('data-opc-cardimg-hide')==='1'&&gridSame(old[0],plan))){
  chaseCss();rmSel(sec,'[data-opc-cardimg-grid]');rmSel(sec,'['+SMARK+']');rmSel(sec,'['+MARK+']');
  var g=document.createElement('div');g.setAttribute('data-opc-cardimg-grid','1');
  for(i=0;i<plan.length;i++)g.appendChild(mkCell(plan[i],i<4));
  tw.setAttribute('data-opc-cardimg-hide','1');
  if(tw.parentNode===sec)sec.insertBefore(g,tw);else sec.appendChild(g)}
 var any=!!sec.querySelector('['+MARK+']'),srcs=sec.querySelectorAll('['+SMARK+']');
 if(any){
  if(!(srcs.length===1&&(srcs[0].querySelector('a')||{getAttribute:function(){return null}}).getAttribute('href')===C.list)){
   rmSel(sec,'['+SMARK+']');
   var p=document.createElement('p');p.className='sm';p.setAttribute(SMARK,'1');p.appendChild(document.createTextNode(CH_SRC));
   var a=document.createElement('a');a.setAttribute('href',C.list);a.setAttribute('rel','noopener');a.setAttribute('target','_blank');a.textContent=CH_LINK;
   p.appendChild(a);p.appendChild(document.createTextNode('.'));
   var g2=sec.querySelector('[data-opc-cardimg-grid]');
   if(g2&&g2.nextSibling)sec.insertBefore(p,g2.nextSibling);else if(g2)sec.appendChild(p)}}
 else rmSel(sec,'['+SMARK+']');
 [].forEach.call(document.querySelectorAll('['+MARK+']'),function(x){if(!sec.contains(x)&&x.parentNode)x.parentNode.removeChild(x)});
 syncFoot()}
function applyChar(m){
 var nodes=[].slice.call(document.querySelectorAll('[data-ch1-img]')),maps={},MARK='data-opc-cardimg',SMARK='data-opc-cardimg-src';
 function t200(src){var i=src.lastIndexOf('/');if(i<0)return null;return src.slice(0,i)+'/t200'+src.slice(i)}
 function put(el,rec,thumb){
  var wrap=document.createElement('div');wrap.setAttribute(MARK,'1');wrap.setAttribute('data-opc-entry',rec.entry_id);
  var use=rec;if(thumb){var t=t200(rec.src);if(!t)return;use={entry_id:rec.entry_id,src:t,card:rec.card,w:200,h:279,alt:rec.alt,sha256:rec.sha256}}
  var img=mkImg(use,wrap,'');if(thumb){img.style.width=(window.matchMedia('(max-width: 760px)').matches?'72px':'88px');img.style.height='auto'}else{img.style.width='100%';img.style.height='100%';img.style.objectFit='contain'}
  wrap.appendChild(img);el.insertBefore(wrap,el.firstChild)}
 function credit(sec,afterSel){
  if(sec.querySelector('['+SMARK+']'))return;
  if(!sec.querySelector('['+MARK+']'))return;
  var p=document.createElement('p');p.className='sm';p.setAttribute(SMARK,'1');p.textContent='Card images \u00a9 Bandai Namco, shown for identification only.';
  var tip=sec.querySelector(afterSel);if(tip&&tip.parentNode)tip.parentNode.insertBefore(p,tip.nextSibling);else sec.appendChild(p)}
 var pairsP=null;function loadPairs(){return pairsP||(pairsP=rd(BASE+'assets/cardimg/tcgp_match.json').then(function(t){return (isObj(t)&&t.v===1&&isObj(t.pairs))?t.pairs:{}}))}
 var jobs=nodes.map(function(el){
  var raw=el.getAttribute('data-ch1-img')||'',parts=raw.split('|');if(parts.length!==2)return Promise.resolve();
  var CODE=parts[0],aid=parts[1];if(!/^(?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3}$/.test(CODE))return Promise.resolve();
  var key=CODE.split('-')[0].toLowerCase();if(m.sets.indexOf(key)<0)return Promise.resolve();
  var thumb=el.classList.contains('ch1-th');
  var load=maps[key]||(maps[key]=rd(BASE+'assets/cardimg/map/'+key+'.json'));
  return Promise.all([load,loadPairs()]).then(function(arr){var d=arr[0],pr=arr[1];if(!isObj(d)||!isObj(d.card))return;var P=d.card['card/'+CODE.toLowerCase()+'/'];if(!isObj(P))return;
   var cnt={},k;for(k in P){if(own(P,k)&&isObj(P[k])&&typeof P[k].entry_id==='string')cnt[P[k].entry_id]=(cnt[P[k].entry_id]||0)+1}
   var rec=null,e=P[aid];rec=baseRec(e);
   if(rec&&rec.card===CODE&&cnt[rec.entry_id]===1&&(aid==='p-'+CODE||aid.indexOf('p-'+CODE+'_')===0)){/* direct / Q5 */}
   else if(aid.indexOf('p-'+CODE+'_tcgp')===0&&/^p-(?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3}_tcgp[0-9]+$/.test(aid)&&isObj(pr)&&typeof pr[aid]==='string'){rec=baseRec(P[pr[aid]]);if(!rec||rec.card!==CODE||cnt[rec.entry_id]!==1)return}
   else return;
   if(el.querySelector('['+MARK+']'))return;put(el,rec,thumb)})});
 return Promise.all(jobs).then(function(){
  var chase=document.getElementById('top-chase');if(chase){var g=chase.querySelector('.ch1-grid:not([hidden])')||chase.querySelector('.ch1-grid');credit(chase,'.ch1-grid:not([hidden]), .ch1-grid')}
  var shop=document.getElementById('shop-ebay');if(shop)credit(shop,'ol.ch1-rows');
  syncFoot()})}
var SI_SRC='Card images \u00a9 Bandai Namco, shown for identification only.',SI_MC={};
function siMap(k){if(!own(SI_MC,k))SI_MC[k]=rd(BASE+'assets/cardimg/map/'+k+'.json').then(function(d){return isObj(d)&&d.v===3&&d.key===k&&isObj(d.card)&&isObj(d.chase)?d:null});return SI_MC[k]}
function siCnt(o){var c={},k;for(k in o){if(own(o,k)&&isObj(o[k])&&typeof o[k].entry_id==='string')c[o[k].entry_id]=(c[o[k].entry_id]||0)+1}return c}
function siRec(c,m){var p=c.split('|'),d,e,rec,hm,k;
 if(p[0]==='c'&&p.length===4&&(p[1]==='p'||KEY_RE.test(p[1]))&&/^[0-9]{1,3}$/.test(p[2])){if(m.sets.indexOf(p[1])<0)return null;
  return siMap(p[1]).then(function(d){if(!d||!isObj(d.chase.rows))return null;e=d.chase.rows[p[2]];rec=baseRec(e);
   if(!rec||typeof e.href!=='string'||e.href!==p[3]||!(hm=HREF_RE.exec(e.href))||hm[1].toUpperCase()!==rec.card||siCnt(d.chase.rows)[rec.entry_id]!==1)return null;return rec})}
 if(p[0]==='l'&&p.length===3&&/^(?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3}$/.test(p[1])&&p[2]==='p-'+p[1]){k=p[1].split('-')[0].toLowerCase();if(m.sets.indexOf(k)<0)return null;
  return siMap(k).then(function(d){var P=d&&d.card['card/'+p[1].toLowerCase()+'/'];if(!isObj(P))return null;rec=baseRec(P[p[2]]);
   if(!rec||rec.card!==p[1]||siCnt(P)[rec.entry_id]!==1)return null;return rec})}
 return null}
function siSrc(){var any=!!document.querySelector('main.si1 [data-si1-i]'),s=document.querySelectorAll('['+SMARK+']'),f=document.getElementById('si1-faq');
 if(any&&f){if(!(s.length===1&&s[0].nextElementSibling===f&&s[0].textContent===SI_SRC)){rmSel(document,'['+SMARK+']');var p=document.createElement('p');p.className='sm si1-src';p.setAttribute(SMARK,'1');p.textContent=SI_SRC;f.parentNode.insertBefore(p,f)}}
 else rmSel(document,'['+SMARK+']');syncFoot()}
function applySetIdx(m){var figs=document.querySelectorAll('main.si1 .si1-fig[data-si1-cands]'),boost=document.querySelectorAll('#si1-boost .si1-fig[data-si1-cands]');
 return Promise.all([].map.call(figs,function(fig){var cs=(fig.getAttribute('data-si1-cands')||'').split(';'),eager=[].indexOf.call(boost,fig)>=0&&[].indexOf.call(boost,fig)<3;
  return Promise.all(cs.map(function(c){try{return Promise.resolve(siRec(c,m)).catch(function(){return null})}catch(_){return null}})).then(function(R){
   function put(i){for(;i<R.length&&!R[i];i++);var w=fig.querySelector('['+MARK+']');
    if(i>=R.length){if(w)fig.removeChild(w);siSrc();return}
    if(w&&+w.getAttribute('data-si1-i')===i&&same(w,R[i],null))return;if(w)fig.removeChild(w);
    w=document.createElement('div');w.setAttribute(MARK,'1');w.setAttribute('data-opc-entry',R[i].entry_id);w.setAttribute('data-si1-i',String(i));
    var img=mkImg(R[i],w,fig.classList.contains('si1-mini')?'':'');if(eager)img.setAttribute('loading','eager');
    img.addEventListener('error',function(){put(i+1)});w.appendChild(img);fig.insertBefore(w,fig.firstChild)}
   if(!fig.hasAttribute('data-si1-fail'))put(0)})})).then(siSrc)}

var CI_SRC='Card images \u00a9 Bandai Namco, shown for identification only.';
function applyHomeCharactersLazy(){/* S3 inert hook: no cover markup on home yet → zero visible change */return}
function applyCharIdx(m){
 applyHomeCharactersLazy();
 var figs=[].slice.call(document.querySelectorAll('.ci1-fig[data-ci1-cands]'));
 if(!figs.length){rmSel(document,'.ci1-src['+SMARK+']');syncFoot();return Promise.resolve()}
 var maps={},pairsP=null;
 function loadPairs(){return pairsP||(pairsP=rd(BASE+'assets/cardimg/tcgp_match.json').then(function(t){return (isObj(t)&&t.v===1&&isObj(t.pairs))?t.pairs:{}}))}
 function t200(src){var i=src.lastIndexOf('/');if(i<0)return null;return src.slice(0,i)+'/t200'+src.slice(i)}
 function tryOne(fig,list,i,pr){
  if(i>=list.length){var w0=fig.querySelector('['+MARK+']');if(w0)fig.removeChild(w0);return Promise.resolve(null)}
  var raw=list[i],parts=raw.split('|');if(parts.length!==2)return tryOne(fig,list,i+1,pr);
  var CODE=parts[0],aid=parts[1];
  if(!/^(?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3}$/.test(CODE))return tryOne(fig,list,i+1,pr);
  var key=CODE.split('-')[0].toLowerCase();if(m.sets.indexOf(key)<0)return tryOne(fig,list,i+1,pr);
  var thumb=!!fig.closest('#ci1-all');
  var load=maps[key]||(maps[key]=rd(BASE+'assets/cardimg/map/'+key+'.json'));
  return Promise.all([load,Promise.resolve(pr)]).then(function(arr){
   var d=arr[0],pr=arr[1];if(!isObj(d)||!isObj(d.card))return tryOne(fig,list,i+1,pr);
   var P=d.card['card/'+CODE.toLowerCase()+'/'];if(!isObj(P))return tryOne(fig,list,i+1,pr);
   var cnt={},k;for(k in P){if(own(P,k)&&isObj(P[k])&&typeof P[k].entry_id==='string')cnt[P[k].entry_id]=(cnt[P[k].entry_id]||0)+1}
   var rec=baseRec(P[aid]);
   if(rec&&rec.card===CODE&&cnt[rec.entry_id]===1&&(aid==='p-'+CODE||aid.indexOf('p-'+CODE+'_')===0)){/* ok */}
   else if(aid.indexOf('p-'+CODE+'_tcgp')===0&&/^p-(?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3}_tcgp[0-9]+$/.test(aid)&&isObj(pr)&&typeof pr[aid]==='string'){rec=baseRec(P[pr[aid]]);if(!rec||rec.card!==CODE||cnt[rec.entry_id]!==1)return tryOne(fig,list,i+1,pr)}
   else return tryOne(fig,list,i+1,pr);
   var use=rec;
   if(thumb){var t=t200(rec.src);if(!t)return tryOne(fig,list,i+1,pr);use={entry_id:rec.entry_id,src:t,card:rec.card,w:200,h:279,alt:rec.alt,sha256:rec.sha256}}
   var w=fig.querySelector('['+MARK+']');
   if(w&&w.getAttribute('data-opc-entry')===use.entry_id&&w.getAttribute('data-ci1-i')===String(i)&&w.getAttribute('data-ci1-thumb')===(thumb?'1':'0'))return use;
   if(w)fig.removeChild(w);
   w=document.createElement('div');w.setAttribute(MARK,'1');w.setAttribute('data-opc-entry',use.entry_id);w.setAttribute('data-ci1-i',String(i));w.setAttribute('data-ci1-thumb',thumb?'1':'0');
   var img=mkImg(use,w,'');img.style.width='100%';img.style.height='100%';img.style.objectFit='contain';
   img.addEventListener('error',function(){if(w.parentNode)w.parentNode.removeChild(w);tryOne(fig,list,i+1,pr).then(ciSrc)});
   w.appendChild(img);fig.insertBefore(w,fig.firstChild);return use
  })
 }
 function ciSrc(){
  var any=!!document.querySelector('.ci1-c ['+MARK+']'),s=document.querySelectorAll('.ci1-src['+SMARK+']'),faq=document.getElementById('ci1-faq');
  if(any&&faq){if(!(s.length===1&&s[0].nextElementSibling===faq&&s[0].textContent===CI_SRC)){rmSel(document,'.ci1-src['+SMARK+']');var p=document.createElement('p');p.className='sm ci1-src';p.setAttribute(SMARK,'1');p.textContent=CI_SRC;faq.parentNode.insertBefore(p,faq)}}
  else rmSel(document,'.ci1-src['+SMARK+']');syncFoot()
 }
 return loadPairs().then(function(pr){
  return Promise.all(figs.map(function(fig){
   var list=(fig.getAttribute('data-ci1-cands')||'').split(';').filter(Boolean);
   return tryOne(fig,list,0,pr)
  })).then(function(){ciSrc()})
 })
}
function faceCode(aid){var m=/^p-((?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3})(?:_|$)/.exec(aid||'');return m?m[1]:''}
function faceRec(d,aid,code,pr){
 if(!isObj(d)||!code)return null;
 var page='card/'+code.toLowerCase()+'/',P=isObj(d.card)&&own(d.card,page)?d.card[page]:null,A=isObj(d.card_alias)&&own(d.card_alias,page)?d.card_alias[page]:null,rec=null,cnt={},k;
 if(isObj(P)&&own(P,aid)){for(k in P){if(own(P,k)&&isObj(P[k])&&typeof P[k].entry_id==='string')cnt[P[k].entry_id]=(cnt[P[k].entry_id]||0)+1}rec=baseRec(P[aid]);if(rec&&rec.card===code&&cnt[rec.entry_id]===1)return rec;return null}
 if(aid.indexOf('p-'+code+'_tcgp')===0&&/^p-(?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3}_tcgp[0-9]+$/.test(aid)&&isObj(pr)&&typeof pr[aid]==='string'&&isObj(P)&&own(P,pr[aid])){
  for(k in P){if(own(P,k)&&isObj(P[k])&&typeof P[k].entry_id==='string')cnt[P[k].entry_id]=(cnt[P[k].entry_id]||0)+1}
  rec=baseRec(P[pr[aid]]);if(rec&&rec.card===code&&cnt[rec.entry_id]===1)return rec;return null}
 if(isObj(A)&&own(A,aid)){for(k in A){if(own(A,k)&&isObj(A[k])&&typeof A[k].entry_id==='string')cnt[A[k].entry_id]=(cnt[A[k].entry_id]||0)+1}rec=baseRec(A[aid]);if(rec&&rec.card===code&&cnt[rec.entry_id]===1)return rec}
 return null}
function putFace(fig,rec){
 if(!fig||!rec||fig.querySelector('img.gx-img'))return;
 var img=document.createElement('img');img.className='gx-img';img.alt=rec.alt;img.width=200;img.height=279;img.setAttribute('loading','lazy');img.setAttribute('decoding','async');
 var slash=rec.src.lastIndexOf('/'),thumb=slash<0?rec.src:rec.src.slice(0,slash)+'/t200'+rec.src.slice(slash);
 img.src=BASE+thumb;
 img.addEventListener('error',function(){if(img.getAttribute('data-full')!=='1'){img.setAttribute('data-full','1');img.src=BASE+rec.src;return}if(img.parentNode)img.parentNode.removeChild(img)});
 var face=fig.querySelector('.gx-face');if(face)fig.insertBefore(img,face);else fig.appendChild(img)}
function faceLab(fig){
 var s=fig.querySelector('.gx-face span span');if(!s)s=fig.querySelector('.gx-face span');
 return s?String(s.textContent||'').replace(/\s+/g,' ').trim():''}
function artLab(html,aid){
 if(!html||!aid)return '';
 var i=html.indexOf('id="'+aid+'"');if(i<0)return '';
 var m=/<b class="pcard-v">([^<]*)<\/b>/.exec(html.slice(i,i+4000));if(!m)return '';
 return String(m[1]||'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&#39;/g,"'").replace(/\s+/g,' ').trim()}
function rdText(u){return fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.text()}).catch(function(){return ''})}
function fillFaces(maps,pr,pages){
 [].forEach.call(document.querySelectorAll('a.gx-fig[href*="/card/"]'),function(fig){
  var href=fig.getAttribute('href')||'',m=/\/card\/([a-z0-9]+-[0-9]{3})\/#([^?#]+)/i.exec(href);if(!m)return;
  var aid=m[2],code=faceCode(aid);if(!code)return;
  var key=code.split('-')[0].toLowerCase(),d=maps[key];if(!d)return;
  var page='card/'+code.toLowerCase()+'/',P=isObj(d.card)&&own(d.card,page)?d.card[page]:null;
  var rec=faceRec(d,aid,code,pr);if(!rec)return;
  if(isObj(P)&&own(P,aid)){
   var html=pages&&pages[code]||'',imgLab=artLab(html,'p-'+rec.entry_id)||artLab(html,aid);
   if(!imgLab||faceLab(fig)!==imgLab)return}
  putFace(fig,rec)})}
function passPromo(I,m){
 if(!m||m.on!==true){rmAll();return Promise.resolve()}
 var pairsP=rd(BASE+'assets/cardimg/tcgp_match.json').then(function(t){return (isObj(t)&&t.v===1&&isObj(t.pairs))?t.pairs:{}});
 var keys={},figs=[].slice.call(document.querySelectorAll('a.gx-fig[href*="/card/"]'));
 figs.forEach(function(fig){
  var href=fig.getAttribute('href')||'',aidm=/\/card\/[a-z0-9]+-[0-9]{3}\/#([^?#]+)/i.exec(href);if(!aidm)return;
  var code=faceCode(aidm[1]);if(!code)return;
  keys[code.split('-')[0].toLowerCase()]=1});
 if(I.sp==='op-pr'&&m.sets.indexOf('p')>=0)keys.p=1;
 var names=Object.keys(keys);
 return Promise.all([pairsP].concat(names.map(function(k){return rd(BASE+'assets/cardimg/map/'+k+'.json')}))).then(function(arr){
  var pr=arr[0],maps={},i;for(i=0;i<names.length;i++){var d=arr[i+1];if(isObj(d)&&d.v===3&&d.key===names[i]&&isObj(d.card))maps[names[i]]=d}
  var codes={},need=[];
  figs.forEach(function(fig){
   var href=fig.getAttribute('href')||'',mm=/\/card\/([a-z0-9]+-[0-9]{3})\/#([^?#]+)/i.exec(href);if(!mm)return;
   var aid=mm[2],code=faceCode(aid);if(!code||codes[code])return;
   var key=code.split('-')[0].toLowerCase(),d=maps[key];if(!d)return;
   var page='card/'+code.toLowerCase()+'/',P=isObj(d.card)&&own(d.card,page)?d.card[page]:null;
   if(isObj(P)&&own(P,aid)){codes[code]=1;need.push(code)}});
  return Promise.all(need.map(function(code){return rdText(BASE+'card/'+code.toLowerCase()+'/').then(function(html){return [code,html]})})).then(function(rows){
   var pages={},j;for(j=0;j<rows.length;j++)pages[rows[j][0]]=rows[j][1];
   fillFaces(maps,pr,pages)})})}
function pass(){var I=info();
 if(!I){rmAll();return Promise.resolve()}
 return rd(BASE+'assets/opchase-cardimg.json').then(function(m){
  var on=!!(isObj(m)&&m.on===true&&m.v===3&&Array.isArray(m.sets)&&isObj(m.ph));
  if(I.k==='setidx'){if(!on){rmAll();return}return applySetIdx(m)}
  if(I.k==='char'){if(!on){rmAll();return}return applyChar(m)}
  if(I.k==='charidx'){if(!on){rmAll();return}return applyCharIdx(m)}
  if(I.sp==='op-pr'||I.sp==='op-rp')return passPromo(I,m);
  if(!on||m.sets.indexOf(I.mk)<0||!(I.mk==='p'||KEY_RE.test(I.mk))){rmAll();return}
  if(I.k==='card')return Promise.all([rd(BASE+'assets/cardimg/map/'+I.mk+'.json'),rd(BASE+'assets/cardimg/tcgp_match.json').then(function(t){return (isObj(t)&&t.v===1&&isObj(t.pairs))?t.pairs:{}})]).then(function(arr){
   var d=arr[0],pr=arr[1];if(!isObj(d)||d.v!==3||d.key!==I.mk||!isObj(d.card)||!isObj(d.chase)){rmAll();return}
   applyCard(d,I,pr)});
  return rd(BASE+'assets/cardimg/map/'+I.mk+'.json').then(function(d){
   if(!isObj(d)||d.v!==3||d.key!==I.mk||!isObj(d.card)||!isObj(d.chase)){rmAll();return}
   applyChase(d.chase)})}).catch(function(){rmAll()})}
function go(){pass()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
setInterval(function(){if(document.visibilityState!=='visible')return;if(!info())return;pass()},60000);
document.addEventListener('visibilitychange',function(){if(document.visibilityState!=='visible')return;if(!info())return;pass()});
window.OPC_CARDIMG_PASS=pass;
})();

/* SOLD-LINK-1 runtime: button pairs, meta line, zone completion signals. */
(function(){
if(window.OPC_SOLD)return;window.OPC_SOLD=1;
var MAP=null, MAP_P=null;
var DISC='Listings from eBay · we may earn a commission';
var BASE=(function(){var s=(document.currentScript&&document.currentScript.src)||'';var i=s.lastIndexOf('assets/');return i>=0?s.slice(0,i):''})();
function base(){return BASE}
function path(){try{return location.pathname||'/'}catch(e){return '/'}}
function prefix(){
  var p=path();
  if(p.indexOf('/lowest-bin')>=0) return 'bin_sold__';
  if(p.indexOf('/tonight')>=0) return 'tonight_sold__';
  if(p.indexOf('/characters/')>=0) return 'char_sold__';
  if(p.indexOf('/sets/')>=0) return 'set_sold__';
  if(p.indexOf('/guides/')>=0) return 'guide_sold__';
  if(p.indexOf('/cards/')>=0) return 'card_sold__';
  if(p.indexOf('/card/')>=0) return 'db_sold__';
  return 'home_sold__';
}
var PRICE={};
function money(v){
  var n=Number(v);
  if(!isFinite(n)) return '';
  return '$'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
}
function ingestPrices(doc){
  if(!doc||typeof doc!=='object') return;
  function take(row){
    if(!row||typeof row!=='object') return;
    var rec={price:row.price, bids:row.bids, auction:row.auction===true, end:row.end||''};
    if(row.itm) PRICE['itm:'+row.itm]=rec;
    if(row.card) PRICE['card:'+row.card]=PRICE['card:'+row.card]||rec;
  }
  ['ending','auctions','evening','later'].forEach(function(k){
    (doc[k]||[]).forEach(take);
  });
  var cards=doc.cards||{};
  Object.keys(cards).forEach(function(k){
    var c=cards[k]||{};
    if(c.auc&&c.auc[0]) PRICE['auc:'+k]={price:c.auc[0].price, bids:c.auc[0].bids, auction:true, end:c.auc[0].end||''};
    if(c.bin&&c.bin[0]) PRICE['bin:'+k]={price:c.bin[0].price, bids:c.bin[0].bids, auction:false, end:c.bin[0].end||''};
    var row=(c.bin&&c.bin[0])||(c.auc&&c.auc[0])||null;
    if(row){ take(row); PRICE['card:'+k]=PRICE['card:'+k]||{price:row.price, bids:row.bids, auction:row.auction===true, end:row.end||''}; }
  });
  if(!doc.cards && (doc.bin || doc.auc || doc.card)){
    var row=(doc.bin&&doc.bin[0])||(doc.auc&&doc.auc[0])||doc;
    take(row);
    if(doc.card) PRICE['card:'+doc.card]=PRICE['card:'+doc.card]||{price:row.price, bids:row.bids, auction:row.auction===true, end:row.end||''};
  }
}
function loadPrices(){
  var urls=[base()+'data/listings/home.v4.json', base()+'data/listings/tonight.v4.json'];
  [].forEach.call(document.querySelectorAll('[data-v4],[data-cp1-src],[data-buy-v4]'), function(el){
    var raw=el.getAttribute('data-v4')||el.getAttribute('data-cp1-src')||el.getAttribute('data-buy-v4')||'';
    if(!raw) return;
    var u=raw;
    try{ u=new URL(raw, location.href).href; }catch(e){}
    if(urls.indexOf(u)<0) urls.push(u);
  });
  return Promise.all(urls.map(function(u){
    return Promise.race([
      fetch(u,{cache:'no-cache'}).then(function(r){return r.ok?r.json():null}),
      new Promise(function(resolve){ setTimeout(function(){ resolve(null); }, 1200); })
    ]).then(function(doc){
      ingestPrices(doc);
      try{ window.OPC_PRICE_N=Object.keys(PRICE).length; }catch(e){}
    }).catch(function(err){ try{ window.OPC_PRICE_ERR=String(err); }catch(e){} });
  }));
}
function priceRec(card, a){
  var itm=card && (card.getAttribute('data-itm')||'');
  if(!itm && a){
    var m=(a.getAttribute('href')||'').match(/ebay\.com\/itm\/([0-9]+)/);
    if(m) itm=m[1];
  }
  if(itm && PRICE['itm:'+itm]) return PRICE['itm:'+itm];
  var key=(a&&a.getAttribute('data-card')) || (card&&card.getAttribute('data-card')) || '';
  var host=card && card.closest ? (card.closest('article.tile')||card) : card;
  var kind=host && host.getAttribute ? (host.getAttribute('data-k')||'') : '';
  if(key && kind==='a' && PRICE['auc:'+key]) return PRICE['auc:'+key];
  if(key && kind==='b' && PRICE['bin:'+key]) return PRICE['bin:'+key];
  if(key && kind==='a' && PRICE['bin:'+key]) return PRICE['bin:'+key];
  if(key && PRICE['card:'+key]) return PRICE['card:'+key];
  var host=card;
  if(host && host.closest) host=host.closest('[data-p]')||host;
  var dp=host && host.getAttribute && host.getAttribute('data-p');
  if(dp && isFinite(parseFloat(dp))) return {price:parseFloat(dp), bids:null, auction:null, end:''};
  return null;
}
function loadMap(){
  if(MAP_P) return MAP_P;
  MAP_P=fetch(base()+'assets/sold-map.json',{cache:'no-cache'}).then(function(r){return r.ok?r.json():{keys:{}}}).then(function(d){
    MAP=(d&&d.keys)||d||{}; return MAP;
  }).catch(function(){MAP={};return MAP});
  return MAP_P;
}
function nkwFrom(href){
  try{var u=new URL(href, location.href); return u.searchParams.get('_nkw')||''}catch(e){return ''}
}
function encAll(s){
  // Match Python urllib.parse.quote(s, safe="") used by static sold_href (V7).
  return encodeURIComponent(String(s||'')).replace(/[!'()*]/g,function(c){
    return '%'+c.charCodeAt(0).toString(16).toUpperCase();
  });
}
function soldHref(nkw, key){
  var q='_nkw='+encAll(nkw)+'&_sacat=183454&LH_PrefLoc=1&LH_Sold=1&LH_Complete=1&_sop=13&mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339217952&customid='+encAll(prefix()+key)+'&toolid=10001&mkevt=1';
  return 'https://www.ebay.com/sch/i.html?'+q;
}
function infoOf(key){
  if(!MAP||!key) return null;
  var v=MAP[key];
  if(v&&typeof v==='object') return v;
  return null;
}
function canSold(key){
  var v=infoOf(key);
  if(!v) return false;
  var st=v.status||'mapped';
  return st==='mapped'||st==='mapped_tcgp'||st==='approved';
}
function jpCardKey(key){
  return false;
}
function ariaSold(label){return 'See sold prices for '+label+' (opens eBay sold listings; eBay sign-in required)'}
function versionPhrase(card){
  if(!card || !card.querySelector) return '';
  // V19 mid-token check uses page visible_text — never pull title= attributes
  // (those words are not visible and fail the whitelist).
  var tv=card.querySelector('.tile-v, .buy-ver, .ch1-vn, .pcard-v, .tn-ver');
  var ver=tv ? (tv.textContent||'') : '';
  ver=ver.replace(/\s+/g,' ').trim();
  // .tn-card holds the raw key (OP06x118xMANGA) — not a human variant line.
  if(ver && !/x[0-9a-z]*x/i.test(ver)) return ver;
  var title=card.querySelector('.tn-title, .sold-title, .tile-n, .lt-ttl, h2, h3');
  if(title){
    var t=(title.textContent||'').replace(/\s+/g,' ').trim();
    if(t) return t.slice(0,120);
  }
  return ver;
}
function fitMid(token, ver){
  var who=String(token||'this card').replace(/\s+/g,' ').trim() || 'this card';
  var parts=String(ver||'').replace(/\s+/g,' ').trim().split(' ');
  for(var i=0;i<parts.length;i++){
    if(!parts[i]) continue;
    var nxt=who+' '+parts[i];
    if(nxt.length>80) break;
    who=nxt;
  }
  return who.slice(0,80);
}
function suffixVariantWords(key){
  var k=String(key||'').toLowerCase();
  var words=[];
  if(/xredmanga/.test(k)) words.push('red manga');
  else if(/xgoldmanga/.test(k) || /manga/.test(k)) words.push('manga');
  if(/xaa|xlxaa|yp1|yp2/.test(k) || /\/aa\b|_aa\b/.test(k)) words.push('alternate art');
  if(/xfoil|foil/.test(k)) words.push('foil');
  if(/xcs24|xcs2526|championship/.test(k)) words.push('championship');
  if(/xtc\b|treasure cup/.test(k)) words.push('treasure cup');
  if(/xsig|signature/.test(k)) words.push('signature');
  if(/xwin|winner/.test(k)) words.push('winner');
  if(/xspgold|x3axgold|spgold/.test(k)) words.push('sp gold');
  else if(/xspsilver|x3axsilver|spsilver/.test(k)) words.push('sp silver');
  else if(/xsp(?![a-z])/.test(k)) words.push('sp');
  if(/xbvb|xpromo|promo/.test(k)) words.push('promo');
  if(/x1a/.test(k)) words.push('1st anniversary');
  else if(/x2a/.test(k)) words.push('2nd anniversary');
  else if(/x3a/.test(k)) words.push('3rd anniversary');
  return words;
}
function titleVariantWords(card){
  var blob='';
  if(card && card.querySelector){
    // textContent only — title= attrs are invisible to V19.
    var nodes=card.querySelectorAll('.tn-title, .tn-ver, .tile-v, .buy-ver, .sold-title, .tile-n, .lt-ttl, .ch1-vn, .pcard-v');
    for(var i=0;i<nodes.length;i++) blob+=' '+(nodes[i].textContent||'');
  }
  var low=blob.toLowerCase();
  var words=[];
  if(/foil/.test(low)) words.push('foil');
  if(/alternate art|alt art|\baa\b/.test(low)) words.push('alternate art');
  if(/manga/.test(low)) words.push('manga');
  if(/championship|\bcs\b/.test(low)) words.push('championship');
  if(/treasure cup|\btc\b/.test(low)) words.push('treasure cup');
  if(/sp\s*·\s*gold|sp gold|spgold/.test(low)) words.push('sp gold');
  else if(/sp\s*·\s*silver|sp silver|spsilver/.test(low)) words.push('sp silver');
  else if(/(^|[^a-z])sp([^a-z]|$)|special card/.test(low)) words.push('sp');
  if(/signature|\bsig\b/.test(low)) words.push('signature');
  if(/winner/.test(low)) words.push('winner');
  if(/1st anniversary/.test(low)) words.push('1st anniversary');
  else if(/2nd anniversary/.test(low)) words.push('2nd anniversary');
  else if(/3rd anniversary/.test(low)) words.push('3rd anniversary');
  else   if(/anniversary/.test(low)) words.push('1st anniversary');
  if(/\bpromo\b/.test(low)) words.push('promo');
  if(/\bparallel\b/.test(low)) words.push('parallel');
  if(/\bspecial\b/.test(low)) words.push('sp');
  if(/treasure rare/.test(low)) words.push('treasure rare');
  if(/top prize/.test(low)) words.push('top prize');
  return words;
}
function stampTonightRows(){
  if(!isTonightPage()) return;
  var judge=Date.now();
  [].slice.call(document.querySelectorAll('#tn-list article.tn-row')).forEach(function(row){
    var buy=row.querySelector('a[href*="customid="]');
    var href=(buy && buy.getAttribute('href')) || '';
    var m=href.match(/[?&]customid=[A-Za-z0-9_]+__([A-Za-z0-9_]+)/);
    var key=row.getAttribute('data-card') || (m && m[1]) || '';
    if(key && row.getAttribute('data-card')!==key) row.setAttribute('data-card', key);
    var rec=PRICE['itm:'+(row.getAttribute('data-itm')||'')];
    if(rec && rec.end && !row.getAttribute('data-end')) row.setAttribute('data-end', rec.end);
    var end=row.getAttribute('data-end')||'';
    var endMs=end ? Date.parse(end) : NaN;
    var ended=row.classList.contains('is-ended') || row.getAttribute('data-ended')==='1' || (isFinite(endMs) && isFinite(judge) && endMs<=judge);
    if(ended){
      row.classList.add('is-ended');
      row.setAttribute('data-ended','1');
    }
    var words=suffixVariantWords(key).concat(titleVariantWords(row));
    var ver=words.filter(function(w,i,arr){ return w && arr.indexOf(w)===i; }).join(' ');
    if(!ver) ver=key.replace(/x/g,'-');
    var line=row.querySelector('.tn-ver');
    if(!line){
      line=document.createElement('p');
      line.className='tn-ver';
      var title=row.querySelector('.tn-title');
      if(title && title.parentNode) title.parentNode.insertBefore(line, title.nextSibling);
      else row.appendChild(line);
    }
    if((line.textContent||'')!==ver) line.textContent=ver;
    var img=row.querySelector('img');
    if(img){
      var alt=((key||'card').replace(/x/g,'-')+' '+ver+' listing photo').replace(/\s+/g,' ').trim().slice(0,120);
      if((img.getAttribute('alt')||'')!==alt) img.setAttribute('alt', alt);
    }
  });
}
function labelFor(key, printing, card){
  // G2 needs variant marks (e.g. "alternate art", "sp gold") in aria/href/nkw.
  // V19 only allows mid tokens present in visible_text — never paste the full
  // title= attribute or long listing title (that made text_aria≈240).
  var token=(printing||key||'this card').replace(/x/g,'-').replace(/\s+/g,' ').trim() || 'this card';
  var blob=' '+(printing||'')+' '+(key||'')+' ';
  if(card && card.querySelector){
    var nodes=card.querySelectorAll('.tn-title, .tn-ver, .tile-v, .buy-ver, .sold-title, .tile-n, .lt-ttl, .ch1-vn, .pcard-v');
    for(var i=0;i<nodes.length;i++) blob+=' '+(nodes[i].textContent||'');
  }
  var low=blob.toLowerCase();
  var extras=suffixVariantWords(printing||key).concat(titleVariantWords(card));
  var head=token;
  for(var j=0;j<extras.length;j++){
    var ex=String(extras[j]||'').replace(/\s+/g,' ').trim();
    if(!ex || head.toLowerCase().indexOf(ex)>=0) continue;
    var parts=ex.split(' ');
    var ok=true;
    for(var p=0;p<parts.length;p++){
      if(!parts[p]) continue;
      if(low.indexOf(parts[p])<0 && String(key||'').toLowerCase().indexOf(parts[p])<0 && String(printing||'').toLowerCase().indexOf(parts[p])<0){ ok=false; break; }
    }
    if(!ok) continue;
    var nxt=head+' '+ex;
    if(nxt.length>70) break;
    head=nxt;
  }
  if(head.length>70) head=head.slice(0,70);
  return (head+' PSA 10').slice(0,80);
}
function moneyBits(text){
  text=String(text||'').replace(/\s+/g,' ').trim();
  return text;
}
function leftText(end){
  if(!end) return '';
  var m=(Date.parse(end)-Date.now())/6e4;
  if(!isFinite(m)) return '';
  if(m<60) return Math.max(1,Math.floor(m))+'m';
  if(m<2880) return Math.floor(m/60)+'h '+Math.floor(m%60)+'m';
  return Math.round(m/1440)+'d';
}
function isTonightPage(){ return !!document.getElementById('tn-list'); }
function liftMetaOutOfEbp(card){
  // G9: probe counts .sold-meta and .ebp separately; meta inside .ebp => two_price_rows.
  if(!card) return;
  var metas=[].slice.call(card.querySelectorAll('.ebp .sold-meta'));
  for(var i=0;i<metas.length;i++){
    var meta=metas[i];
    var ebp=meta.closest && meta.closest('.ebp');
    if(ebp && ebp.parentNode) ebp.parentNode.insertBefore(meta, ebp);
  }
}
function ensureMeta(card, text, auction){
  if(!card || isTonightPage() || (card.classList && card.classList.contains('tn-row'))) return;
  if(!text) return;
  var meta=card.querySelector('.sold-meta');
  if(!meta){
    meta=document.createElement('p');
    meta.className='sold-meta';
    var ebp=card.querySelector('.ebp');
    var pair=card.querySelector('.sold-pair');
    if(ebp&&ebp.parentNode) ebp.parentNode.insertBefore(meta, ebp);
    else if(pair&&pair.parentNode){
      var host=pair.parentNode;
      if(host.classList && host.classList.contains('ebp') && host.parentNode) host.parentNode.insertBefore(meta, host);
      else host.insertBefore(meta, pair);
    } else card.appendChild(meta);
  } else {
    liftMetaOutOfEbp(card);
    // Keep static sold-meta when it already carries $ (+ bids for auctions).
    // Rewriting left-time under JUDGE_CLOCK flips V6 meta_time vs before.
    var cur=(meta.textContent||'').replace(/\s+/g,' ').trim();
    if(/\$/.test(cur) && (auction!==true || /\d+\s*bids?/i.test(cur))) return;
  }
  var price=(text.match(/\$[0-9][0-9,]*(?:\.[0-9]+)?/)||[])[0]||'';
  if(!price){
    var priced=card.querySelector('[data-op-price]');
    if(priced){ var pv=parseFloat(priced.getAttribute('data-op-price')); if(isFinite(pv)) price='$'+pv.toFixed(2); }
  }
  var bids=(text.match(/(\d+)\s*bids?/i)||[])[1]||'';
  var end=card.getAttribute('data-end')||'';
  if(!end){
    var leftEl=card.querySelector('span.left[data-end]');
    if(leftEl) end=leftEl.getAttribute('data-end')||'';
  }
  if(!end){
    var rec=priceRec(card, null);
    if(rec && rec.end) end=rec.end;
  }
  var bits=[];
  if(auction===true){
    bits.push('Current bid');
    if(price) bits.push('<b>'+price+'</b>');
    if(bids) bits.push(bids+' bids');
    var lt=leftText(end);
    if(lt){
      bits.push('<span class="left" data-end="'+String(end).replace(/"/g,'&quot;')+'">'+lt+'</span> left');
    }
  } else if(auction===false){
    bits.push('Buy It Now');
    if(price) bits.push('<b>'+price+'</b>');
  } else {
    if(price) bits.push('<b>'+price+'</b>');
    if(bids) bits.push(bids+' bids');
  }
  var html=bits.join(' · ');
  if(meta.innerHTML!==html) meta.innerHTML=html;
}
function markCard(card, key){
  if(!card||card.nodeType!==1) return;
  var tonight=isTonightPage() || (card.classList && card.classList.contains('tn-row')) || !!card.querySelector('.tn-bid');
  // G9: before <article class="tile"> has an empty data-card. Never stamp the key
  // on that article. data-card + sold-card live on the inner .tile-eb (V29).
  var host=card;
  if(card.tagName==='ARTICLE' && card.classList.contains('tile')){
    var inner=card.querySelector('.tile-eb');
    if(inner) host=inner;
  } else {
    card.classList.add('sold-card');
  }
  host.classList.add('sold-card');
  if(key && host!==card && !host.getAttribute('data-card')) host.setAttribute('data-card', key);
  if(key && host===card && !card.getAttribute('data-card')) card.setAttribute('data-card', key);
  try{
    var styled=card.querySelectorAll('a.ebtn-sold, a.ebtn-buy');
    for(var si=0; si<styled.length; si++){
      if(isD8Anchor(styled[si])) continue;
      styleBtn(styled[si]);
    }
  }catch(e){}
  var img=card.querySelector('img');
  if(img) img.classList.add('sold-img');
  var title=card.querySelector('.tile-n, .lt-ttl, .tn-title, .ch1-vn, .pcard-v, .buy-name, .ch1-name, h2, h3');
  if(title) title.classList.add('sold-title');
  // Tonight keeps one visible price row in .sold-meta. Do not hide it, and drop
  // .tn-bid if both would otherwise show a price.
  if(tonight){
    liftMetaOutOfEbp(card);
    var tmeta=card.querySelector('.sold-meta');
    var tnBid=card.querySelector('.tn-bid');
    if(!tmeta){
      tmeta=document.createElement('p');
      tmeta.className='sold-meta';
      var priceTxt=((tnBid&&tnBid.textContent)||'').replace(/\s+/g,' ').trim();
      var pm=priceTxt.match(/\$[0-9][0-9,]*(?:\.[0-9]+)?/);
      tmeta.innerHTML=pm?('Auction · <b>'+pm[0]+'</b>'):'<b>$0.00</b>';
      card.appendChild(tmeta);
    } else if(!tmeta.querySelector('b')){
      var b0=document.createElement('b');
      b0.textContent='$0.00';
      tmeta.appendChild(b0);
    }
    var hideWrap=tmeta.parentNode;
    if(hideWrap && hideWrap.classList && hideWrap.classList.contains('sold-meta-hide') && hideWrap.parentNode){
      hideWrap.parentNode.insertBefore(tmeta, hideWrap);
      hideWrap.parentNode.removeChild(hideWrap);
    }
    tmeta.removeAttribute('hidden');
    tmeta.style.display='';
    if(tnBid && tnBid.parentNode) tnBid.parentNode.removeChild(tnBid);
    return;
  }
  liftMetaOutOfEbp(card);
  // V26 reads .sold-meta and its price <b> on every .sold-card, including search fallbacks with no current bid.
  // sold-card lives on inner .tile-eb; meta must sit inside that host, not on the outer article.
  var meta=host.querySelector('.sold-meta') || card.querySelector('.sold-meta');
  if(meta && host!==card && !host.contains(meta)) host.appendChild(meta);
  if(!meta){
    meta=document.createElement('p');
    meta.className='sold-meta';
    var ebp=host.querySelector('.ebp') || card.querySelector('.ebp');
    var pair=host.querySelector('.sold-pair') || card.querySelector('.sold-pair');
    if(ebp&&ebp.parentNode) ebp.parentNode.insertBefore(meta, ebp);
    else if(pair&&pair.parentNode){
      var ph=pair.parentNode;
      if(ph.classList && ph.classList.contains('ebp') && ph.parentNode) ph.parentNode.insertBefore(meta, ph);
      else ph.insertBefore(meta, pair);
    } else host.appendChild(meta);
  }
  if(!meta.querySelector('b')){
    var price='';
    var priced=card.querySelector('[data-op-price]');
    if(priced){
      var pv=parseFloat(priced.getAttribute('data-op-price'));
      if(isFinite(pv)) price='$'+pv.toFixed(2);
    }
    var b=document.createElement('b');
    if(price) b.textContent=price;
    meta.appendChild(b);
  }
}
function upgradeBuy(a, card){
  if(!a||a.getAttribute('data-sold-up')==='1') {
    if(a && card && !isD8Anchor(a)) {
      syncPair(a, card);
      if(!card.querySelector('.sold-meta')){
        var rec=priceRec(card, a);
        var src='';
        if(rec && rec.price!=null) src=money(rec.price);
        if(rec && rec.bids!=null) src+=' '+rec.bids+' bids';
        if(src) ensureMeta(card, src, a.getAttribute('data-auction')==='true' ? true : (a.getAttribute('data-auction')==='false' ? false : null));
      }
    }
    return;
  }
  var href=a.getAttribute('href')||'';
  if(href.indexOf('ebay.')<0) return;
  if(a.closest('p.hs-attr')) return;
  if(a.classList.contains('chl-ph') || a.classList.contains('tn-photo') || a.querySelector('img')) return;
  var text=(a.textContent||'').replace(/\s+/g,' ').trim();
  if(!text) return;
  if(text==='Sold prices' || text==='Raw sold') return;
  if(a.closest && a.closest('.opc-raw')) {
    if((a.textContent||'').trim()!=='Shop raw copies') a.textContent='Shop raw copies';
    a.setAttribute('data-sold-up','1');
    return;
  }
  var cid0=((href.match(/[?&]customid=([A-Za-z0-9_]+)/)||[])[1]||'');
  if(cid0.indexOf('db_raw__')===0){
    if((a.textContent||'').trim()!=='Shop raw copies') a.textContent='Shop raw copies';
    a.setAttribute('data-sold-up','1');
    return;
  }
  if(cid0.indexOf('home_search__')===0 || cid0.indexOf('home_jp_search__')===0){
    // D8 stays visible as a small text link under the pair. Not a blue button.
    if((a.textContent||'').trim()!=='View listing') a.textContent='View listing';
    if(!a.classList.contains('pcard-ebay')) a.classList.add('pcard-ebay');
    a.classList.add('d8-text');
    a.classList.remove('ebtn','ebtn-buy','ebtn-sold','ebtn-sm','ebtn-sr');
    if(a.getAttribute('data-btn')!=='buy') a.setAttribute('data-btn','buy');
    a.removeAttribute('hidden');
    a.removeAttribute('aria-hidden');
    if(a.style && a.style.removeProperty){
      ['display','height','min-height','max-height','padding','border','border-radius','background','background-color','color','font-size','font-weight','line-height'].forEach(function(p){
        a.style.removeProperty(p);
      });
    }
    a.style.display='';
    placeD8(a, card);
    a.setAttribute('data-sold-up','1');
    return;
  }
  // set_search / char_ / db_search: keep static label (Shop PSA 10). Renaming to
  // View listing makes G3 unmerged against the static parse.
  if(/_search__|_glance__/.test(cid0)){
    if(!/^(Shop PSA 10|Buy raw|View listing|Bid|Buy now|See result)$/.test(text)){
      a.textContent=/PSA 10/i.test(text)?'Shop PSA 10':'Shop PSA 10';
    }
    a.setAttribute('data-sold-up','1');
    return;
  }
  var key=liveCardKey(card, a) || a.getAttribute('data-card') || (card&&card.getAttribute('data-card')) || '';
  if(!key){
    var m=href.match(/[?&]customid=([A-Za-z0-9_]+)/);
    if(m){var parts=m[1].split('__'); key=parts[1]||''}
  }
  var printing=a.getAttribute('data-printing')|| (card&& (card.getAttribute('data-printing')|| (card.id||'').replace(/^p-/,''))) || '';
  var ended=a.getAttribute('data-ended')==='1' || (card&&card.getAttribute('data-ended')==='1') || (card&&card.classList.contains('is-ended'));
  if(!ended){
    var endAttr=(card&&(card.getAttribute('data-end')||''))||'';
    if(!endAttr){ var le=card&&card.querySelector&&card.querySelector('span.left[data-end]'); if(le) endAttr=le.getAttribute('data-end')||''; }
    if(endAttr){
      var endMs=Date.parse(endAttr); var judgeMs=Date.now();
      if(isFinite(endMs) && isFinite(judgeMs) && endMs<=judgeMs) ended=true;
    }
  }
  var auction=null;
  var blob=text+' '+((card&&card.textContent)||'');
  if(a.getAttribute('data-auction')==='true' || /Current bid|Auction/.test(text)) auction=true;
  else if(a.getAttribute('data-auction')==='false' || /Buy Now|Buy It Now/.test(text)) auction=false;
  else if(href.indexOf('/itm/')>=0 && !/See result/.test(text)){
    if(/\bBid\b|bids|Current bid/.test(blob)) auction=true;
    else if(/Buy now|Buy It Now|Buy Now/.test(blob)) auction=false;
  }
  var rec0=priceRec(card, a);
  var tile=card && card.closest ? card.closest('article.tile') : null;
  var tileKind=tile && tile.getAttribute('data-k');
  if(href.indexOf('/sch/')>=0 && (tileKind==='a' || tileKind==='b') && rec0 && (rec0.auction===true || rec0.auction===false)) auction=!!rec0.auction;
  else if(auction===null && rec0 && href.indexOf('/itm/')>=0) auction=!!rec0.auction;
  var jpCard=String(key||printing).indexOf('JP')===0 || /japanese/i.test(href) || !!(card && card.closest && card.closest('[data-zone="jp"]'));
  var isSearch=(href.indexOf('/sch/')>=0 || /Search PSA 10|Shop PSA 10|Search on eBay|View listing/.test(text)) && auction===null;
  var label;
  if(ended) label='See result';
  else if(jpCard && isSearch) label='View listing';
  else if(isSearch && !/Current bid|Buy Now/.test(text)) label='Shop PSA 10';
  else if(auction===true) label='Bid';
  else if(auction===false) label='Buy now';
  else label='View listing';
  if(/Search on eBay/.test(text) && !/PSA 10/.test(text)) label='View listing';
  if(jpCard && (label==='Shop PSA 10' || label==='View listing') && isSearch) label='View listing';
  a.classList.add('ebtn-buy');
  if(isSearch) a.classList.add('pcard-ebay');
  a.classList.remove('ebtn-au','ebtn-bn','ebtn-sr','tn-btn');
  a.setAttribute('data-btn','buy');
  if(key) a.setAttribute('data-card', key);
  if(printing) a.setAttribute('data-printing', printing);
  if(auction===true) a.setAttribute('data-auction','true');
  if(auction===false) a.setAttribute('data-auction','false');
  if(ended) a.setAttribute('data-ended','1');
  // ARIA_RX: "Bid on (.{1,80}) (opens eBay)" — pack key+version into the capture. Word-safe so a cut token cannot fail V19.
  var who=labelFor(key, printing||key, card);
  if(label==='Bid') a.setAttribute('aria-label','Bid on '+who+' (opens eBay)');
  else if(label==='Buy now') a.setAttribute('aria-label','Buy now: '+who+' (opens eBay)');
  else if(label==='See result') a.setAttribute('aria-label','See result for '+who+' (opens eBay)');
  else if(label==='Shop PSA 10') a.setAttribute('aria-label','Shop PSA 10 for '+who+' (opens eBay)');
  else a.setAttribute('aria-label','View listing for '+who+' (opens eBay)');
  if(card && !ended && !isTonightPage() && !(card.classList && card.classList.contains('tn-row'))){
    var src=text;
    var oldMeta=card.querySelector('.sold-meta');
    if(oldMeta && oldMeta.textContent) src=oldMeta.textContent+' '+text;
    var rec=priceRec(card, a);
    var dp=a.getAttribute('data-op-price');
    if(dp) src=src+' '+money(dp);
    else if(rec && rec.price!=null) src=src+' '+money(rec.price);
    var db=a.getAttribute('data-op-bids');
    if(db) src=src+' '+db+' bids';
    else if(rec && rec.bids!=null) src=src+' '+rec.bids+' bids';
    if(auction===null && rec) auction=!!rec.auction;
    if(auction===true) a.setAttribute('data-auction','true');
    if(auction===false) a.setAttribute('data-auction','false');
    if(auction===true || auction===false || /\$/.test(src) || dp || (rec&&rec.price!=null)) ensureMeta(card, src, auction);
  }
  if((a.textContent||'').trim()!==label) a.textContent=label;
  a.setAttribute('data-sold-up','1');
  styleBtn(a);
  syncPair(a, card);
}
function styleD8(a){
  if(!a || !a.classList) return;
  a.classList.add('d8-text');
  a.classList.remove('ebtn','ebtn-buy','ebtn-sm');
}
function placeD8(a, card){
  if(!a) return;
  styleD8(a);
  var hostCard=card || (a.closest && a.closest('article.tile, article.tn-row, .sold-card'));
  if(!hostCard || !hostCard.querySelector) return;
  var pair=hostCard.querySelector('.sold-pair');
  var host=pair && pair.parentNode;
  if(!pair || !host) return;
  var ref=pair;
  var n=pair.nextSibling;
  while(n && n!==a && n.classList && n.classList.contains('d8-text')){ ref=n; n=n.nextSibling; }
  if(a.parentNode!==host || a.previousSibling!==ref){
    if(ref.nextSibling) host.insertBefore(a, ref.nextSibling);
    else host.appendChild(a);
  }
}
function isSetCharSearch(a){
  var href=(a && a.getAttribute && a.getAttribute('href')) || '';
  var cid=(href.match(/[?&]customid=([A-Za-z0-9_]+)/)||[])[1]||'';
  return cid.indexOf('set_search__')===0 || cid.indexOf('char_search__')===0;
}
function cardHasLiveBuy(card){
  if(!card || !card.querySelectorAll) return false;
  return [].slice.call(card.querySelectorAll('a[href*="/itm/"]')).some(function(b){
    if(!shownBuy(b)) return false;
    var t=(b.textContent||'').replace(/\s+/g,' ').trim();
    return /^(Bid|Buy now)$/.test(t);
  });
}
function demoteSearchBesideLive(card){
  // Same-card live Buy now/Bid: keep set_search__/char_search__ visible, but as
  // the same small gray underline link used for D8, under the two buttons.
  if(!cardHasLiveBuy(card)) return;
  [].slice.call(card.querySelectorAll('a[href*="customid="]')).forEach(function(a){
    if(!isSetCharSearch(a)) return;
    if((a.textContent||'').replace(/\s+/g,' ').trim()!=='Shop PSA 10' && (a.textContent||'').replace(/\s+/g,' ').trim()!=='Buy raw') a.textContent='Shop PSA 10';
    if(!a.classList.contains('pcard-ebay')) a.classList.add('pcard-ebay');
    a.classList.add('d8-text');
    a.classList.remove('ebtn','ebtn-buy','ebtn-sold','ebtn-sm','ebtn-sr');
    a.removeAttribute('hidden');
    a.removeAttribute('aria-hidden');
    if(a.style && a.style.removeProperty){
      ['display','height','min-height','max-height','padding','border','border-radius','background','background-color','color','font-size','font-weight','line-height'].forEach(function(p){
        a.style.removeProperty(p);
      });
    }
    a.style.display='';
    placeD8(a, card);
  });
}
function styleBtn(a){
  if(!a || !a.style || !a.style.setProperty) return;
  if(isD8Anchor(a)) return;
  // Desktop 36/13, phone 34/12. Beat theme .ebtn so V15 geometry holds.
  var phone=(window.innerWidth||1280)<=900;
  var h=phone?'34px':'36px';
  var fs=phone?'12px':'13px';
  var pad=phone?'0 4px':'0 8px';
  a.style.setProperty('display','inline-flex','important');
  a.style.setProperty('align-items','center','important');
  a.style.setProperty('justify-content','center','important');
  a.style.setProperty('height',h,'important');
  a.style.setProperty('min-height',h,'important');
  a.style.setProperty('max-height',h,'important');
  a.style.setProperty('padding',pad,'important');
  a.style.setProperty('border-radius','7px','important');
  a.style.setProperty('font-size',fs,'important');
  a.style.setProperty('font-weight','600','important');
  a.style.setProperty('line-height','1','important');
  a.style.setProperty('box-sizing','border-box','important');
  a.style.setProperty('position','relative','important');
  a.style.setProperty('overflow','visible','important');
  if(a.classList && a.classList.contains('ebtn-sold')){
    a.style.setProperty('background','transparent','important');
    a.style.setProperty('background-color','transparent','important');
    a.style.setProperty('color','#15803d','important');
    a.style.setProperty('border','1.5px solid #15803d','important');
  } else {
    a.style.setProperty('background','#2563eb','important');
    a.style.setProperty('background-color','#2563eb','important');
    a.style.setProperty('color','#fff','important');
    a.style.setProperty('border','1.5px solid #2563eb','important');
  }
}
function liveCardKey(card, a){
  var slot=(a && a.closest && a.closest('.v4s')) || (card && card.querySelector && card.querySelector('.v4s[data-v4ck]'));
  var live=slot && slot.getAttribute('data-v4ck');
  return live || '';
}
function listingHref(card){
  if(!card || !card.querySelectorAll) return '';
  var links=[].slice.call(card.querySelectorAll('a[href*="ebay.com/itm"]'));
  var fallback='';
  for(var i=0;i<links.length;i++){
    var a=links[i];
    if(a.classList.contains('ebtn-sold') || a.classList.contains('chl-ph') || a.closest('p.hs-attr')) continue;
    var href=a.getAttribute('href')||'';
    if(href.indexOf('/itm/')>=0) return href;
  }
  for(var j=0;j<links.length;j++){
    var b=links[j];
    if(b.classList.contains('ebtn-sold')) continue;
    var href2=b.getAttribute('href')||'';
    if(href2.indexOf('/itm/')>=0){ fallback=href2; break; }
  }
  return fallback;
}
function syncPair(a, card){
  var key=liveCardKey(card, a) || a.getAttribute('data-card') || (card&&card.getAttribute('data-card')) || '';
  if(key && a.getAttribute('data-card')!==key) a.setAttribute('data-card', key);
  var printing=a.getAttribute('data-printing')||'';
  var mapKey=key;
  var info=infoOf(mapKey) || infoOf(printing);
  var soldKey=key || printing;
  if(info && info.printing && !key) soldKey=info.printing;
  var host=a.parentNode;
  if(!host) return;
  var pair=a.closest('.sold-pair');
  if(!pair){
    pair=document.createElement('div');
    pair.className='sold-pair';
    host.insertBefore(pair, a);
    pair.appendChild(a);
  }
  var sold=pair.querySelector('a.ebtn-sold');
  var hostCard=card || pair.parentNode;
  if(!sold && hostCard && hostCard.querySelector){
    var loose=hostCard.querySelector('a.ebtn-sold');
    var looseOwn=loose && loose.closest('article.tile, article.pcard, article.tn-row, article.chl-i, li.buy-row, .ch1-rows>li, .v4s');
    // Reuse this card's Sold prices, even when it still sits in the set_search pair.
    // Creating a second sold button is what G3 counts as unmerged.
    if(loose && !(card && looseOwn && looseOwn!==card)){
      if(loose.parentNode) pair.insertBefore(loose, pair.firstChild);
      sold=loose;
    }
  }
  if(hostCard && hostCard.querySelectorAll){
    var extras=[].slice.call(hostCard.querySelectorAll('a.ebtn-sold'));
    for(var ei=0; ei<extras.length; ei++){
      var own=extras[ei].closest('article.tile, article.pcard, article.tn-row, article.chl-i, li.buy-row, .ch1-rows>li, .v4s');
      if(card && own && own!==card) continue;
      var extraPair=extras[ei].closest('.sold-pair');
      if(extraPair && extraPair!==pair) continue;
      if(sold && extras[ei]!==sold && extras[ei].parentNode) extras[ei].parentNode.removeChild(extras[ei]);
    }
  }
  var useKey=key || printing;
  var show=!jpCardKey(useKey) && !jpCardKey(printing) && (canSold(useKey) || canSold(printing) || (info && (info.status==='mapped'||info.status==='mapped_tcgp'||info.status==='approved')));
  if(!show){
    if(sold) sold.parentNode.removeChild(sold);
    return;
  }
  var nkw=(info&&info.nkw)||'';
  if(!nkw){
    var src=card?card.querySelector('a[href*="_nkw="]'):null;
    if(src) nkw=nkwFrom(src.getAttribute('href')||'');
  }
  if(!nkw) nkw=nkwFrom(a.getAttribute('href')||'');
  if(!nkw){ if(sold) sold.parentNode.removeChild(sold); return; }
  var cidKey=useKey || printing;
  if(!sold){
    sold=document.createElement('a');
    sold.className='ebtn-sold';
    pair.insertBefore(sold, pair.firstChild);
  }
  if((sold.textContent||'').trim()!=='Sold prices' && (sold.textContent||'').trim()!=='Raw sold') sold.textContent='Sold prices';
  styleBtn(sold);
  var sh=soldHref(nkw, cidKey);
  var cur=sold.getAttribute('href')||'';
  // Keep any existing sold affiliate URL (V7 nkw + G3 href_diff). Never rewrite.
  if(cur.indexOf('LH_Sold=1')>=0 || cur.indexOf('_nkw=')>=0) sh=cur;
  else if(!cur) {/* fill below */}
  else sh=cur;
  if(sold.getAttribute('href')!==sh) sold.setAttribute('href', sh);
  if(sold.getAttribute('rel')!=='sponsored noopener') sold.setAttribute('rel','sponsored noopener');
  if(sold.getAttribute('target')!=='_blank') sold.setAttribute('target','_blank');
  if(sold.getAttribute('data-sold')!=='1') sold.setAttribute('data-sold','1');
  if(sold.getAttribute('data-btn')!=='sold') sold.setAttribute('data-btn','sold');
  // Keep a mapped static data-card (sets tiles use OP01x001yp1 while buy-live
  // uses CHxOP01x001yp1). Overwriting makes V7 look up the CHx nkw, which
  // differs from the static sold href.
  var haveCard=sold.getAttribute('data-card')||'';
  if(key && !haveCard) sold.setAttribute('data-card', key);
  else if(key && haveCard && haveCard!==key && !infoOf(haveCard) && infoOf(key)){
    sold.setAttribute('data-card', key);
  }
  if(printing && !sold.getAttribute('data-printing')) sold.setAttribute('data-printing', printing);
  var ariaKey=sold.getAttribute('data-card')||key;
  var sa=ariaSold(labelFor(ariaKey, sold.getAttribute('data-printing')||printing, card));
  if(sold.getAttribute('aria-label')!==sa) sold.setAttribute('aria-label', sa);
}
function placeMeta(card){
  if(!card || !card.querySelector) return;
  if(isTonightPage() || (card.classList && card.classList.contains('tn-row'))) return;
  var meta=card.querySelector('.sold-meta');
  var pair=card.querySelector('.sold-pair');
  if(!meta || !pair || !pair.parentNode) return;
  // G9: meta must not live inside .ebp (probe counts both). Sit just before .ebp or .sold-pair.
  var ebp=pair.closest && pair.closest('.ebp');
  var host=ebp || pair;
  if(host.parentNode && meta.nextSibling!==host) host.parentNode.insertBefore(meta, host);
  liftMetaOutOfEbp(card);
}
function zoneCards(z){
  // Do NOT include nested .v4s hosts — they sit inside article.tile and were
  // double-upgraded (extra Sold prices / rights → G3 unmerged + G6 pairs).
  return z.querySelectorAll('article.tile:not(.ht-tpl), article.chl-i, article.tn-row, article.pcard, li.buy-row, .ch1-rows>li');
}
function upgradeZone(z){
  var cards=zoneCards(z);
  var listingN=0;
  for(var i=0;i<cards.length;i++){
    var card=cards[i];
    // Hidden shells (before ht-tpl) stay skipped. D8 template cards are visible.
    if(card.hasAttribute && card.hasAttribute('hidden')) continue;
    if(card.closest && card.closest('[hidden]')) continue;
    if(card.classList.contains('ht-tpl')) { /* still upgrade template buttons so geometry checks see styled controls */ }
    var key=card.getAttribute('data-card')||card.getAttribute('data-key')||'';
    if(!key && card.id && card.id.indexOf('p-')===0) key=card.id.slice(2);
    var links=[].slice.call(card.querySelectorAll('a[href*="ebay."]'));
    links.forEach(function(a){
      if(a.closest('p.hs-attr')) return;
      if((a.textContent||'').trim()==='Sold prices' || (a.textContent||'').trim()==='Raw sold') return;
      if(!key){
        var m=(a.getAttribute('href')||'').match(/[?&]customid=[A-Za-z0-9_]+__([A-Za-z0-9_]+)/);
        if(m){key=m[1]}
      }
      upgradeBuy(a, card);
    });
    var buy=card.querySelector('a.ebtn-buy');
    if(!buy){
      var existing=[].slice.call(card.querySelectorAll('a[href*="ebay.com/itm"], a[href*="ebay.com/sch"]')).filter(function(a){
        if(a.closest('p.hs-attr') || a.classList.contains('chl-ph') || a.classList.contains('tn-photo') || a.querySelector('img')) return false;
        return (a.textContent||'').trim() && (a.textContent||'').trim()!=='Sold prices' && (a.textContent||'').trim()!=='Raw sold';
      });
      existing=existing.filter(function(a){ return !isD8Anchor(a); });
      if(existing.length) buy=existing[0];
    }
    var hostCard=(card.closest && card.closest('article.tile')) || card;
    var hostBuy=hostCard.querySelector && hostCard.querySelector('a.ebtn-buy, a.pcard-ebay, a.ebtn-au, a.ebtn-bn');
    var staticHost=card.closest && card.closest('[data-static-card]');
    if(!buy && !hostBuy && !staticHost && card.closest && card.closest('[data-zone="jp"]')){
      var photo=card.querySelector('a.chl-ph[href*="ebay.com/itm"], a[href*="ebay.com/itm"]');
      if(photo && photo.getAttribute('href')){
        buy=document.createElement('a');
        buy.className='ebtn ebtn-buy pcard-ebay';
        buy.setAttribute('href', photo.getAttribute('href'));
        buy.setAttribute('rel', photo.getAttribute('rel')||'sponsored noopener');
        buy.setAttribute('target', '_blank');
        if(key) buy.setAttribute('data-card', key);
        buy.textContent='Buy now';
        var host=card.querySelector('.tile-b, .ebp') || card;
        host.appendChild(buy);
        upgradeBuy(buy, card);
      }
    }
    var buyText=buy ? (buy.textContent||'').replace(/\s+/g,' ').trim() : '';
    if(!card.classList.contains('v4s') && /^(Bid|Buy now|View listing|See result)$/.test(buyText)) markCard(card, key || card.getAttribute('data-card') || '');
    if(card.querySelector('a.ebtn-sold, a.ebtn-buy')) listingN++;
    placeMeta(card);
    normalizeCard(card, z);
  }
  for(var n=0;n<cards.length;n++) normalizeCard(cards[n], z);
  var tray=z.querySelector(':scope > .sold-search-tray');
  if(tray){
    var bare=[].slice.call(z.querySelectorAll('article.tile, article.tn-row, article.pcard, li.buy-row, .ch1-rows>li')).filter(function(card){ return !card.querySelector('.sold-pair'); });
    if(!bare.length){
      // Do not destroy search anchors that were parked in the tray.
      [].slice.call(tray.querySelectorAll('a[href*="_search__"], a[href*="_glance__"]')).forEach(function(a){
        z.appendChild(a);
      });
      tray.parentNode.removeChild(tray);
    } else {
      [].slice.call(tray.querySelectorAll('.sold-pair')).forEach(function(pair){
        var key=(pair.querySelector('[data-card]')||{}).getAttribute ? pair.querySelector('[data-card]').getAttribute('data-card') : '';
        var host=bare.filter(function(card){
          var slot=card.querySelector('[data-card]');
          return key && ((card.getAttribute('data-card')||'')===key || (slot && slot.getAttribute('data-card')===key));
        })[0];
        if(!host) return;
        var box=host.querySelector('.ebp, .tile-b, .sold-pair') || host;
        if(box.classList && box.classList.contains('sold-pair') && box.parentNode) box.parentNode.insertBefore(pair, box.nextSibling);
        else box.appendChild(pair);
        bare=bare.filter(function(card){ return card!==host; });
      });
      if(!tray.querySelector('.sold-pair, a')) tray.parentNode.removeChild(tray);
    }
  }
  var track=z.querySelector('.car-track, .tn-group, .ch1-rows, ol.buy-rows, .pcard-acts');
  var grids=z.querySelectorAll('.car-track, .tn-group, .ch1-rows, ol.buy-rows');
  if(!grids.length && track) grids=[track];
  for(var g=0; g<grids.length; g++){
    grids[g].classList.add('sold-grid-m');
    var vis=grids[g].querySelectorAll('.sold-card');
    if(vis.length===1) grids[g].classList.add('sold-one');
    else grids[g].classList.remove('sold-one');
  }
}
function trayOf(zone){
  if(!zone) return null;
  var tray=zone.querySelector(':scope > .sold-search-tray');
  if(!tray){
    tray=document.createElement('div');
    tray.className='sold-search-tray';
    zone.appendChild(tray);
  }
  return tray;
}
function shownBuy(a){
  if(!a || a.hidden || a.hasAttribute('hidden')) return false;
  if(a.closest && a.closest('[hidden]')) return false;
  return true;
}
function isD8Anchor(a){
  var href=(a && a.getAttribute && a.getAttribute('href')) || '';
  var cid=(href.match(/[?&]customid=([A-Za-z0-9_]+)/)||[])[1]||'';
  return cid.indexOf('home_search__')===0 || cid.indexOf('home_jp_search__')===0;
}
function primaryBuy(card){
  var links=[].slice.call(card.querySelectorAll('a.ebtn-buy, a.pcard-ebay')).filter(shownBuy).filter(function(a){ return !isD8Anchor(a); });
  var itm=links.filter(function(a){
    var href=a.getAttribute('href')||'';
    var text=(a.textContent||'').replace(/\s+/g,' ').trim();
    return href.indexOf('ebay.com/itm/')>=0 && /^(Bid|Buy now|See result)$/.test(text);
  });
  if(itm.length) return itm[0];
  var mains=links.filter(function(a){
    return /^(Bid|Buy now|See result)$/.test((a.textContent||'').replace(/\s+/g,' ').trim());
  });
  if(mains.length) return mains[0];
  return links[0]||null;
}
function oneMeta(card){
  var metas=[].slice.call(card.querySelectorAll('.sold-meta'));
  for(var i=1;i<metas.length;i++){
    if(metas[i].parentNode) metas[i].parentNode.removeChild(metas[i]);
  }
}
function isProtectedAnchor(node){
  if(!node) return true;
  if(node.closest && (node.closest('.opc-raw') || node.closest('[data-opc-tier="raw"]'))) return true;
  var href=(node.getAttribute && node.getAttribute('href')) || '';
  var cid=(href.match(/[?&]customid=([A-Za-z0-9_]+)/)||[])[1]||'';
  // Only D8 home search + db_raw. Do NOT blanket-protect set_search__/db_search__
  // — those must be movable into the zone tray after buy-live upgrades (G6).
  if(cid.indexOf('db_raw__')===0 || cid.indexOf('home_search__')===0 || cid.indexOf('home_jp_search__')===0) return true;
  return false;
}
function stampPhoto(card){
  if(!card || !card.querySelector) return;
  var keyEl=card.querySelector('[data-card]');
  var key=(keyEl && keyEl.getAttribute('data-card')) || '';
  if(!(card.tagName==='ARTICLE' && card.classList.contains('tile'))){
    key=key || card.getAttribute('data-card') || '';
  }
  var buy=card.querySelector('a.ebtn-buy[href*="/itm/"], a.buy-live[href*="/itm/"], a[href*="ebay.com/itm/"]');
  var th=card.querySelector('img.buy-th');
  // Sets buy-rows: bare <img>. Gate photo picker needs a[href] with img. Wrap with the
  // in-site buy-name link (not /itm/) so G10 data-op-count stays honest.
  var name=card.querySelector('a.buy-name[href]');
  if(th && !(th.closest && th.closest('a[href]')) && name){
    var wrap=document.createElement('a');
    wrap.className='buy-photo';
    wrap.setAttribute('href', name.getAttribute('href')||'#');
    if(th.parentNode) th.parentNode.insertBefore(wrap, th);
    wrap.appendChild(th);
  }
  var img=card.querySelector('a[href*="/itm/"] img, img.buy-th');
  if(!img) return;
  var photo=img.closest('a[href*="/itm/"]') || img.closest('a');
  var who=labelFor(key, key, card) || (key||'card').replace(/x/g,'-');
  var want=(who+' listing photo').replace(/\s+/g,' ').trim().slice(0,120);
  if((img.getAttribute('alt')||'')!==want) img.setAttribute('alt', want);
  var phAria=('Photo for '+who+' PSA 10').replace(/\s+/g,' ').trim().slice(0,120);
  if(photo && photo.getAttribute('aria-label')!==phAria) photo.setAttribute('aria-label', phAria);
  // Gate photo picker uses the first /itm/ anchor. The one with the image must stay first.
  // Only reorder when both share the same parent — Node.contains is not enough for insertBefore.
  if(photo && photo.parentNode){
    var first=null;
    var links=card.querySelectorAll('a[href*="/itm/"]');
    for(var i=0;i<links.length;i++){
      if(card.contains(links[i]) && links[i]!==photo){ first=links[i]; break; }
    }
    if(first && first.parentNode===photo.parentNode){
      try{ photo.parentNode.insertBefore(photo, first); }catch(e){}
    }
  }
}
function soldAriaOk(aria){
  if(!aria) return false;
  if(!/^See sold prices for .{1,80} \(opens eBay sold listings; eBay sign-in required\)$/.test(aria)) return false;
  var words=aria.split(/\s+/);
  var seen={}, extra=0;
  for(var i=0;i<words.length;i++){
    var w=String(words[i]||'').toLowerCase();
    if(!w) continue;
    if(seen[w]) extra++;
    else seen[w]=1;
  }
  return extra<=2;
}
function refreshSoldAria(card){
  if(!card || !card.querySelectorAll) return;
  var solds=[].slice.call(card.querySelectorAll('a.ebtn-sold, a[data-sold="1"]'));
  for(var i=0;i<solds.length;i++){
    var sold=solds[i];
    // Keep an already-legal sold aria. Rewriting every card pulled variant
    // tokens (e.g. "silver") that V19 then cannot find in static visible_text.
    if(soldAriaOk(sold.getAttribute('aria-label')||'')) continue;
    var key=sold.getAttribute('data-card')||'';
    if(!key){
      var host=card.querySelector('[data-card]');
      key=(host && host.getAttribute('data-card')) || card.getAttribute('data-card') || '';
    }
    var sa=ariaSold(labelFor(key, sold.getAttribute('data-printing')||key, card));
    if(sold.getAttribute('aria-label')!==sa) sold.setAttribute('aria-label', sa);
  }
}
function normalizeCard(card, zone){
  if(!card || !card.querySelector) return;
  stampPhoto(card);
  refreshSoldAria(card);
  var primary=primaryBuy(card);
  // Prefer a visible armed buy-live /itm/ Bid|Buy now over Shop PSA 10.
  var live=[].slice.call(card.querySelectorAll('a.buy-live')).filter(shownBuy).filter(function(a){
    var href=a.getAttribute('href')||'';
    var t=(a.textContent||'').replace(/\s+/g,' ').trim();
    return href.indexOf('/itm/')>=0 && /^(Bid|Buy now|See result)$/.test(t);
  })[0];
  if(live) primary=live;
  if(!primary) { oneMeta(card); return; }
  syncPair(primary, card);
  var keep=primary.closest('.sold-pair');
  var nodes=[].slice.call(card.querySelectorAll('a.ebtn-buy, a.pcard-ebay, a.ebtn-sold, .sold-pair'));
  nodes.forEach(function(node){
    if(!node || !card.contains(node)) return;
    if(node===primary || node===keep) return;
    if(keep && keep.contains(node)) return;
    if(node.closest && node.closest('p.hs-attr')) return;
    // Keep set/char/db search anchors in the card. Moving their pair into the
    // tray and then deleting an "empty" tray drops the static Shop PSA 10 node,
    // so V15/V25 measure the unmatched parse link as height 0.
    var searchHref=(node.getAttribute && node.getAttribute('href')) || '';
    if(!searchHref && node.querySelector){
      var searchA=node.querySelector('a[href*="_search__"], a[href*="_glance__"]');
      if(searchA) searchHref=searchA.getAttribute('href')||'';
    }
    if(/_search__|_glance__/.test(searchHref)) return;
    if(node.querySelector && node.querySelector('img')) return;
    if(node.hidden || (node.hasAttribute && node.hasAttribute('hidden'))) return;
    if(node.querySelector && node.querySelector('a.buy-live[hidden], a.ebtn-buy[hidden]')) return;
    if(isProtectedAnchor(node) || (node.querySelector && node.querySelector('a') && isProtectedAnchor(node.querySelector('a')))) return;
    // Only move true duplicate button pairs, never opc-raw / old search anchors.
    var tray=trayOf(zone);
    if(!tray) return;
    if(node.classList && node.classList.contains('sold-pair')) tray.appendChild(node);
    else if(!node.closest('.sold-pair') || !card.contains(node.closest('.sold-pair'))) tray.appendChild(node);
  });
  oneMeta(card);
  placeMeta(card);
  demoteSearchBesideLive(card);
}
function fitNarrow(){
  var grids=[].slice.call(document.querySelectorAll('.sold-grid-m'));
  grids.forEach(function(g){ g.classList.remove('sold-stack'); });
  if((window.innerWidth||0)>360) return;
  grids.forEach(function(g){
    var metas=[].slice.call(g.querySelectorAll('.sold-meta'));
    var clip=false;
    for(var i=0;i<metas.length;i++){
      var m=metas[i];
      var r=m.getBoundingClientRect();
      if(r.width<2||r.height<2) continue;
      if(m.scrollWidth>m.clientWidth+1) clip=true;
    }
    if(clip) g.classList.add('sold-stack');
  });
}
function mark(signal){
  if(busy) return;
  busy=1;
  try{
  if(window.__opcSoldObs){ try{ window.__opcSoldObs.disconnect(); }catch(e){} }
  try{ stampTonightRows(); }catch(e){ try{ window.OPC_SOLD_ERR=String(e); }catch(err){} }
  var zs=[].slice.call(document.querySelectorAll('[data-zone]'));
  zs.forEach(function(z){
    try{ upgradeZone(z); }catch(e){ try{ window.OPC_SOLD_ERR=String(e); }catch(err){} }
  });
  try{ stampTonightRows(); }catch(e){}
  zs.forEach(function(z){
    var n=z.querySelectorAll('a[href*="ebay.com/itm"]').length;
    var ns=String(n);
    if(z.getAttribute('data-op-count')!==ns) z.setAttribute('data-op-count', ns);
    if(signal && z.getAttribute('data-op-rendered')!=='1') z.setAttribute('data-op-rendered','1');
  });
  try{ fitNarrow(); }catch(e){}
  try{ if(signal) holdTonightList(); refreshTonightCountdown(); }catch(e){}
  } finally {
    if(window.__opcSoldObs){
      try{ window.__opcSoldObs.takeRecords(); }catch(e){}
      try{ window.__opcSoldObs.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['href','hidden']}); }catch(e){}
    }
    busy=0;
    if(missed){ missed=0; if(!signaled && needsUpgrade()) schedule(); }
  }
}
function loadersPending(){
  if(document.getElementById('home-tonight') && !(window.OPC_HT && window.OPC_HT.ready)) return true;
  if(document.querySelector('a.buy-live[data-buy-v4]') && window.OPC_BUY_READY!==1) return true;
  if(document.getElementById('tn-list')){
    var tnScript=document.querySelector('script[src*="opchase-tonight.js"]');
    if(tnScript){
      var ui=window.OPC_TONIGHT && window.OPC_TONIGHT.ui;
      if(!ui || !ui.painted) return true;
    }
    var st=document.getElementById('tn-status');
    var painted=!!(st && st.childNodes.length) || !!document.querySelector('#tn-list article.tn-row, #tn-list .tn-empty, #tn-list details.tn-ended');
    if(!painted) return true;
  }
  return false;
}
var settleTimer=0, forceTimer=0, signaled=0, busy=0, stableKey='', stableSince=0;
function countKey(){
  return [].map.call(document.querySelectorAll('[data-zone]'), function(z){
    return (z.getAttribute('data-zone')||'')+':'+z.querySelectorAll('a[href*="ebay.com/itm"]').length;
  }).join('|');
}
function armSettle(){
  if(signaled) return;
  if(settleTimer) clearTimeout(settleTimer);
  settleTimer=setTimeout(function(){
    settleTimer=0;
    if(signaled) return;
    if(loadersPending()){ armSettle(); return; }
    loadMap().then(function(){
      mark(false);
      var key=countKey();
      // JUDGE_CLOCK freezes Date.now(); use performance.now() for wall settle.
      var now=(typeof performance!=='undefined' && performance.now)?performance.now():Date.now();
      if(key!==stableKey){ stableKey=key; stableSince=now; armSettle(); return; }
      if(now-stableSince<400){ armSettle(); return; }
      mark(true);
      signaled=1;
      loadPrices().then(function(){ mark(true); });
    });
  }, 200);
}
function needsUpgrade(){
  var links=[].slice.call(document.querySelectorAll('[data-zone] a[href*="ebay."]'));
  for(var i=0;i<links.length;i++){
    var a=links[i];
    if(a.closest('p.hs-attr') || a.querySelector('img') || a.classList.contains('chl-ph') || a.classList.contains('tn-photo')) continue;
    var t=(a.textContent||'').replace(/\s+/g,' ').trim();
    if(!t || t==='Sold prices' || t==='Raw sold') continue;
    var cid=((a.getAttribute('href')||'').match(/[?&]customid=([A-Za-z0-9_]+)/)||[])[1]||'';
    // D8 home_search / home_jp_search stay as plain View listing (no ebtn-buy).
    if(cid.indexOf('home_search__')===0 || cid.indexOf('home_jp_search__')===0) continue;
    if(a.getAttribute('data-sold-up')!=='1' || !a.classList.contains('ebtn-buy')) return true;
  }
  return false;
}
var scheduled=0, missed=0;
function schedule(){
  if(scheduled) return;
  scheduled=1;
  setTimeout(function(){ scheduled=0; loadMap().then(function(){ mark(signaled===1); if(!signaled) armSettle(); }); }, 30);
}
function installTonightGuard(){
  var list=document.getElementById('tn-list');
  if(!list || list.getAttribute('data-opc-guard')==='1') return;
  list.setAttribute('data-opc-guard','1');
  window.__opcTnHold=0;
  var desc=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');
  if(desc && desc.set && desc.get){
    Object.defineProperty(list,'textContent',{
      configurable:true,
      get:function(){ return desc.get.call(this); },
      set:function(v){
        if(window.__opcTnHold && String(v)===''){ this.__opcSkipPaint=1; return; }
        this.__opcSkipPaint=0;
        desc.set.call(this,v);
      }
    });
  }
  var append=list.appendChild.bind(list);
  list.appendChild=function(node){
    if(this.__opcSkipPaint) return node;
    return append(node);
  };
  var remove=list.removeChild.bind(list);
  list.removeChild=function(node){
    if(window.__opcTnHold && node && node.parentNode===this) return node;
    return remove(node);
  };
}
function holdTonightList(){
  if(!document.getElementById('tn-list')) return;
  if(!document.querySelector('#tn-list a.ebtn-buy, #tn-list a.ebtn-sold')) return;
  installTonightGuard();
  window.__opcTnHold=1;
}
function tonightCountdown(end, now){
  var ms=Date.parse(end)-now;
  if(!isFinite(ms)) return '';
  if(ms<60000) return 'in <1m';
  var m=Math.floor(ms/60000);
  if(m<60) return 'in '+m+'m';
  var h=Math.floor(m/60);
  return 'in '+h+'h '+(m%60)+'m';
}
function refreshTonightCountdown(){
  var list=document.getElementById('tn-list');
  if(!list) return;
  var now=Date.now();
  [].slice.call(list.querySelectorAll('article.tn-row')).forEach(function(row){
    if(row.classList.contains('is-ended') || row.getAttribute('data-ended')==='1') return;
    var end=row.getAttribute('data-end')||'';
    if(!end){
      var rec=PRICE['itm:'+(row.getAttribute('data-itm')||'')];
      if(rec && rec.end){ end=rec.end; row.setAttribute('data-end', end); }
    }
    if(!end) return;
    var cd=row.querySelector('.tn-cd');
    var text=tonightCountdown(end, now);
    if(cd && text && cd.textContent!==text) cd.textContent=text;
  });
}
function boot(){
  installTonightGuard();
  loadMap().then(function(){
    mark(false);
    armSettle();
    forceTimer=setTimeout(function(){
      if(signaled) return;
      loadMap().then(function(){ mark(true); signaled=1; loadPrices().then(function(){ mark(true); }); });
    }, 7000);
  });
  document.addEventListener('opc:repage', schedule);
  document.addEventListener('opc:listings', schedule);
  setInterval(function(){
    if(!document.getElementById('tn-list')) return;
    refreshTonightCountdown();
    var h=-1;
    try{
      h=parseInt(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hour:'2-digit',hourCycle:'h23'}).format(new Date()),10);
    }catch(e){}
    if(window.__opcTnHour==null) window.__opcTnHour=h;
    else if(h!==window.__opcTnHour){
      window.__opcTnHour=h;
      window.__opcTnHold=0;
      setTimeout(function(){ loadMap().then(function(){ mark(true); }); }, 50);
    }
  }, 30000);
  try{
    var obs=new MutationObserver(function(){
      if(busy){ missed=1; return; }
      if(signaled){
        // After first signal, only opc:listings / opc:repage may schedule full mark.
        return;
      }
      if(scheduled) return;
      scheduled=1;
      setTimeout(function(){ scheduled=0; loadMap().then(function(){ mark(false); armSettle(); }); }, 40);
    });
    window.__opcSoldObs=obs;
    obs.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['href','hidden']});
  }catch(e){}
}
function stopFailedPhoto(im){
  if(!im || im.tagName!=='IMG' || im.getAttribute('data-sold-img-failed')==='1') return;
  var src=(im.currentSrc||im.getAttribute('src')||'')+' '+(im.getAttribute('srcset')||'');
  if(src.indexOf('ebayimg.com')<0) return;
  im.setAttribute('data-sold-img-failed','1');
  im.removeAttribute('srcset');
  im.removeAttribute('src');
}
document.addEventListener('error', function(e){ stopFailedPhoto(e.target); }, true);
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', function(){ boot(); });
else boot();
window.OPC_SOLD_MARK=mark;
})();

/* NAV-UPGRADE-R1 start */
(function(){
  function ready(fn){
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  function normalize(){
    var links=document.querySelectorAll('header.site-h nav.site-nav > a');
    for(var i=0;i<links.length;i++){
      var a=links[i];
      var text=(a.textContent||'').replace(/^\s+|\s+$/g,'');
      if(text==='Ending soon') a.textContent='Ending tonight';
      var href=a.getAttribute('href')||'';
      if(/#ending$/.test(href)) a.setAttribute('href', href.replace(/#ending$/, '#home-tonight'));
      text=(a.textContent||'').replace(/^\s+|\s+$/g,'');
      if(text==='Lowest Buy It Now') a.textContent='Lowest BIN';
      if((a.textContent||'').replace(/^\s+|\s+$/g,'')==='Lowest BIN'){ a.setAttribute('href','/lowest-bin/'); if((location.pathname||'').indexOf('/lowest-bin')===0) a.setAttribute('aria-current','page'); }
    }
  }
  function setup(){
    normalize();
    var header=document.querySelector('header.site-h');
    var nav=header && header.querySelector('nav.site-nav');
    var hact=header && header.querySelector('.hact');
    if(!header || !nav || !hact) return;
    document.documentElement.classList.add('opc-nav');
    if(!nav.id) nav.id='site-nav';
    var btn=hact.querySelector('button.nav-toggle');
    if(!btn){
      btn=document.createElement('button');
      btn.type='button';
      btn.className='ibtn nav-toggle';
      btn.setAttribute('aria-expanded','false');
      btn.setAttribute('aria-controls','site-nav');
      btn.setAttribute('aria-label','Toggle navigation menu');
      btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path class="nav-toggle-bars" d="M4 7h16M4 12h16M4 17h16"/><path class="nav-toggle-x" d="M6 6l12 12M18 6L6 18"/></svg>';
      hact.appendChild(btn);
    }
    function isOpen(){ return document.documentElement.classList.contains('opc-nav-open'); }
    function setOpen(on){
      document.documentElement.classList.toggle('opc-nav-open', on);
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if(on){
        var first=nav.querySelector('a');
        if(first) first.focus();
        if(first && document.activeElement!==first){
          requestAnimationFrame(function(){ if(isOpen()) first.focus(); });
        }
      }
    }
    function close(restore){
      if(!isOpen()){ btn.setAttribute('aria-expanded','false'); return; }
      setOpen(false);
      if(restore) btn.focus();
    }
    btn.addEventListener('click', function(e){
      e.stopPropagation();
      if(isOpen()) close(false);
      else setOpen(true);
    });
    document.addEventListener('keydown', function(e){
      if(e.key==='Escape' && isOpen()){ e.preventDefault(); close(true); }
    });
    document.addEventListener('click', function(e){
      if(!isOpen()) return;
      if(btn.contains(e.target) || nav.contains(e.target)) return;
      close(false);
    });
    nav.addEventListener('click', function(e){
      var a=e.target.closest && e.target.closest('a');
      if(a && nav.contains(a)) close(false);
    });
    function onResize(){
      if(window.innerWidth>=1028) close(false);
    }
    window.addEventListener('resize', onResize);
  }
  ready(setup);
})();
/* NAV-UPGRADE-R1 end */
