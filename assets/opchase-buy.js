/* EPIC-BUYENTRY-1 s1r2. Freshness matches opchase-db.js fillLive (L149 6h, L151 auction 20 min, L154 fillLive).
   Ban lists and field checks below are copied verbatim from inputs_ro/before/assets/opchase-ui.js
   L68-L74 (ITM, HOLDK L69, BLKK/BLKN L70, ckOk L73, tOk L74, spam helpers L72)
   and okS L105-L107. GM review cited L67 and L72; in this snapshot the lists are L69-L70.
   Q2 adds chk===true on top of okS. Do not edit the copied lines. */
(function(){
if(window.OPC_BUY)return;window.OPC_BUY=1;
var FRESH=6*3600*1000,HIDE=20*60*1000,EPN='mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339217952&customid={c}&toolid=10001&mkevt=1';
var ITM=/^[0-9]{9,15}$/,IMG=/^[A-Za-z0-9_~-]{8,40}$/,SEL=/^[A-Za-z0-9_.*\-]{1,64}$/,CK=/^[A-Za-z0-9]{1,60}$/,CID=/^[A-Za-z0-9_]{1,40}$/,FIRE=5,
DENY={'__proto__':1,constructor:1,prototype:1},HOLDK={ST01x012xSPR:1,ST13x003x2AxWIN:1,Px007xCELEB:1,Px041xONLINExV2:1,Px106xWIN:1},
/*BLOCKKEYS r1: r7 curate_policy key-level bans + GM whole-number bans; never rendered in any zone*/BLKK={CHxOP05x119yp7:1,CHxOP09x051yp4:1,CHxOP09x051yp5:1,CHxOP09x093yp4:1,CHxOP16x011yp1:1,CHxST10x006yp2:1,CHxST16x004yp1:1,OP09x004xSPxGOLD:1,OP09x093xWANTED:1,OP09x119xSPxEN:1},WLP=0,WLM={},WLU='opc_itm_whitelist.json',BLKN=/^(?!(?:OP17x112xMANGA|OP17x118xSAA)$)(?:CHx|JPx)?(?:OP17x040|OP17x112|OP17x118|ST13x002)(?![0-9])/,/*/BLOCKKEYS*/
BAD=/[<>`{}\\\u0000-\u001f\u007f-\u009f\u00ad\u034f\u115f\u1160\u180e\u3164\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]|\udb40[\udc00-\udc7f]/;
/*SPAM-GEN*/var CONF={"\u0430": "a", "\u0432": "b", "\u0435": "e", "\u0451": "e", "\u043a": "k", "\u043c": "m", "\u043d": "h", "\u043e": "o", "\u0440": "p", "\u0441": "c", "\u0442": "t", "\u0443": "y", "\u0445": "x", "\u0456": "i", "\u0457": "i", "\u0458": "j", "\u0455": "s", "\u0501": "d", "\u051b": "q", "\u051d": "w", "\u0261": "g", "\u0251": "a", "\u03bf": "o", "\u03b1": "a", "\u03b2": "b", "\u03b5": "e", "\u03b9": "i", "\u03ba": "k", "\u03bd": "v", "\u03c1": "p", "\u03c4": "t", "\u03c5": "u", "\u03c7": "x", "\u03c9": "w", "\u0131": "i", "\u0269": "i", "\u2113": "l", "\u3002": ".", "\uff61": ".", "\u2024": ".", "\u2027": ".", "\u00b7": ".", "\u2022": ".", "\u2219": ".", "\u22c5": ".", "\uff20": "@", "\ufe6b": "@"},SAFE=[[new RegExp("([a-z])\\.d\\.(?=[a-z])","g"),"$1 d "],[new RegExp("\\bd\\.(?=[a-z])","g"),"d "],[new RegExp("\\bmr\\.2\\.bon\\.","g"),"mr 2 bon "],[new RegExp("\\bmr\\.(?=\\s*\\d)","g"),"mr "],[new RegExp("\\b(mr|mrs|ms|dr|jr|sr|st|vol|no|ver|ed|sp|alt|ft|pt|gem|mt|pr|ex|vs)\\.","g"),"$1 "]],SELU=new RegExp("^(?:https?|www)[.:]|^www|\\.(?:com|net|org|io|co|me|us|uk|ca|au|de|fr|jp|cn|ru|tv|cc|gg|ly|app|dev|shop|store|site|online|top|vip|club|link|live|xyz|info|biz)(?![\\s\\S])|\\.(?:com|co|net|org)\\.[a-z]{2}(?![\\s\\S])|\\.\\.|^\\.|\\.(?![\\s\\S])",'i'),SPAM=new RegExp("https?:|www\\.|\\b[a-z0-9][a-z0-9-]+\\.[a-z]{2,6}\\b(?!\\.?\\d)|\\b[a-z0-9]\\.(?:com|net|org|io|co|me|us|uk|ca|au|de|fr|jp|cn|ru|tv|cc|gg|ly|app|dev|shop|store|site|online|top|vip|club|link|live|xyz|info|biz)\\b|\\bdot\\s*(?:com|net|org)\\b|[(\\[]\\s*dot\\s*[)\\]]|@\\s*[a-z0-9_]|\\be[\\s._-]?mail\\b|\\b(?:g|hot|yahoo|proton)?mail\\s*(?:me|us)\\b|\\b(?:gmail|yahoo|hotmail|outlook|icloud|proton(?:mail|\\s*me)?|aol|gmx|ymail)\\b|\\blive\\s*(?:dot|\\.)\\s*com\\b|\\bat\\s+(?:gmail|yahoo|hotmail|outlook|icloud|proton\\w*|aol|gmx|ymail)\\b|\\b(?:telegram|whatsapp|instagram|insta|ig|discord|signal|snapchat|wechat|venmo|cashapp|zelle|paypal\\s*me)\\b|\\bt\\.me\\b|\\bwa\\.me\\b|(?:\\+?1[\\s.-]?)?\\(?\\b\\d{3}\\)?[\\s.-]\\d{3}[\\s.-]\\d{4}\\b",""),SPNS=new RegExp("[a-z0-9]\\.(?:com|net|org|io|gg|me|shop|store|xyz|co|us|ly|app)(?![a-z])",""),SPSQ=new RegExp("gmail|hotmail|yahoomail|icloud|protonmail|outlookcom|telegram|whatsapp|instagram|discord|snapchat|https?www|www[a-z0-9]{2,}(?:com|net|org)|[a-z0-9]{3,}dotcom","");function selOk(s){return typeof s==='string'&&SEL.test(s)&&!SELU.test(s)}function fold(t){t=t.normalize('NFKD').replace(/\p{Mn}/gu,'').toLowerCase();var o='',i,c;for(i=0;i<2;i++){o='';for(c of t)o+=CONF.hasOwnProperty(c)?CONF[c]:c;t=o}return t}function spam(t){var f=fold(t),k;for(k=0;k<SAFE.length;k++)f=f.replace(SAFE[k][0],SAFE[k][1]);return SPAM.test(f)||SPNS.test(f.replace(/[ \t\n\r\f\v\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]+/g,''))||SPSQ.test(f.replace(/[^a-z0-9]+/g,''))}/*/SPAM-GEN*/
function ckOk(c){return typeof c==='string'&&CK.test(c)&&!DENY[c]&&!HOLDK[c]&&(WLP===c||!BLKK[c])&&!BLKN.test(c)}
function tOk(t){return typeof t==='string'&&t.length>0&&t.length<=80&&t.normalize('NFKC')===t&&!BAD.test(t)&&!spam(t)}
function okS(L,n){var d=L&&L.auction?Date.parse(L.end):0;return !!L&&typeof L==='object'&&!Array.isArray(L)&&typeof L.itm==='string'&&ITM.test(L.itm)&&tOk(L.title)
 &&typeof L.price==='number'&&isFinite(L.price)&&L.price>0&&L.price<=200000&&(L.seller===null||selOk(L.seller))&&(L.img==null||(typeof L.img==='string'&&IMG.test(L.img)))
 &&ckOk(L.card)&&typeof L.auction==='boolean'&&typeof L.chk==='boolean'&&(!L.auction||(isFinite(d)&&n<d))}

function fresh(d){if(!d||d.schema!==4||typeof d.fetched_at!=='string')return false;var t=Date.parse(d.fetched_at);return isFinite(t)&&Date.now()-t<=FRESH}
function psa10(t){return /\bpsa\s*10\b/i.test(String(t||''))}
function okItem(x,now,auc){
  if(!okS(x,now))return false;
  if(x.chk!==true)return false;
  if(!psa10(x.title))return false;
  var e=typeof x.exp==='string'?Date.parse(x.exp):NaN;
  if(!(e>now))return false;
  if(auc){var en=typeof x.end==='string'?Date.parse(x.end):NaN;if(!(en-HIDE>now))return false}
  return true;
}
function firstPsa(card){
  var now=Date.now(),i,x,bin=Array.isArray(card.bin)?card.bin:[],auc=Array.isArray(card.auc)?card.auc:[];
  for(i=0;i<bin.length;i++){x=bin[i];if(okItem(x,now,false))return x}
  for(i=0;i<auc.length;i++){x=auc[i];if(okItem(x,now,true))return x}
  return null;
}
function liveHref(itm,cid){return 'https://www.ebay.com/itm/'+itm+'?'+EPN.replace('{c}',cid)}
function showMore(){
  var rows=[].slice.call(document.querySelectorAll('ol.buy-rows > li.buy-row'));
  var btn=document.querySelector('button.buy-more');
  if(!btn||rows.length<=15)return;
  rows.forEach(function(li,i){if(i>=15)li.hidden=true});
  btn.addEventListener('click',function(){rows.forEach(function(li){li.hidden=false});btn.hidden=true});
}
function arm(nodes,d){
  if(!fresh(d)||!d.cards||typeof d.cards!=='object')return;
  nodes.forEach(function(a){
    var key=a.getAttribute('data-buy-card')||'';
    if(!ckOk(key))return;
    var photo=a.getAttribute('data-cid-photo')||'set_live';
    var card=d.cards[key];
    if(!card)return;
    var L=firstPsa(card);
    if(!L)return;
    var cid=photo+'__'+key;
    if(!/^[A-Za-z0-9_]{1,80}$/.test(cid))return;
    a.setAttribute('href',liveHref(L.itm,cid));
    a.setAttribute('rel','sponsored noopener');
    a.setAttribute('target','_blank');
    a.textContent='View live PSA 10 \u203a';
    a.setAttribute('data-op-price', String(L.price));
    if(L.auction) a.setAttribute('data-auction','true'); else a.setAttribute('data-auction','false');
    if(typeof L.bids==='number') a.setAttribute('data-op-bids', String(L.bids));
    a.hidden=false;
  });
  try{ document.dispatchEvent(new CustomEvent('opc:listings')); }catch(e){}
}
function live(){
  var nodes=[].slice.call(document.querySelectorAll('a.buy-live[data-buy-v4]'));
  var srcs={};
  nodes.forEach(function(a){var s=a.getAttribute('data-buy-v4');if(s)srcs[s]=1});
  var keys=Object.keys(srcs);
  var left=keys.length;
  function done(){left--; if(left<=0) window.OPC_BUY_READY=1}
  if(!keys.length){window.OPC_BUY_READY=1; return}
  keys.forEach(function(src){
    var mine=nodes.filter(function(a){return a.getAttribute('data-buy-v4')===src});
    if(!window.fetch){done(); return}
    fetch(src,{credentials:'same-origin',cache:'no-cache'}).then(function(r){return r.ok?r.json():null}).then(function(d){if(d)arm(mine,d)}).catch(function(){}).then(done, done);
  });
}
function go(){showMore();live()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
