/* OPC Tonight T2 — page-local loader. Does not use home okL / HIDE_MIN. */
(function (root) {
  'use strict';
  var DATA_URL = '/data/listings/tonight.v4.json';
  var EPN = 'mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339217952&customid={c}&toolid=10001&mkevt=1';
  var REL = 'sponsored noopener';
  var PT = 'America/Los_Angeles';
  var TOP_KEYS = { schema: 1, page: 1, fetched_at: 1, auc_fetched_at: 1, window: 1, n: 1, auctions: 1 };
  var ROW_KEYS = { itm: 1, title: 1, price: 1, ship: 1, bids: 1, end: 1, seller: 1, img: 1, auction: 1, card: 1, chk: 1 };
  // schema.py ITM / CARDKEY / IMG (fullmatch)
  var RE_ITM = /^[0-9]{9,15}$/;
  var RE_CARD = /^[A-Za-z0-9]{1,60}$/;
  var RE_IMG = /^[A-Za-z0-9_~-]{8,40}$/;

var EPN='mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339217952&customid={c}&toolid=10001&mkevt=1',REL='sponsored noopener',
MSG='Live listings updating \u2014 search on eBay',NOTE=0,FB=[],CACHE={},
ITM=/^[0-9]{9,15}$/,IMG=/^[A-Za-z0-9_~-]{8,40}$/,SEL=/^[A-Za-z0-9_.*\-]{1,64}$/,CK=/^[A-Za-z0-9]{1,60}$/,CID=/^[A-Za-z0-9_]{1,40}$/,FRESH=216e5,HIDE=12e5,FIRE=5,
DENY={'__proto__':1,constructor:1,prototype:1},HOLDK={ST01x012xSPR:1,ST13x003x2AxWIN:1,Px007xCELEB:1,Px041xONLINExV2:1,Px106xWIN:1},
/*BLOCKKEYS r1: r7 curate_policy key-level bans + GM whole-number bans; never rendered in any zone*/BLKK={CHxOP05x119yp7:1,CHxOP09x051yp4:1,CHxOP09x051yp5:1,CHxOP09x093yp4:1,CHxOP16x011yp1:1,CHxST10x006yp2:1,CHxST16x004yp1:1,OP09x004xSPxGOLD:1,OP09x093xWANTED:1,OP09x119xSPxEN:1},WLP=0,WLM={},WLU='opc_itm_whitelist.json',BLKN=/^(?!(?:OP17x112xMANGA|OP17x118xSAA)$)(?:CHx|JPx)?(?:OP17x040|OP17x112|OP17x118|ST13x002)(?![0-9])/,/*/BLOCKKEYS*/
BAD=/[<>`{}\\\u0000-\u001f\u007f-\u009f\u00ad\u034f\u115f\u1160\u180e\u3164\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]|\udb40[\udc00-\udc7f]/;
/*SPAM-GEN*/var CONF={"\u0430": "a", "\u0432": "b", "\u0435": "e", "\u0451": "e", "\u043a": "k", "\u043c": "m", "\u043d": "h", "\u043e": "o", "\u0440": "p", "\u0441": "c", "\u0442": "t", "\u0443": "y", "\u0445": "x", "\u0456": "i", "\u0457": "i", "\u0458": "j", "\u0455": "s", "\u0501": "d", "\u051b": "q", "\u051d": "w", "\u0261": "g", "\u0251": "a", "\u03bf": "o", "\u03b1": "a", "\u03b2": "b", "\u03b5": "e", "\u03b9": "i", "\u03ba": "k", "\u03bd": "v", "\u03c1": "p", "\u03c4": "t", "\u03c5": "u", "\u03c7": "x", "\u03c9": "w", "\u0131": "i", "\u0269": "i", "\u2113": "l", "\u3002": ".", "\uff61": ".", "\u2024": ".", "\u2027": ".", "\u00b7": ".", "\u2022": ".", "\u2219": ".", "\u22c5": ".", "\uff20": "@", "\ufe6b": "@"},SAFE=[[new RegExp("([a-z])\\.d\\.(?=[a-z])","g"),"$1 d "],[new RegExp("\\bd\\.(?=[a-z])","g"),"d "],[new RegExp("\\bmr\\.2\\.bon\\.","g"),"mr 2 bon "],[new RegExp("\\bmr\\.(?=\\s*\\d)","g"),"mr "],[new RegExp("\\b(mr|mrs|ms|dr|jr|sr|st|vol|no|ver|ed|sp|alt|ft|pt|gem|mt|pr|ex|vs)\\.","g"),"$1 "]],SELU=new RegExp("^(?:https?|www)[.:]|^www|\\.(?:com|net|org|io|co|me|us|uk|ca|au|de|fr|jp|cn|ru|tv|cc|gg|ly|app|dev|shop|store|site|online|top|vip|club|link|live|xyz|info|biz)(?![\\s\\S])|\\.(?:com|co|net|org)\\.[a-z]{2}(?![\\s\\S])|\\.\\.|^\\.|\\.(?![\\s\\S])",'i'),SPAM=new RegExp("https?:|www\\.|\\b[a-z0-9][a-z0-9-]+\\.[a-z]{2,6}\\b(?!\\.?\\d)|\\b[a-z0-9]\\.(?:com|net|org|io|co|me|us|uk|ca|au|de|fr|jp|cn|ru|tv|cc|gg|ly|app|dev|shop|store|site|online|top|vip|club|link|live|xyz|info|biz)\\b|\\bdot\\s*(?:com|net|org)\\b|[(\\[]\\s*dot\\s*[)\\]]|@\\s*[a-z0-9_]|\\be[\\s._-]?mail\\b|\\b(?:g|hot|yahoo|proton)?mail\\s*(?:me|us)\\b|\\b(?:gmail|yahoo|hotmail|outlook|icloud|proton(?:mail|\\s*me)?|aol|gmx|ymail)\\b|\\blive\\s*(?:dot|\\.)\\s*com\\b|\\bat\\s+(?:gmail|yahoo|hotmail|outlook|icloud|proton\\w*|aol|gmx|ymail)\\b|\\b(?:telegram|whatsapp|instagram|insta|ig|discord|signal|snapchat|wechat|venmo|cashapp|zelle|paypal\\s*me)\\b|\\bt\\.me\\b|\\bwa\\.me\\b|(?:\\+?1[\\s.-]?)?\\(?\\b\\d{3}\\)?[\\s.-]\\d{3}[\\s.-]\\d{4}\\b",""),SPNS=new RegExp("[a-z0-9]\\.(?:com|net|org|io|gg|me|shop|store|xyz|co|us|ly|app)(?![a-z])",""),SPSQ=new RegExp("gmail|hotmail|yahoomail|icloud|protonmail|outlookcom|telegram|whatsapp|instagram|discord|snapchat|https?www|www[a-z0-9]{2,}(?:com|net|org)|[a-z0-9]{3,}dotcom","");function selOk(s){return typeof s==='string'&&SEL.test(s)&&!SELU.test(s)}function fold(t){t=t.normalize('NFKD').replace(/\p{Mn}/gu,'').toLowerCase();var o='',i,c;for(i=0;i<2;i++){o='';for(c of t)o+=CONF.hasOwnProperty(c)?CONF[c]:c;t=o}return t}function spam(t){var f=fold(t),k;for(k=0;k<SAFE.length;k++)f=f.replace(SAFE[k][0],SAFE[k][1]);return SPAM.test(f)||SPNS.test(f.replace(/[ \t\n\r\f\v\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]+/g,''))||SPSQ.test(f.replace(/[^a-z0-9]+/g,''))}/*/SPAM-GEN*/
function ckOk(c){return typeof c==='string'&&CK.test(c)&&!DENY[c]&&!HOLDK[c]&&(WLP===c||!BLKK[c])&&!BLKN.test(c)}
function tOk(t){return typeof t==='string'&&t.length>0&&t.length<=80&&t.normalize('NFKC')===t&&!BAD.test(t)&&!spam(t)}
function tnParse(s){ if(typeof s!=='string') return null; var t=Date.parse(s); return isNaN(t)?null:t; }
function tnPt(t){
  var f=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
  var o={}; f.formatToParts(new Date(t)).forEach(function(p){ if(p.type!=='literal') o[p.type]=p.value; });
  if(o.hour==='24') o.hour='00';
  return o;
}
function tnEpoch(y,m,d,h){
  var g=Date.UTC(y,m-1,d,h)+8*3600e3, i, p, diff;
  for(i=0;i<4;i++){
    p=tnPt(g);
    diff=Date.UTC(y,m-1,d,h)-Date.UTC(+p.year,+p.month-1,+p.day,+p.hour);
    if(!diff) return g;
    g+=diff;
  }
  return g;
}
function tnAdd(y,m,d,n){ var u=new Date(Date.UTC(y,m-1,d+n)); return [u.getUTCFullYear(),u.getUTCMonth()+1,u.getUTCDate()]; }
function tnDelta(y1,m1,d1,y0,m0,d0){ return Math.round((Date.UTC(y1,m1-1,d1)-Date.UTC(y0,m0-1,d0))/864e5); }
function tnPad(n){ return (n<10?'0':'')+n; }
function tnRng(h){ return (h-12)+'\u2013'+(h-11)+' PM'; }
function tnDateWord(y,m,d){
  var u=new Date(Date.UTC(y,m-1,d));
  var WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  var MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return WD[u.getUTCDay()]+', '+MO[m-1]+' '+d;
}
function tnSuffix(y,m,d,h,tz){
  if(!tz||tz==='America/Los_Angeles') return '';
  var start=tnEpoch(y,m,d,h), end=tnEpoch(y,m,d,h+1);
  function parts(t){
    var f=new Intl.DateTimeFormat('en-US',{timeZone:tz,hour:'numeric',minute:'2-digit',hour12:true,weekday:'short',year:'numeric',month:'2-digit',day:'2-digit'});
    var o={}; f.formatToParts(new Date(t)).forEach(function(p){ if(p.type!=='literal') o[p.type]=p.value; });
    return o;
  }
  function hm(o){ return o.minute==='00'?o.hour:(o.hour+':'+o.minute); }
  var a=parts(start), b=parts(end);
  var apA=String(a.dayPeriod||'').toUpperCase(), apB=String(b.dayPeriod||'').toUpperCase();
  var range=apA===apB?(hm(a)+'\u2013'+hm(b)+' '+apA):(hm(a)+' '+apA+'\u2013'+hm(b)+' '+apB);
  var pre=(a.year+'-'+a.month+'-'+a.day!==y+'-'+tnPad(m)+'-'+tnPad(d))?(a.weekday+' '):'';
  return ' ('+pre+range+' your time)';
}
function tnOk(r, fa){
  if(!r||r.auction!==true) return false;
  if(typeof r.itm!=='string'||!ITM.test(r.itm)) return false;
  if(!tOk(r.title)) return false;
  if(typeof r.price!=='number'||!(r.price>0&&r.price<=200000)) return false;
  if(!(r.seller===null||(typeof r.seller==='string'&&SEL.test(r.seller)))) return false;
  if(r.img!=null&&(typeof r.img!=='string'||!IMG.test(r.img))) return false;
  if(!ckOk(r.card)) return false;
  var end=tnParse(r.end);
  if(end==null||end>fa+864e6) return false;
  return true;
}
function tnEndsText(end, tz, dated){
  var s=fmtEnds(end, tz);
  if(!dated) return s; /*N20*/
  var p=tnPt(end.getTime());
  return 'Ends '+tnDateWord(+p.year,+p.month,+p.day)+' · '+s.slice(5);
}
function tnMap(L, now, tz, ended, fetchedAt, stale6, dated){
  var end=parseIso(L.end);
  var slot=ended?'tonight_result':'tonight_bid';
  var img=safeImg(L.img);
  var bidHref=safeLink(L.itm, L.card, slot);
  if(!bidHref) return null;
  var photoHref=img?safeLink(L.itm, L.card, 'tonight_photo'):'';
  return {
    itm:L.itm, title:L.title, card:L.card, img:img, seller:L.seller||null, ended:!!ended,
    endsText:ended?fmtEnded(end, tz):tnEndsText(end, tz, !!dated),
    countdown:ended||stale6?'':countdown(end, now), /*N17*/
    endingNow:!ended&&end.getTime()-now.getTime()>0&&end.getTime()-now.getTime()<20*60*1000,
    bidText:ended||stale6?'':bidLabel(L, fetchedAt), /*N17*/
    bidHref:bidHref, photoHref:photoHref,
    btnText:ended?'See result on eBay':'View on eBay'
  };
}


  function money(v) {
    return '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function href(itm, card, slot) {
    return 'https://www.ebay.com/itm/' + itm + '?' + EPN.replace('{c}', slot + '__' + card);
  }
  function safeLink(itm, card, slot) {
    if (typeof itm !== 'string' || typeof card !== 'string') return '';
    if (!RE_ITM.test(itm) || !RE_CARD.test(card)) return '';
    return href(itm, card, slot);
  }
  function safeImg(img) {
    return typeof img === 'string' && RE_IMG.test(img) ? img : null;
  }
  function parseIso(s) {
    if (typeof s !== 'string') return null;
    var t = Date.parse(s);
    return isNaN(t) ? null : new Date(t);
  }
  function pickCheckedAt(data, now) {
    var fa = parseIso(data.fetched_at);
    if (!fa) return null;
    var aa = parseIso(data.auc_fetched_at);
    if (!aa) return fa;
    if (aa.getTime() - now.getTime() > 5 * 60 * 1000) return fa;
    return aa.getTime() > fa.getTime() ? aa : fa;
  }
  function partsInTz(d, tz) {
    var f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    var o = {};
    f.formatToParts(d).forEach(function (p) {
      if (p.type !== 'literal') o[p.type] = p.value;
    });
    return o;
  }
  function fmtTimePT(d) {
    var p = partsInTz(d, PT);
    return p.hour + ':' + p.minute + ' ' + p.dayPeriod;
  }
  function visitorIsPT(tz) {
    return !tz || tz === PT;
  }
  function fmtEnds(end, tz) {
    var pt = fmtTimePT(end);
    var s = 'Ends ' + pt + ' PT';
    if (!visitorIsPT(tz)) {
      var p = partsInTz(end, tz);
      var q = partsInTz(end, PT);
      var pre = (p.year !== q.year || p.month !== q.month || p.day !== q.day) ? (p.weekday + ' ') : '';
      s += ' (' + pre + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' your time)';
    }
    return s;
  }
  function fmtEnded(end, tz) {
    var pt = fmtTimePT(end);
    var s = 'Ended ' + pt + ' PT';
    if (!visitorIsPT(tz)) {
      var p = partsInTz(end, tz);
      var q = partsInTz(end, PT);
      var pre = (p.year !== q.year || p.month !== q.month || p.day !== q.day) ? (p.weekday + ' ') : '';
      s += ' (' + pre + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' your time)';
    }
    return s;
  }
  function fmtChecked(fetchedAt) {
    return (
      'Bids last checked at ' +
      fmtTimePT(fetchedAt) +
      ' PT. Bids can rise until the auction ends, so open eBay for the live price.'
    );
  }
  function countdown(end, now) {
    var ms = end.getTime() - now.getTime();
    if (ms < 60000) return 'in <1m';
    var m = Math.floor(ms / 60000);
    if (m < 60) return 'in ' + m + 'm';
    var h = Math.floor(m / 60);
    var rm = m % 60;
    return 'in ' + h + 'h ' + rm + 'm';
  }
  function ptDayKey(d) {
    var p = partsInTz(d, PT);
    return p.year + '-' + p.month + '-' + p.day;
  }
  function ptHourMinute(d) {
    var p = partsInTz(d, PT);
    var h = parseInt(p.hour, 10);
    if (p.dayPeriod === 'PM' && h !== 12) h += 12;
    if (p.dayPeriod === 'AM' && h === 12) h = 0;
    return { h: h, m: parseInt(p.minute, 10) };
  }
  function isClosed(now, windowStart) {
    var hm = ptHourMinute(now);
    var closedByClock = hm.h > 21 || (hm.h === 21 && hm.m >= 0);
    // BRIEF: closed = now_PT >= today 21:00 OR window.start PT date > today PT date
    var today = ptDayKey(now);
    var wday = windowStart ? ptDayKey(windowStart) : today;
    return closedByClock || wday > today;
  }
  function groupAuctions(auctions, now, windowStart) {
    var closed = isClosed(now, windowStart);
    var next_two = [],
      later = [],
      tomorrow = [],
      just_ended = [];
    (auctions || []).forEach(function (L) {
      var end = parseIso(L.end);
      if (!end) return;
      if (now.getTime() >= end.getTime()) just_ended.push(L);
      else if (!closed && end.getTime() - now.getTime() <= 2 * 3600 * 1000) next_two.push(L);
      else if (!closed) later.push(L);
      else tomorrow.push(L);
    });
    return { closed: closed, next_two: next_two, later: later, tomorrow: tomorrow, just_ended: just_ended };
  }
function shapeOk(d){
  if(!d||typeof d!=='object'||Array.isArray(d)) return false;
  if(d.schema!==4||d.page!=='tonight') return false;
  if(!parseIso(d.fetched_at)) return false;
  if(d.evening!=null&&!Array.isArray(d.evening)) return false;
  if(d.later!=null&&!Array.isArray(d.later)) return false;
  if(d.evening==null&&!Array.isArray(d.auctions)) return false;
  return true;
}

  function bidLabel(L, fetchedAt) {
    var n = L.bids;
    var bidsTxt = n === 1 ? '1 bid' : (n == null ? '0 bids' : n + ' bids');
    return 'Bid ' + money(L.price) + ' · ' + bidsTxt + ' · checked ' + fmtTimePT(fetchedAt);
  }
  function endingNow(end, now) {
    var ms = end.getTime() - now.getTime();
    return ms > 0 && ms < 20 * 60 * 1000;
  }

function renderModel(data, now, tz){
  tz=tz||PT;
  var empty={ok:false,closed:false,stale3:false,stale6:false,checkedLine:'',quiet:'',zero:'No checked PSA 10 auctions end between 5 and 9 PM Pacific tonight.',groups:[],liveCount:0};
  if(!shapeOk(data)) return empty;
  var fa=parseIso(data.fetched_at);
  if(!fa||fa.getTime()-now.getTime()>5*60*1000) return empty;
  var fetchedAt=pickCheckedAt(data, now)||fa;
  var age=now.getTime()-fetchedAt.getTime();
  var stale6=age>6*3600*1000;
  var evening=Array.isArray(data.evening)?data.evening:(Array.isArray(data.auctions)?data.auctions:[]);
  var laterSrc=Array.isArray(data.later)?data.later:[];
  var p=tnPt(now.getTime()), y=+p.year, m=+p.month, d=+p.day, hour=+p.hour;
  var seen={}, live=[], ended=[], later=[], i, r, end, s, row, by={}, days={}, di, h, slots, g, title, delta;
  for(i=0;i<evening.length;i++){
    r=evening[i];
    if(!tnOk(r, fa.getTime())||seen[r.itm]) continue;
    end=tnParse(r.end);
    seen[r.itm]=1;
    if(end>now.getTime()){
      s=tnPt(end);
      if(+s.hour>=17&&+s.hour<=20) live.push(r);
    }else if(+tnPt(end).year===y&&+tnPt(end).month===m&&+tnPt(end).day===d){
      ended.push(r);
    }
  }
  for(i=0;i<laterSrc.length;i++){
    r=laterSrc[i];
    if(!tnOk(r, fa.getTime())||seen[r.itm]) continue;
    end=tnParse(r.end);
    if(end<=now.getTime()) continue;
    seen[r.itm]=1; later.push(r);
  }
  function byEnd(a,b){ return tnParse(a.end)-tnParse(b.end)||(a.itm<b.itm?-1:a.itm>b.itm?1:0); }
  live.sort(byEnd); ended.sort(byEnd); later.sort(byEnd);
  for(i=0;i<live.length;i++){
    s=tnPt(tnParse(live[i].end));
    var dk=s.year+'-'+s.month+'-'+s.day;
    (by[dk]=by[dk]||{})[s.hour]=(by[dk][s.hour]||[]);
    by[dk][s.hour].push(live[i]);
    by[dk].y=+s.year; by[dk].m=+s.month; by[dk].d=+s.day;
  }
  if(hour<21) days[y+'-'+tnPad(m)+'-'+tnPad(d)]=[y,m,d];
  var tom=tnAdd(y,m,d,1);
  days[tom[0]+'-'+tnPad(tom[1])+'-'+tnPad(tom[2])]=tom;
  for(dk in by) if(Object.prototype.hasOwnProperty.call(by,dk)) days[dk]=[by[dk].y,by[dk].m,by[dk].d];
  var keys=Object.keys(days).sort();
  var groups=[], n=0;
  for(di=0;di<keys.length;di++){
    var parts=days[keys[di]];
    if(parts[0]===y&&parts[1]===m&&parts[2]===d&&hour>=21) continue;
    delta=tnDelta(parts[0],parts[1],parts[2],y,m,d);
    title=delta===0?'Tonight':(delta===1?'Tomorrow evening':(tnDateWord(parts[0],parts[1],parts[2])+' evening'));
    slots=[];
    var bucket=by[keys[di]]||{};
    for(h=17;h<=20;h++){
      var arr=bucket[tnPad(h)]||bucket[String(h)]||[];
      if(!arr.length) continue;
      var rows=[];
      for(i=0;i<arr.length;i++){ row=tnMap(arr[i], now, tz, false, fetchedAt, stale6, title!=='Tonight'&&title!=='Tomorrow evening'); if(row) rows.push(row); }
      if(!rows.length) continue;
      slots.push({label:tnRng(h)+' PT'+tnSuffix(parts[0],parts[1],parts[2],h,tz), rows:rows});
      n+=rows.length;
    }
    groups.push({title:title, empty:!slots.length, slots:slots, rows:[], sub:''});
  }
  if(later.length){
    var lr=[];
    for(i=0;i<later.length;i++){ row=tnMap(later[i], now, tz, false, fetchedAt, stale6, true); if(row) lr.push(row); }
    if(lr.length){
      groups.push({title:'Later', sub:'Other checked auctions, soonest first.', empty:false, slots:[{label:'', rows:lr}], rows:lr});
      n+=lr.length;
    }
  }
  if(ended.length){
    var er=[];
    for(i=0;i<ended.length;i++){ row=tnMap(ended[i], now, tz, true, fetchedAt, stale6, false); if(row) er.push(row); }
    if(er.length) groups.push({title:'Just ended', empty:false, slots:[{label:'', rows:er}], rows:er, ended:true});
    n+=er.length;
  }
  if(live.length===0&&later.length===0&&ended.length===0){ groups=[]; n=0; }
  var tonightLive=0, tomorrowLive=0, endedN=0, laterN=0, gi, gc, si, slots;
  function groupCount(g){
    var c=0; slots=g.slots||[];
    for(si=0;si<slots.length;si++) c+=(slots[si].rows||[]).length;
    return c;
  }
  for(gi=0;gi<groups.length;gi++){
    gc=groupCount(groups[gi]);
    if(groups[gi].ended) endedN+=gc;
    else if(groups[gi].title==='Tonight') tonightLive+=gc;
    else if(groups[gi].title==='Tomorrow evening') tomorrowLive+=gc;
    else if(groups[gi].title==='Later') laterN+=gc;
  }
  var closed=hour>=21;
  var quiet='', zero='';
  if(!closed&&tonightLive===0) zero='No checked PSA 10 auctions end between 5 and 9 PM Pacific tonight.'; /*N16*/
  else if(!closed&&tonightLive>=1&&tonightLive<3) quiet='A quiet evening: '+tonightLive+' checked auctions end tonight.';
  if(closed&&tomorrowLive===0&&endedN===0) zero='No checked PSA 10 auctions end between 5 and 9 PM Pacific tomorrow.'; /*N16*/
  if(!groups.length&&!n){
    return {ok:false,closed:closed,stale3:age>3*3600*1000,stale6:stale6,checkedLine:'',quiet:quiet,zero:zero,groups:[],liveCount:0};
  }
  return {ok:true, closed:closed, stale3:age>3*3600*1000, stale6:stale6, checkedLine:fmtChecked(fetchedAt), quiet:quiet, zero:zero, groups:groups, liveCount:n, fetchedAt:fetchedAt};
}


  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs)
      for (var k in attrs)
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  /* B2③: first paint builds; later ticks patch in place (no list wipe). */
  var ui = { painted: false, tz: PT, rows: {} };
  // P1: fixed group order when inserting newly appeared sections
  var GROUP_ORDER = ['Next 2 hours', 'Later tonight', 'Tomorrow evening', 'Just ended'];
  // N1: status children insert in same order as a fresh paint
  var STATUS_ORDER = ['tn-closed', 'tn-checked', 'tn-stale', 'tn-quiet', 'tn-zero', 'tn-browse'];

  function groupRank(title) {
    var i = GROUP_ORDER.indexOf(title);
    return i < 0 ? 999 : i;
  }

  function findGroupInsertBefore(list, title) {
    var rank = groupRank(title);
    var heads = list.querySelectorAll(':scope > h2.tn-h2');
    var i;
    for (i = 0; i < heads.length; i++) {
      if (groupRank(heads[i].textContent) > rank) return heads[i];
    }
    var ended = list.querySelector(':scope > details.tn-ended');
    if (ended && groupRank('Just ended') > rank) return ended;
    return null;
  }

  function upsertStatusChild(status, id, tag, className, text, extra) {
    var node = document.getElementById(id);
    if (!text) {
      if (node && node.parentNode === status) status.removeChild(node);
      return null;
    }
    if (!node || node.parentNode !== status) {
      node = el(tag, { id: id, class: className });
      if (extra)
        for (var k in extra)
          if (Object.prototype.hasOwnProperty.call(extra, k)) node.setAttribute(k, extra[k]);
      var rank = STATUS_ORDER.indexOf(id);
      var before = null;
      var j;
      for (j = 0; j < STATUS_ORDER.length; j++) {
        if (j <= rank) continue;
        var sib = document.getElementById(STATUS_ORDER[j]);
        if (sib && sib.parentNode === status) {
          before = sib;
          break;
        }
      }
      if (before) status.insertBefore(node, before);
      else status.appendChild(node);
    }
    setText(node, text);
    return node;
  }

  function updateStatus(model) {
    var status = document.getElementById('tn-status');
    if (!status) return status;
    upsertStatusChild(status, 'tn-closed', 'p', 'tn-closed', model.closed ? "Tonight's window has closed" : '');
    upsertStatusChild(status, 'tn-checked', 'p', 'tn-checked', model.ok && model.checkedLine ? model.checkedLine : '');
    upsertStatusChild(
      status,
      'tn-stale',
      'p',
      'tn-stale',
      model.stale3 ? 'This list may be out of date. Open eBay for current bids.' : ''
    );
    upsertStatusChild(status, 'tn-quiet', 'p', 'tn-quiet', model.quiet || '');
    upsertStatusChild(status, 'tn-zero', 'p', 'tn-zero', model.zero || '');
    var browseTxt = model.zero && /tonight/.test(model.zero) ? 'Browse the Card Database' : '';
    var browse = upsertStatusChild(status, 'tn-browse', 'a', 'tn-browse', browseTxt, browseTxt ? { href: '../sets/' } : null);
    if (browse && browseTxt) browse.setAttribute('href', '../sets/');
    return status;
  }

  function rowEl(r) {
    var ended = !!r.ended;
    var row = el('article', { class: 'tn-row' + (ended ? ' is-ended' : ''), 'data-itm': r.itm });
    var media = el('div', { class: 'tn-media' });
    if (r.img && r.photoHref) {
      var a = el('a', { href: r.photoHref, rel: REL, target: '_blank', class: 'tn-photo' });
      var u = 'https://i.ebayimg.com/images/g/' + r.img + '/s-l';
      a.appendChild(
        el('img', {
          src: u + '500.jpg',
          srcset: u + '500.jpg 500w, ' + u + '1000.jpg 1000w',
          alt: 'eBay listing photo',
          loading: 'lazy',
          decoding: 'async',
          width: '120',
          height: '160',
          referrerpolicy: 'no-referrer'
        })
      );
      media.appendChild(a);
      media.appendChild(
        el('p', { class: 'tn-credit' }, 'Photo: eBay listing' + (r.seller ? ' by ' + r.seller : ''))
      );
    } else {
      media.appendChild(el('div', { class: 'tn-ph', 'aria-hidden': 'true' }, r.card));
    }
    row.appendChild(media);
    var mid = el('div', { class: 'tn-mid' });
    mid.appendChild(el('p', { class: 'tn-title', title: r.title }, r.title));
    mid.appendChild(el('p', { class: 'tn-card' }, r.card));
    var meta = el('p', { class: 'tn-meta' });
    meta.appendChild(el('span', { class: 'tn-ends' }, r.endsText));
    if (r.countdown) {
      meta.appendChild(document.createTextNode(' · '));
      meta.appendChild(el('span', { class: 'tn-cd' }, r.countdown));
    }
    if (r.endingNow) {
      meta.appendChild(document.createTextNode(' '));
      meta.appendChild(el('span', { class: 'tn-now' }, 'Ending now'));
    }
    mid.appendChild(meta);
    row.appendChild(mid);
    var right = el('div', { class: 'tn-right' });
    if (r.bidText) right.appendChild(el('p', { class: 'tn-bid' }, r.bidText));
    if (r.bidHref) {
      right.appendChild(el('a', { href: r.bidHref, rel: REL, target: '_blank', class: 'tn-btn' }, r.btnText));
    } else {
      right.appendChild(el('span', { class: 'tn-btn tn-btn-nolink' }, r.btnText));
    }
    row.appendChild(right);
    return row;
  }

  function syncMeta(row, r) {
    var meta = row.querySelector('.tn-meta');
    if (!meta) return;
    var ends = meta.querySelector('.tn-ends');
    if (!ends) {
      ends = el('span', { class: 'tn-ends' }, r.endsText);
      meta.insertBefore(ends, meta.firstChild);
    } else setText(ends, r.endsText);
    var cd = meta.querySelector('.tn-cd');
    if (r.countdown) {
      if (!cd) {
        meta.appendChild(document.createTextNode(' · '));
        meta.appendChild(el('span', { class: 'tn-cd' }, r.countdown));
      } else setText(cd, r.countdown);
    } else if (cd) {
      var prev = cd.previousSibling;
      if (prev && prev.nodeType === 3) meta.removeChild(prev);
      meta.removeChild(cd);
    }
    var nowMark = meta.querySelector('.tn-now');
    if (r.endingNow) {
      if (!nowMark) {
        meta.appendChild(document.createTextNode(' '));
        meta.appendChild(el('span', { class: 'tn-now' }, 'Ending now'));
      }
    } else if (nowMark) {
      var p2 = nowMark.previousSibling;
      if (p2 && p2.nodeType === 3 && /^\s*$/.test(p2.textContent)) meta.removeChild(p2);
      meta.removeChild(nowMark);
    }
  }

  function syncRight(row, r) {
    var right = row.querySelector('.tn-right');
    if (!right) return;
    var bid = right.querySelector('.tn-bid');
    if (r.bidText) {
      if (!bid) {
        bid = el('p', { class: 'tn-bid' }, r.bidText);
        right.insertBefore(bid, right.firstChild);
      } else setText(bid, r.bidText);
    } else if (bid) {
      right.removeChild(bid);
    }
    var btn = right.querySelector('.tn-btn');
    if (r.bidHref) {
      if (!btn || btn.tagName !== 'A') {
        if (btn) right.removeChild(btn);
        btn = el('a', { href: r.bidHref, rel: REL, target: '_blank', class: 'tn-btn' }, r.btnText);
        right.appendChild(btn);
      } else {
        if (btn.getAttribute('href') !== r.bidHref) btn.setAttribute('href', r.bidHref);
        setText(btn, r.btnText);
      }
    } else {
      if (!btn || btn.tagName === 'A') {
        if (btn) right.removeChild(btn);
        btn = el('span', { class: 'tn-btn tn-btn-nolink' }, r.btnText);
        right.appendChild(btn);
      } else setText(btn, r.btnText);
    }
  }

  function syncRow(row, r) {
    if (r.ended) row.classList.add('is-ended');
    else row.classList.remove('is-ended');
    syncMeta(row, r);
    syncRight(row, r);
  }

  function ensureLiveGroup(list, title) {
    var heads = list.querySelectorAll(':scope > h2.tn-h2');
    var i, h2, wrap;
    for (i = 0; i < heads.length; i++) {
      if (heads[i].textContent === title) {
        h2 = heads[i];
        wrap = h2.nextElementSibling;
        if (!wrap || !wrap.classList.contains('tn-group')) {
          wrap = el('div', { class: 'tn-group' });
          list.insertBefore(wrap, h2.nextSibling);
        }
        return { h2: h2, wrap: wrap };
      }
    }
    h2 = el('h2', { class: 'tn-h2' }, title);
    wrap = el('div', { class: 'tn-group' });
    var before = findGroupInsertBefore(list, title);
    if (before) {
      list.insertBefore(h2, before);
      list.insertBefore(wrap, before);
    } else {
      list.appendChild(h2);
      list.appendChild(wrap);
    }
    return { h2: h2, wrap: wrap };
  }

  function ensureEnded(list, endedWasOpen) {
    var det = list.querySelector(':scope > details.tn-ended');
    if (!det) {
      det = el('details', { class: 'tn-ended' });
      det.appendChild(el('summary', null, 'Just ended'));
      det.appendChild(el('div', { class: 'tn-ended-body' }));
      list.appendChild(det);
      if (endedWasOpen) det.open = true;
    } else {
      if (endedWasOpen) det.open = true;
      if (det.nextSibling) list.appendChild(det); // keep Just ended last
    }
    var box = det.querySelector('.tn-ended-body');
    if (!box) {
      box = el('div', { class: 'tn-ended-body' });
      det.appendChild(box);
    }
    return { det: det, box: box };
  }

  function pruneEmptyLiveGroups(list) {
    var heads = Array.prototype.slice.call(list.querySelectorAll(':scope > h2.tn-h2'));
    heads.forEach(function (h2) {
      var wrap = h2.nextElementSibling;
      if (wrap && wrap.classList.contains('tn-group') && !wrap.querySelector('article.tn-row')) {
        list.removeChild(wrap);
        list.removeChild(h2);
      }
    });
  }

function paintListFull(model){
  var list=document.getElementById('tn-list');
  if(!list) return;
  var prevEnded=list.querySelector('details.tn-ended');
  var endedWasOpen=!!(prevEnded&&prevEnded.open);
  list.textContent='';
  ui.rows={};
  (model.groups||[]).forEach(function(g){
    if(g.ended){
      var ended=ensureEnded(list, endedWasOpen);
      (g.slots&&g.slots[0]?g.slots[0].rows:g.rows).forEach(function(r){
        var row=rowEl(r); ui.rows[r.itm]=row; ended.box.appendChild(row);
      });
      if(endedWasOpen) ended.det.open=true;
      return;
    }
    list.appendChild(el('h2',{class:'tn-h2'}, g.title));
    if(g.sub) list.appendChild(el('p',{class:'tn-sub'}, g.sub));
    if(g.empty){
      list.appendChild(el('p',{class:'tn-empty'}, 'No auctions listed for this evening yet.'));
      return;
    }
    var wrap=el('div',{class:'tn-group'});
    list.appendChild(wrap);
    (g.slots||[]).forEach(function(s){
      if(s.label) wrap.appendChild(el('h3',{class:'tn-slot'}, s.label));
      (s.rows||[]).forEach(function(r){
        var row=rowEl(r); ui.rows[r.itm]=row; wrap.appendChild(row);
      });
    });
  });
}


  function patchList(model) {
    var list = document.getElementById('tn-list');
    if (!list) return;
    var prevEnded = list.querySelector('details.tn-ended');
    var endedWasOpen = !!(prevEnded && prevEnded.open);
    var seen = {};
    (model.groups || []).forEach(function (g) {
      var parent;
      if (g.ended) {
        parent = ensureEnded(list, endedWasOpen).box;
      } else {
        parent = ensureLiveGroup(list, g.title).wrap;
      }
      g.rows.forEach(function (r) {
        seen[r.itm] = 1;
        var row = ui.rows[r.itm];
        if (!row) {
          row = rowEl(r);
          ui.rows[r.itm] = row;
        } else {
          syncRow(row, r);
        }
        if (row.parentNode !== parent) parent.appendChild(row); // move, do not clone
      });
    });
    Object.keys(ui.rows).forEach(function (itm) {
      if (!seen[itm]) {
        var dead = ui.rows[itm];
        if (dead && dead.parentNode) dead.parentNode.removeChild(dead);
        delete ui.rows[itm];
      }
    });
    pruneEmptyLiveGroups(list);
    var det = list.querySelector('details.tn-ended');
    if (det) {
      var box = det.querySelector('.tn-ended-body');
      if (!box || !box.querySelector('article.tn-row')) {
        list.removeChild(det);
      } else if (endedWasOpen) {
        det.open = true;
      }
    }
  }

  function renderDom(model) {
    updateStatus(model);
    paintListFull(model);
    ui.painted = true;
  }

function applyModel(model, force){
  updateStatus(model);
  paintListFull(model);
  ui.painted=true;
}


  function paintEmpty(closed) {
    ui.painted = false;
    applyModel(
      {
        ok: false,
        closed: !!closed,
        stale3: false,
        stale6: false,
        checkedLine: '',
        quiet: '',
        zero: closed
          ? 'No checked PSA 10 auctions end between 5 and 9 PM Pacific tomorrow.'
          : 'No checked PSA 10 auctions end between 5 and 9 PM Pacific tonight.',
        groups: []
      },
      true
    );
  }

  function paint(data, now, force) {
    now = now || new Date();
    if (!data) {
      paintEmpty(false);
      return null;
    }
    var model = renderModel(data, now, ui.tz);
    applyModel(model, !!force);
    return model;
  }

  function boot() {
    if (!document.getElementById('tn-list')) return;
    try {
      ui.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || PT;
    } catch (e) {
      ui.tz = PT;
    }
    function tick(data) {
      paint(data, new Date(), false);
    }
    fetch(DATA_URL, { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw 0;
        return r.json();
      })
      .then(function (d) {
        if (!shapeOk(d)) {
          paintEmpty(false);
          return;
        }
        paint(d, new Date(), true);
        setInterval(function () {
          tick(d);
        }, 30000);
      })
      .catch(function () {
        paintEmpty(false);
      });
  }

  var api = {
    DATA_URL: DATA_URL,
    money: money,
    href: href,
    safeLink: safeLink,
    safeImg: safeImg,
    countdown: countdown,
    fmtTimePT: fmtTimePT,
    fmtEnds: fmtEnds,
    fmtEnded: fmtEnded,
    fmtChecked: fmtChecked,
    isClosed: isClosed,
    groupAuctions: groupAuctions,
    renderModel: renderModel,
    renderDom: renderDom,
    applyModel: applyModel,
    patchList: patchList,
    paint: paint,
    shapeOk: shapeOk,
    bidLabel: bidLabel,
    REL: REL,
    PT: PT,
    RE_ITM: RE_ITM,
    RE_CARD: RE_CARD,
    RE_IMG: RE_IMG,
    ui: ui
  };
  root.OPC_TONIGHT = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
