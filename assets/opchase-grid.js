/* grid redesign. Validation block is spliced verbatim from opchase-buy.js lines 8-30 and 37. */
(function(){
if(window.OPC_GRID)return;window.OPC_GRID=1;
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
function liveHref(itm,cid){return 'https://www.ebay.com/itm/'+itm+'?'+EPN.replace('{c}',cid)}
function leftText(end){
  if(!end) return '';
  var m=(Date.parse(end)-Date.now())/6e4;
  if(!isFinite(m)) return '';
  if(m<60) return Math.max(1,Math.floor(m))+'m';
  if(m<2880) return Math.floor(m/60)+'h '+Math.floor(m%60)+'m';
  return Math.round(m/1440)+'d';
}
function money(n){return '$'+Number(n).toFixed(2)}
function pickItem(card){
  var now=Date.now(),i,x,best=null,bin=Array.isArray(card.bin)?card.bin:[],auc=Array.isArray(card.auc)?card.auc:[];
  for(i=0;i<auc.length;i++){
    x=auc[i];
    if(!okItem(x,now,true)) continue;
    if(!best||Date.parse(x.end)<Date.parse(best.end)||(x.end===best.end&&Number(x.itm)<Number(best.itm))) best=x;
  }
  if(best) return best;
  for(i=0;i<bin.length;i++){
    x=bin[i];
    if(!okItem(x,now,false)) continue;
    if(!best||x.price<best.price||(x.price===best.price&&Number(x.itm)<Number(best.itm))) best=x;
  }
  return best;
}
function whoOf(btn){
  var a=btn&&btn.getAttribute('aria-label')||'';
  var m=/^(?:Shop PSA 10|Buy raw) for (.+) \(opens eBay\)$/.exec(a);
  if(m) return m[1];
  m=/^(?:Bid on|Buy now:) (.+) \(opens eBay\)$/.exec(a);
  return m?m[1]:'';
}
function restoreCard(card){
  var buy=card.querySelector('a.ebtn-buy[data-btn="buy"]');
  var meta=card.querySelector('.gx-meta');
  var ts=card.querySelector('a.gx-ts');
  if(ts&&ts.parentNode) ts.parentNode.removeChild(ts);
  if(meta){meta.hidden=true;meta.innerHTML=''}
  if(!buy) return;
  var href=buy.getAttribute('data-search-href')||buy.getAttribute('href');
  var who=buy.getAttribute('data-who')||whoOf(buy);
  var label=buy.getAttribute('data-static-label')||'';
  if(!label){
    label=((buy.textContent||'').replace(/\s+/g,' ').trim());
    if(label!=='Buy raw' && label!=='Shop PSA 10') label='Shop PSA 10';
  }
  var aria=buy.getAttribute('data-static-aria')||'';
  buy.setAttribute('href',href);
  buy.textContent=label;
  if(aria) buy.setAttribute('aria-label',aria);
  else if(who) buy.setAttribute('aria-label',label+' for '+who+' (opens eBay)');
  buy.classList.add('pcard-ebay');
  buy.removeAttribute('data-auction');
  buy.removeAttribute('data-op-price');
  buy.removeAttribute('data-op-bids');
}
function applyLive(card,item){
  var buy=card.querySelector('a.ebtn-buy[data-btn="buy"]');
  var meta=card.querySelector('.gx-meta');
  if(!buy||!meta||!item) return;
  if(!buy.getAttribute('data-search-href')) buy.setAttribute('data-search-href',buy.getAttribute('href')||'');
  if(!buy.getAttribute('data-static-label')) buy.setAttribute('data-static-label',(buy.textContent||'').replace(/\s+/g,' ').trim());
  if(!buy.getAttribute('data-static-aria')) buy.setAttribute('data-static-aria',buy.getAttribute('aria-label')||'');
  var who=buy.getAttribute('data-who')||whoOf(buy);
  if(who) buy.setAttribute('data-who',who);
  var cid=(card.getAttribute('data-live-cid')||'')+'__'+(card.getAttribute('data-live-key')||'');
  buy.setAttribute('href',liveHref(item.itm,cid));
  buy.textContent=item.auction?'Bid':'Buy now';
  buy.setAttribute('aria-label',(item.auction?'Bid on ':'Buy now: ')+who+' (opens eBay)');
  buy.setAttribute('data-auction',item.auction?'true':'false');
  buy.setAttribute('data-op-price',String(item.price));
  var bidsN=Number(item.bids);
  var bidsOk=item.bids!=null&&item.bids!==''&&isFinite(bidsN);
  if(bidsOk) buy.setAttribute('data-op-bids',String(bidsN));
  else buy.removeAttribute('data-op-bids');
  buy.classList.remove('pcard-ebay');
  var bits=[];
  if(item.auction){
    bits.push('Current bid');
    bits.push('<b>'+money(item.price)+'</b>');
    if(bidsOk) bits.push(String(bidsN)+' bids');
    var endDate=item.end?new Date(item.end):null;
    var endOk=!!(endDate&&!isNaN(endDate.getTime()));
    var endNorm=endOk?endDate.toISOString():'';
    var lt=endOk?leftText(item.end):'';
    if(lt) bits.push('<span class="left" data-end="'+endNorm.replace(/"/g,'&quot;')+'">'+lt+'</span> left');
  }else{
    bits.push('Buy It Now');
    bits.push('<b>'+money(item.price)+'</b>');
  }
  meta.innerHTML=bits.join(' · ');
  meta.hidden=false;
  var pair=card.querySelector('.sold-pair');
  var ts=card.querySelector('a.gx-ts');
  if(!ts&&pair&&pair.parentNode){
    ts=document.createElement('a');
    ts.className='gx-ts';
    ts.setAttribute('rel','sponsored noopener');
    ts.setAttribute('target','_blank');
    pair.parentNode.insertBefore(ts,pair.nextSibling);
  }
  if(ts){
    ts.setAttribute('href',buy.getAttribute('data-search-href'));
    ts.setAttribute('aria-label','Shop PSA 10 for '+who+' (opens eBay)');
    ts.textContent='More PSA 10 listings ›';
  }
}
var LIVE={};
function cardsLive(){return [].slice.call(document.querySelectorAll('[data-live-src][data-live-key]'))}
function refreshLive(){
  cardsLive().forEach(function(card){
    try{
      var src=card.getAttribute('data-live-src');
      var key=card.getAttribute('data-live-key');
      var pack=LIVE[src];
      if(!pack||!fresh(pack)){restoreCard(card);return}
      var slot=pack.cards&&pack.cards[key];
      var item=slot?pickItem(slot):null;
      if(item) applyLive(card,item); else restoreCard(card);
    }catch(e){try{restoreCard(card)}catch(e2){}}
  });
}
function liveFileKey(src){
  return String(src||'').replace(/^(?:\.\.\/)+/,'');
}
function loadLive(){
  var srcs={};
  cardsLive().forEach(function(card){
    var buy=card.querySelector('a.ebtn-buy[data-btn="buy"]');
    if(buy&&!buy.getAttribute('data-search-href')) buy.setAttribute('data-search-href',buy.getAttribute('href')||'');
    if(buy&&!buy.getAttribute('data-who')) buy.setAttribute('data-who',whoOf(buy));
    srcs[card.getAttribute('data-live-src')]=1;
  });
  if(!window.fetch) return;
  fetch('../../data/listings/manifest.v4.json',{credentials:'same-origin',cache:'no-cache'}).then(function(r){
    return r.ok?r.json():null;
  }).then(function(man){
    if(!man||!man.files||typeof man.files!=='object') return;
    Object.keys(srcs).forEach(function(src){
      if(!src||!Object.prototype.hasOwnProperty.call(man.files, liveFileKey(src))) return;
      fetch(src,{credentials:'same-origin',cache:'no-cache'}).then(function(r){return r.ok?r.json():null}).then(function(d){
        LIVE[src]=d; refreshLive();
      }).catch(function(){});
    });
    setInterval(refreshLive,60000);
  }).catch(function(){});
}
function armImages(){
  var imgs=[].slice.call(document.querySelectorAll('img.gx-img'));
  function drop(img){if(img&&img.parentNode) img.parentNode.removeChild(img)}
  imgs.forEach(function(img){
    if(img.complete&&img.naturalWidth===0&&img.getAttribute('loading')!=='lazy') drop(img);
    else img.addEventListener('error',function(){drop(img)});
  });
  if(!window.fetch) return;
  fetch('../../assets/opchase-cardimg.json',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null}).then(function(d){
    if(!d||d.on!==true) [].forEach.call(document.querySelectorAll('img.gx-img'),drop);
  });
}
function limOf(btn){
  var mobile=window.matchMedia&&window.matchMedia('(max-width:640px)').matches;
  var n=btn?+(mobile?btn.getAttribute('data-lim-m'):btn.getAttribute('data-lim')):0;
  return n>0?n:(mobile?12:20);
}
function armSet(){
  var main=document.querySelector('main.sp1');
  if(!main) return;
  var grid=document.getElementById('gx-cl');
  var q=document.getElementById('q');
  if(!grid||!q) return;
  document.documentElement.classList.add('js');
  var tiles=[].slice.call(grid.querySelectorAll('li.gx-tile'));
  var sel=['fg','fc','ft','fv'].map(function(i){return document.getElementById(i)});
  var key={fg:'g',fc:'c',ft:'t',fv:'v'};
  var fg=sel[0],fg0=fg?fg.value:'';
  var chips=[].slice.call(document.querySelectorAll('.sp1-rchips button[data-k]'));
  var ck='',open=false;
  var btn=document.getElementById('sp1-more');
  var fn=document.getElementById('fn');
  var empty=document.getElementById('gx-empty');
  var UC=['DON!!','Event','No card number'];
  function active(){return !!(ck||q.value.trim()||sel.some(function(e){return e&&(e===fg?e.value!==fg0:e.value)}))}
  function run(){
    var s=q.value.trim().toLowerCase(),act=active(),m=[],LIM=limOf(btn);
    var N=0;
    tiles.forEach(function(r){
      var k=r.getAttribute('data-k')||'';
      if(UC.indexOf(k)<0&&(!fg0||r.getAttribute('data-g')===fg0)) N++;
    });
    tiles.forEach(function(r){
      var k=r.getAttribute('data-k')||'',ok=ck?k===ck:UC.indexOf(k)<0;
      if(ok&&s) ok=(r.getAttribute('data-s')||r.textContent.toLowerCase()).indexOf(s)>=0;
      sel.forEach(function(e){
        if(ok&&e&&e.value){
          var v=r.getAttribute('data-'+key[e.id])||'';
          ok=e.id==='fc'?(' '+v+' ').indexOf(' '+e.value+' ')>=0:v===e.value;
        }
      });
      if(ok) m.push(r);
      r.hidden=true;
    });
    var show=act||open?m:m.slice(0,LIM);
    show.forEach(function(r){r.hidden=false});
    if(fn) fn.textContent=act?('Showing '+m.length+' matching cards'):('Showing '+show.length+' of '+N);
    if(btn){
      btn.hidden=act||N<=LIM;
      btn.textContent=open?'Show fewer \u2191':'Show all '+N+' cards \u2193';
    }
    if(empty) empty.hidden=m.length!==0;
  }
  chips.forEach(function(b){b.addEventListener('click',function(){ck=b.getAttribute('data-k')||'';chips.forEach(function(x){var on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on?'true':'false')});run()})});
  q.addEventListener('input',run);
  sel.forEach(function(e){if(e) e.addEventListener('change',run)});
  if(btn) btn.addEventListener('click',function(){open=!open;run();if(!open){var l=document.getElementById('list');if(l&&l.scrollIntoView) l.scrollIntoView()}});
  if(window.matchMedia) window.matchMedia('(max-width:640px)').addEventListener('change',run);
  run();
}
function armChar(){
  var main=document.querySelector('main.ch1');
  if(!main) return;
  var grid=document.getElementById('gx-cl');
  if(!grid) return;
  document.documentElement.classList.add('js');
  var tiles=[].slice.call(grid.querySelectorAll('li.gx-tile'));
  var q=document.getElementById('gx-q');
  var fn=document.getElementById('gx-fn');
  var btn=document.getElementById('gx-more');
  var empty=document.getElementById('gx-empty');
  var open=false;
  function group(){
    var on=document.querySelector('.ch1-chips button[aria-pressed="true"]');
    return on?(on.getAttribute('data-g')||'all'):'all';
  }
  function run(){
    var g=group(),s=q?q.value.trim().toLowerCase():'',LIM=limOf(btn),m=[];
    tiles.forEach(function(r){
      var dg=r.getAttribute('data-g')||'';
      var ok=g==='all'||dg===g||dg.split(/\s+/).indexOf(g)>=0;
      if(ok&&s) ok=(r.getAttribute('data-s')||'').indexOf(s)>=0;
      if(ok) m.push(r);
      r.hidden=true;
    });
    var filtered=!!s||g!=='all';
    var show=filtered||open?m:m.slice(0,LIM);
    show.forEach(function(r){r.hidden=false});
    if(fn){
      if(filtered) fn.textContent='Showing '+m.length+' matching versions';
      else fn.textContent='Showing '+show.length+' of '+tiles.length;
    }
    if(btn){
      btn.hidden=filtered||tiles.length<=LIM;
      btn.textContent=open?'Show fewer \u2191':'Show all '+tiles.length+' versions \u2192';
    }
    if(empty) empty.hidden=m.length!==0;
  }
  if(q) q.addEventListener('input',run);
  var chips=document.querySelector('.ch1-chips');
  if(chips) chips.addEventListener('click',function(){setTimeout(run,0)});
  if(btn) btn.addEventListener('click',function(){open=!open;run()});
  if(window.matchMedia) window.matchMedia('(max-width:640px)').addEventListener('change',run);
  run();
}
armImages();
armSet();
armChar();
loadLive();
})();
