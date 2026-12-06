/* SETPAGE-LAYOUT-1 start: set pages (main.sp1) only; every other page runs the original 10 lines below unchanged */
if(document.querySelector('main.sp1')){(function(){
var LIM=30,doc=document,UC=['DON!!','Event','No card number'];
[].forEach.call(doc.querySelectorAll('a.sp1-live[data-sp1-live]'),function(a){var s=a.getAttribute('data-sp1-live');if(!/^[a-z0-9-]+$/.test(s)||!window.fetch)return;
fetch('../../data/listings/cards/'+s+'.v4.json',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(d){if(!d||!d.cards||typeof d.cards!=='object')return;var now=Date.now(),n=0;
Object.keys(d.cards).forEach(function(k){var c=d.cards[k]||{};['bin','auc'].forEach(function(f){(Array.isArray(c[f])?c[f]:[]).forEach(function(x){var e=x&&typeof x.exp==='string'?Date.parse(x.exp):NaN;if(e>now)n++})})});
if(n>=1){a.textContent=n+' live';a.hidden=false}}).catch(function(){})});
(function(){var im=doc.querySelectorAll('img.sp1-ci');if(!im.length)return;function rm(i){if(i.parentNode)i.parentNode.removeChild(i);if(!doc.querySelector('img.sp1-ci')){var p=doc.querySelector('.sp1-cisrc');if(p&&p.parentNode)p.parentNode.removeChild(p)}}[].forEach.call(im,function(i){if(i.complete&&i.naturalWidth===0&&i.getAttribute('loading')!=='lazy')rm(i);else i.addEventListener('error',function(){rm(i)})});if(window.fetch)fetch('../../assets/opchase-cardimg.json',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null}).then(function(d){if(!d||d.on!==true)[].forEach.call(doc.querySelectorAll('img.sp1-ci'),rm)})})();
var q=doc.getElementById('q'),t=doc.getElementById('cl');if(!q||!t)return;
var tb=t.tBodies[0],tpl=doc.getElementById('cl-rest'),more=doc.getElementById('cl-more'),fn=doc.getElementById('fn'),btn=doc.getElementById('sp1-more');
if(btn&&+btn.getAttribute('data-lim')>0)LIM=+btn.getAttribute('data-lim');
if(tpl){tb.appendChild(tpl.content);tpl.remove();if(more&&more.parentNode)more.parentNode.remove()}
var rows=[].slice.call(tb.rows),sel=['fg','fc','ft','fv'].map(function(i){return doc.getElementById(i)}),key={fg:'g',fc:'c',ft:'t',fv:'v'};
var fg=sel[0],fg0=fg?fg.value:'',chips=[].slice.call(doc.querySelectorAll('.sp1-rchips button[data-k]')),ck='',open=false;
var N=btn?+btn.getAttribute('data-n'):0;if(!N){N=0;rows.forEach(function(r){if(UC.indexOf(r.getAttribute('data-k'))<0&&(!fg0||r.getAttribute('data-g')===fg0))N++})}
var ec=[].slice.call(t.querySelectorAll('td[data-l="PSA 10"]'));if(ec.length&&ec.every(function(c){return !c.textContent.trim()&&!c.children.length})){ec.forEach(function(c){c.style.display='none'});[].forEach.call(t.tHead.rows[0].cells,function(h){if(h.textContent.trim()==='On eBay')h.style.display='none'})}
function active(){return !!(ck||q.value.trim()||sel.some(function(e){return e&&(e===fg?e.value!==fg0:e.value)}))}
function run(){var s=q.value.trim().toLowerCase(),act=active(),m=[];
rows.forEach(function(r){var k=r.getAttribute('data-k')||'',ok=ck?k===ck:UC.indexOf(k)<0;
if(ok&&s)ok=(r.getAttribute('data-s')||r.textContent.toLowerCase()).indexOf(s)>=0;
sel.forEach(function(e){if(ok&&e&&e.value){var v=r.getAttribute('data-'+key[e.id])||'';ok=e.id==='fc'?(' '+v+' ').indexOf(' '+e.value+' ')>=0:v===e.value}});
if(ok)m.push(r);r.style.display='none'});
var show=act||open?m:m.slice(0,LIM);show.forEach(function(r){r.style.display=''});
if(fn)fn.textContent=act?('Showing '+m.length+' matching cards'):('Showing '+show.length+' of '+N);
if(btn){btn.hidden=act||N<=LIM;btn.textContent=open?'Show fewer \u2191':'Show all '+N+' cards \u2193'}}
chips.forEach(function(b){b.addEventListener('click',function(){ck=b.getAttribute('data-k')||'';chips.forEach(function(x){var on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on?'true':'false')});run()})});
q.addEventListener('input',run);sel.forEach(function(e){if(e)e.addEventListener('change',run)});
if(btn)btn.addEventListener('click',function(){open=!open;run();if(!open){var l=doc.getElementById('list');if(l&&l.scrollIntoView)l.scrollIntoView()}});
run()})()}else if(document.querySelector('main.cp1')){(function(){
var doc=document;
function parkCardImg(node){
  if(!node||!node.parentNode)return;
  var art=node.closest?node.closest('article.pcard'):null;
  if(!art)return;
  var side=art.querySelector(':scope > .pcard-side')||art.querySelector('.pcard-side');
  if(!side||node.parentNode===side)return;
  side.insertBefore(node,side.firstChild);
}
function parkAllCardImg(){
  [].forEach.call(doc.querySelectorAll('article.pcard > [data-opc-cardimg]'),parkCardImg);
}
parkAllCardImg();
if(window.MutationObserver){
  var parkRoot=doc.getElementById('printings')||doc.body;
  if(parkRoot){
    var parkOb=new MutationObserver(function(){parkAllCardImg()});
    parkOb.observe(parkRoot,{childList:true,subtree:true});
  }
}
function fresh(d){var t=Date.parse(d&&d.fetched_at);return isFinite(t)&& (Date.now()-t)<=6*60*60*1000}
function nOf(d,key){if(!d||d.schema!==4||!d.cards)return 0;var now=Date.now(),n=0,keys=key?[key]:Object.keys(d.cards);
keys.forEach(function(k){var c=d.cards[k]||{};
function add(arr,auc){(Array.isArray(arr)?arr:[]).forEach(function(x){if(!x)return;var e=Date.parse(x.exp);if(!(e>now))return;if(auc){var z=Date.parse(x.end);if(!(z-20*60*1000>now))return}n++})}
add(c.bin,0);add(c.auc,1)});return n}
var links=[].slice.call(doc.querySelectorAll('a.cp1-live[data-cp1-src]'));
var srcs={};links.forEach(function(a){srcs[a.getAttribute('data-cp1-src')]=1});
var urls=Object.keys(srcs);
function apply(map,stale){
if(stale)return;
var rows=[];
[].forEach.call(doc.querySelectorAll('article.pcard'),function(art){
var a=art.querySelector('a.cp1-live');if(!a)return;
var src=a.getAttribute('data-cp1-src'),d=map[src];if(!d||!fresh(d))return;
var n=nOf(d,a.getAttribute('data-cp1-key'));if(n<1)return;
if(a.classList.contains('cp1-ph')){var s=a.querySelector('.cp1-n');if(s){s.textContent=n+' live · ';s.hidden=false}}
else{a.hidden=false;a.textContent=n+' live'}
var nameEl=art.querySelector('.pcard-v');
rows.push({id:art.id,name:nameEl?(nameEl.textContent||'').replace(/\s+/g,' ').trim():art.id})});
var jump=doc.querySelector('p.cp1-jump');if(!jump||!rows.length)return;
var k=rows.length,show=rows.slice(0,4);
jump.textContent='';
jump.appendChild(doc.createTextNode((k===1?'1 version has live listings: ':k+' versions have live listings: ')));
show.forEach(function(r,i){if(i)jump.appendChild(doc.createTextNode(' · '));
var link=doc.createElement('a');link.href='#'+r.id;var label=r.name;
if(label.length>28){link.textContent=label.slice(0,27)+'\u2026';link.title=label}else link.textContent=label;
jump.appendChild(link)});
if(k>4)jump.appendChild(doc.createTextNode(' · +'+(k-4)+' more'));
jump.hidden=false}
if(window.fetch&&urls.length){Promise.all(urls.map(function(u){return fetch(u,{cache:'no-cache'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null}).then(function(d){return [u,d]})})).then(function(pairs){
var map={},stale=false;pairs.forEach(function(p){map[p[0]]=p[1];if(p[1]&&p[1].schema===4&&!fresh(p[1]))stale=true});
if(stale)return;apply(map,false)})}
var box=doc.getElementById('printings'),line=doc.querySelector('p.cp1-imgsrc');
if(box&&line&&window.MutationObserver){var done=false;function stop(ob,t){if(done)return;done=true;ob.disconnect();clearTimeout(t)}
var ob=new MutationObserver(function(){if(box.querySelector('[data-opc-cardimg] img')){line.hidden=false;stop(ob,timer)}});
ob.observe(box,{childList:true,subtree:true});
var timer=setTimeout(function(){stop(ob,timer)},10000);
if(box.querySelector('[data-opc-cardimg] img')){line.hidden=false;stop(ob,timer)}}
var lastImg=null,dlg=null;
function zoom(img){lastImg=img;if(!dlg){dlg=doc.createElement('dialog');dlg.className='cp1-zoom';
var b=doc.createElement('button');b.type='button';b.className='cp1-zoom-x';b.textContent='Close';
var im=doc.createElement('img');var p=doc.createElement('p');p.textContent='Image \u00a9 Bandai Namco / One Piece Card Game';
b.addEventListener('click',function(){dlg.close()});
dlg.addEventListener('click',function(ev){if(ev.target===dlg)dlg.close()});
dlg.addEventListener('close',function(){if(lastImg&&lastImg.focus)lastImg.focus()});
dlg.appendChild(b);dlg.appendChild(im);dlg.appendChild(p);doc.body.appendChild(dlg)}
var im2=dlg.querySelector('img');im2.src=img.currentSrc||img.src;im2.alt=img.alt||'';
if(img.tabIndex<0)img.tabIndex=0;dlg.showModal()}
doc.addEventListener('click',function(ev){var t=ev.target;if(t&&t.tagName==='IMG'&&t.closest&&t.closest('.cp1 [data-opc-cardimg]')){ev.preventDefault();zoom(t)}});
})()}else
if(document.querySelector('main.ch1')){(function(){
var doc=document,M=doc.querySelector('main.ch1');M.classList.add('js');
var chips=doc.querySelector('.ch1-chips');if(chips)chips.hidden=false;
var g='all';
function rows(){return [].slice.call(doc.querySelectorAll('#shop-ebay .ch1-rows>li'))}
function trs(){return [].slice.call(doc.querySelectorAll('#cl tbody tr'))}
function showShop(){
  var vis=rows().filter(function(li){return g==='all'||li.getAttribute('data-g')===g});
  rows().forEach(function(li){li.hidden=true});
  var lim=5,open=!!doc.querySelector('#shop-ebay .ch1-all[data-open="1"]');
  var keep=vis;
  if(!open&&vis.length>lim){
    var seen={};
    [].forEach.call(doc.querySelectorAll('#top-chase .ch1-grid:not([hidden]) a[href*="/card/"]'),function(a){
      var href=a.getAttribute('href');if(href)seen[href]=1;
    });
    keep=[];
    vis.forEach(function(li){
      if(keep.length>=lim)return;
      var name=li.querySelector('a.ch1-vn');
      var href=name?name.getAttribute('href'):'';
      if(!href||!seen[href])keep.push(li);
    });
    var n;
    for(n=0;n<vis.length&&keep.length<lim;n++){
      if(keep.indexOf(vis[n])<0)keep.push(vis[n]);
    }
  }
  vis.forEach(function(li){li.hidden=!(open||keep.indexOf(li)>=0)});
  var b=doc.querySelector('#shop-ebay .ch1-all');
  if(b){if(vis.length>5){b.hidden=false;b.textContent=open?'Show fewer \u2191':'Show all '+vis.length+' versions \u2192';b.setAttribute('data-open',open?'1':'0')}else{b.hidden=true}}
}
function showTable(){
  var q=(doc.getElementById('q')||{}).value||'';q=q.toLowerCase();
  var all=trs(),match=all.filter(function(tr){
    var dg=tr.getAttribute('data-g')||'';var okG=g==='all'||dg===g||dg.split(/\s+/).indexOf(g)>=0;
    var okQ=!q||(tr.getAttribute('data-s')||'').indexOf(q)>=0;return okG&&okQ});
  var open=!!doc.querySelector('#list .ch1-all[data-open="1"]');
  var filtered=!!q||g!=='all';
  all.forEach(function(tr){tr.hidden=true});
  match.forEach(function(tr,i){tr.hidden=!(filtered||open||i<8)});
  var b=doc.querySelector('#list .ch1-all'),fn=doc.getElementById('fn');
  if(fn){if(q||g!=='all')fn.textContent='Showing '+match.length+' matching cards';
    else if(open)fn.textContent='Showing '+match.length+' of '+all.length;
    else fn.textContent='Showing '+Math.min(8,match.length)+' of '+all.length}
  if(b){if(!filtered&&all.length>8){b.hidden=false;b.textContent=open?'Show fewer \u2191':'Show all '+all.length+' cards \u2192';b.setAttribute('data-open',open?'1':'0')}else{b.hidden=true}}
}
function showChase(){
  [].forEach.call(doc.querySelectorAll('#top-chase .ch1-grid'),function(grid){
    grid.hidden=!(grid.getAttribute('data-g')===g || (g==='all'&&grid.getAttribute('data-g')==='all'));
    if(g!=='all')grid.hidden=grid.getAttribute('data-g')!==g;
  });
}
function setG(ng){
  if(ng!=='all'&&ng===g){g='all'}else{g=ng}
  [].forEach.call(doc.querySelectorAll('.ch1-chips button'),function(b){
    var on=b.getAttribute('data-g')===g;b.setAttribute('aria-pressed',on?'true':'false');b.classList.toggle('on',on)});
  var sb=doc.querySelector('#shop-ebay .ch1-all');if(sb)sb.removeAttribute('data-open');
  var lb=doc.querySelector('#list .ch1-all');if(lb)lb.removeAttribute('data-open');
  showChase();showShop();showTable();
}
if(chips)chips.addEventListener('click',function(ev){var t=ev.target.closest('button[data-g]');if(!t)return;setG(t.getAttribute('data-g'))});
var sAll=doc.querySelector('#shop-ebay .ch1-all');
if(sAll)sAll.addEventListener('click',function(){var o=sAll.getAttribute('data-open')==='1';sAll.setAttribute('data-open',o?'0':'1');showShop();if(o)doc.getElementById('shop-ebay').scrollIntoView({block:'start'})});
var lAll=doc.querySelector('#list .ch1-all');
if(lAll)lAll.addEventListener('click',function(){var o=lAll.getAttribute('data-open')==='1';lAll.setAttribute('data-open',o?'0':'1');showTable()});
var inp=doc.getElementById('q');if(inp)inp.addEventListener('input',showTable);
function fresh(d){if(!d||d.schema!==4||typeof d.fetched_at!=='string')return false;var t=Date.parse(d.fetched_at);return isFinite(t)&&Date.now()-t<=6*3600*1000}
function nOf(d,key){var cards=d.cards||{},n=0,now=Date.now();
  function walk(c){['bin','auc'].forEach(function(f){(Array.isArray(c[f])?c[f]:[]).forEach(function(x){var e=x&&typeof x.exp==='string'?Date.parse(x.exp):NaN;if(!(e>now))return;if(f==='auc'){var en=x&&typeof x.end==='string'?Date.parse(x.end):NaN;if(!(en-20*60*1000>now))return}n++})})}
  if(key){if(cards[key])walk(cards[key])}else{Object.keys(cards).forEach(function(k){walk(cards[k])})}return n}
var cache={};
function fillLive(){
  var links=[].slice.call(doc.querySelectorAll('#shop-ebay a.ch1-live[data-ch1-src]')).filter(function(a){return !a.hidden||a.classList.contains('ch1-ph')||true});
  var srcs={};links.forEach(function(a){if(!a.hidden||a.classList.contains('ch1-ph')||a.hasAttribute('hidden'))srcs[a.getAttribute('data-ch1-src')]=1});
  /* only visible rows */
  links=links.filter(function(a){var li=a.closest('li');return li&&!li.hidden});
  srcs={};links.forEach(function(a){var s=a.getAttribute('data-ch1-src');if(s)srcs[s]=1});
  Object.keys(srcs).forEach(function(src){
    var go=function(d){if(!fresh(d))return;links.forEach(function(a){if(a.getAttribute('data-ch1-src')!==src)return;var n=nOf(d,a.getAttribute('data-ch1-key'));if(n<1)return;
      if(a.classList.contains('ch1-ph')){var s=a.querySelector('.ch1-n');if(s){s.textContent=n+' live · ';s.hidden=false}}
      else{a.hidden=false;a.textContent=n+' live'}})};
    if(cache[src]){go(cache[src]);return}
    if(!window.fetch)return;
    fetch(src,{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(d){cache[src]=d;go(d)}).catch(function(){})
  });
}
function openBySet(){if(window.matchMedia&&window.matchMedia('(min-width:900px)').matches){[].forEach.call(doc.querySelectorAll('#by-set details.ch1-bs'),function(d){d.open=true})}}
showChase();showShop();showTable();fillLive();openBySet();
var _ss=showShop,_st=showTable;showShop=function(){_ss();fillLive()};showTable=function(){_st()};
})()}else if(document.querySelector('main.ci1')){(function(){
var doc=document,M=doc.querySelector('main.ci1');M.classList.add('js');
var search=doc.querySelector('.ci1-search'),chips=doc.querySelector('.ci1-chips'),q=doc.getElementById('ci1-q'),fn=doc.getElementById('ci1-fn');
var top=doc.getElementById('ci1-top'),all=doc.getElementById('ci1-all');
var topG=top?top.querySelector('.ci1-grid'):null,allG=all?all.querySelector('.ci1-grid'):null;
var topH=top?top.querySelector('h2'):null,topSub=top?top.querySelector('.sec-sub'):null;
var allH=all?all.querySelector('h2'):null,allSub=all?all.querySelector('.sec-sub'):null;
if(search)search.hidden=false;if(chips)chips.hidden=false;
var btns=chips?[].slice.call(chips.querySelectorAll('button[data-k]')):[];
var mode='top';
function cards(){return [].slice.call(doc.querySelectorAll('a.ci1-c'))}
function setPressed(k){btns.forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-k')===k?'true':'false')});mode=k;M.setAttribute('data-sort',k)}
function match(c,query){if(!query)return true;var ds=(c.getAttribute('data-s')||'');return query.split(/\s+/).every(function(w){return w&&ds.indexOf(w)>=0})}
function normQ(s){return (s||'').toLowerCase().replace(/&/g,' ').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim()}
function pool(){
  var allc=cards().slice().sort(function(a,b){return (+a.getAttribute('data-k'))-(+b.getAttribute('data-k'))});
  if(mode==='az')return allc.slice().sort(function(a,b){var x=a.getAttribute('data-az')||'',y=b.getAttribute('data-az')||'';return x<y?-1:x>y?1:(+a.getAttribute('data-k'))-(+b.getAttribute('data-k'))});
  if(mode==='top')return allc;
  return allc.filter(function(c){return (' '+(c.getAttribute('data-g')||'')+' ').indexOf(' '+mode+' ')>=0});
}
function btnLabel(){var b=btns.filter(function(x){return x.getAttribute('data-k')===mode})[0];return b?b.textContent:''}
function render(){
  var query=normQ(q?q.value:''),P=pool(),vis=P.filter(function(c){return match(c,query)});
  cards().forEach(function(c){c.hidden=true});
  if(query){
    if(top)top.hidden=true;
    if(!vis.length){if(all)all.hidden=true}
    else{
      if(all){all.hidden=false;if(allH)allH.textContent='Search results';if(allSub)allSub.textContent='';vis.forEach(function(c){c.hidden=false;allG.appendChild(c)})}
    }
    if(fn){if(!vis.length){var raw=(q.value||'').trim();fn.innerHTML='No character matches \u201C'+raw.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'\u201D. <a href="../sets/?q='+encodeURIComponent(raw)+'">Search cards instead \u2192</a>'}
      else fn.textContent=vis.length+' of '+P.length+' characters'}
  }else{
    if(fn)fn.textContent='';
    if(mode==='az'){
      if(top)top.hidden=true;if(all){all.hidden=false;if(allH)allH.textContent='All characters \u00b7 '+P.length;if(allSub)allSub.textContent='A\u2013Z by name.';P.forEach(function(c){c.hidden=false;allG.appendChild(c)})}
    }else{
      var n=P.length,take=Math.min(12,n);
      if(top){top.hidden=false;if(topH)topH.textContent=(mode==='top'?'Most versions':(btnLabel()+' \u00b7 '+n));if(topSub)topSub.textContent=(mode==='top'?"Each cover is the character's top chase card.":'Sorted by number of English versions.');P.slice(0,take).forEach(function(c){c.hidden=false;topG.appendChild(c)})}
      if(n<=12 && mode!=='top'){if(all)all.hidden=true}
      else if(all){all.hidden=false;if(allH)allH.textContent=(mode==='top'?'All characters':('More in '+btnLabel()));if(allSub)allSub.textContent=(mode==='top'?'Sorted by number of English versions.':'');P.slice(take).forEach(function(c){c.hidden=false;allG.appendChild(c)})}
    }
  }
}
function afterRender(){render();if(typeof window.OPC_CARDIMG_PASS==='function')try{window.OPC_CARDIMG_PASS()}catch(e){}}
btns.forEach(function(b){b.addEventListener('click',function(){setPressed(b.getAttribute('data-k'));afterRender()})});
if(q){q.addEventListener('input',afterRender);q.addEventListener('keydown',function(e){if(e.key==='Escape'&&q.value){q.value='';afterRender()}})}
doc.addEventListener('keydown',function(e){if(e.key!=='/'||e.ctrlKey||e.metaKey||e.altKey)return;var t=e.target;if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable))return;if(q){e.preventDefault();q.focus()}});
setPressed('top');afterRender();
})()}else/* SETS-INDEX-1 start */if(document.querySelector('main.si1')){(function(){var M=document.querySelector('main.si1');M.classList.add('js');
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],n=new Date(),T=n.getFullYear()+'-'+('0'+(n.getMonth()+1)).slice(-2)+'-'+('0'+n.getDate()).slice(-2);
function sd(d){var p=d.split('-');return MON[+p[1]-1]+' '+(+p[2])+', '+p[0]}
[].forEach.call(M.querySelectorAll('[data-rel]'),function(x){var d=x.getAttribute('data-rel');if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||T<d)return;var t=x.textContent;
 if(x.classList.contains('si1-date')){if(t.indexOf('Releases ')===0)x.textContent='Released '+t.slice(9)}else if(t.indexOf('Releases ')===0)x.textContent=sd(d)+' \u00b7 No PSA 10 yet'});
var C=M.querySelector('.si1-chips');if(C){C.hidden=false;[].forEach.call(C.querySelectorAll('button[data-f]'),function(b){b.addEventListener('click',function(){var f=b.getAttribute('data-f');M.setAttribute('data-f',f);if(f==='all')[].forEach.call(M.querySelectorAll('.si1-sec.open'),function(s){s.classList.remove('open');var m=s.querySelector('.si1-more');if(m){m.setAttribute('aria-expanded','false');m.textContent=m.getAttribute('data-t0')}});
 [].forEach.call(C.querySelectorAll('button[data-f]'),function(o){var on=o===b;o.classList.toggle('on',on);o.setAttribute('aria-pressed',on?'true':'false')})})})}
[].forEach.call(M.querySelectorAll('.si1-more'),function(b){var s=b.closest('.si1-sec'),t0=b.textContent;b.setAttribute('data-t0',t0);b.hidden=false;b.addEventListener('click',function(){var o=!s.classList.contains('open');s.classList.toggle('open',o);
 b.setAttribute('aria-expanded',o?'true':'false');b.textContent=o?'Show fewer \u2191':t0;if(!o&&s.getBoundingClientRect().top<0)s.scrollIntoView({block:'start'})})})})()}else/* SETS-INDEX-1 end */
/* SETPAGE-LAYOUT-1 end */
(function(){var q=document.getElementById('q'),t=document.getElementById('cl');if(!q||!t)return;
var sel=['fg','fc','ft','fr','fv'].map(function(i){return document.getElementById(i)});var key={fg:'g',fc:'c',ft:'t',fr:'r',fv:'v'};
var tb=t.tBodies[0],rows=[].slice.call(tb.rows),fn=document.getElementById('fn'),tpl=document.getElementById('cl-rest'),more=document.getElementById('cl-more');
var total=more?+more.dataset.total:rows.length;
function expand(){if(!tpl)return;tb.appendChild(tpl.content);tpl.remove();tpl=null;rows=[].slice.call(tb.rows);if(more)more.parentNode.remove()}
function active(){return q.value.trim()||sel.some(function(e){return e&&e.value&&e.id!=='fg'})}
function run(){var s=q.value.trim().toLowerCase(),n=0;rows.forEach(function(r){var ok=!s||(r.dataset.s||r.textContent.toLowerCase()).indexOf(s)>=0;sel.forEach(function(e){if(ok&&e&&e.value){var v=r.dataset[key[e.id]]||'';ok=e.id==='fc'?(' '+v+' ').indexOf(' '+e.value+' ')>=0:v===e.value}});r.style.display=ok?'':'none';if(ok)n++});
if(fn)fn.textContent=tpl?('First '+rows.length+' of '+total.toLocaleString()+' printings'):(n+' of '+rows.length+' shown')}
function go(){if(tpl&&(active()||this===more))expand();run()}
q.addEventListener('input',go);sel.forEach(function(e){if(e)e.addEventListener('change',function(){expand();run()})});if(more)more.addEventListener('click',function(){expand();run()});run()})();
