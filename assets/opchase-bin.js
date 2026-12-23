/* Lowest BIN page renderer and homepage entry count. */
(function(){
  var HIDE_SOLD={"OP07x038xSPxEB02":1,"CHxOP02x058yp1":1,"CHxOP10x002yp1":1,"CHxEB04x061yp1":1};
  var FALLBACK_SEARCH="https://www.ebay.com/sch/i.html?_nkw=one%20piece%20psa%2010&_sacat=183454&LH_PrefLoc=1&LH_BIN=1&mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339217952&customid=bin_search__fallback&toolid=10001&mkevt=1";
  var state={cards:[], shown:0, tier:"all", budget:"any", q:"", sort:"asc", sold:null, fetched:""};
  var debounceTimer=0;

  function money(n){
    return "$"+n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
  }
  function totalOf(bin){
    return Math.round((Number(bin.price)+Number(bin.ship))*100)/100;
  }
  function encAll(s){
    return encodeURIComponent(String(s||"")).replace(/[!'()*]/g,function(c){
      return "%"+c.charCodeAt(0).toString(16).toUpperCase();
    });
  }
  function buyHref(itm, key, kind){
    return "https://www.ebay.com/itm/"+itm+"?mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339217952&customid="+kind+key+"&toolid=10001&mkevt=1";
  }
  function soldHref(nkw, key){
    return "https://www.ebay.com/sch/i.html?_nkw="+encAll(nkw)+"&_sacat=183454&LH_PrefLoc=1&LH_Sold=1&LH_Complete=1&_sop=13&mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339217952&customid="+encAll("bin_sold__"+key)+"&toolid=10001&mkevt=1";
  }
  function fileOk(doc){
    if(!doc || doc.schema!==4 || doc.page!=="bin" || !doc.cards || typeof doc.cards!=="object" || Array.isArray(doc.cards)) return false;
    var t=Date.parse(doc.fetched_at);
    if(!isFinite(t)) return false;
    var now=Date.now();
    if(t-now>10*60*1000) return false;
    if(now-t>6*60*60*1000) return false;
    return true;
  }
  function liveRows(doc){
    var now=Date.now();
    var rows=[];
    Object.keys(doc.cards).forEach(function(key){
      var card=doc.cards[key]||{};
      var bin=(card.bin||[])[0];
      var m=card.m||{};
      if(!bin || bin.auction===true || !bin.img) return;
      var exp=Date.parse(bin.exp);
      if(isFinite(exp) && now>=exp) return;
      rows.push({key:key, bin:bin, m:m, total:totalOf(bin)});
    });
    return rows;
  }
  function sortRows(rows, dir){
    rows.sort(function(a,b){
      if(a.total!==b.total) return dir==="desc" ? b.total-a.total : a.total-b.total;
      return a.key<b.key ? -1 : a.key>b.key ? 1 : 0;
    });
    return rows;
  }
  function norm(s){
    return String(s||"").toLowerCase();
  }
  function compact(s){
    return norm(s).replace(/[\s-]+/g,"");
  }
  function matchesQuery(row, q){
    var words=norm(q).trim().split(/\s+/).filter(Boolean);
    if(!words.length) return true;
    var fields=[row.m.n, row.m.c, row.m.v].map(function(x){return String(x||"");});
    var hay=fields.map(norm).join(" ");
    var hayC=fields.map(compact).join(" ");
    return words.every(function(w){
      return hay.indexOf(w)>=0 || hayC.indexOf(compact(w))>=0;
    });
  }
  function filtered(){
    return state.cards.filter(function(row){
      if(state.tier!=="all" && row.m.t!==state.tier) return false;
      if(state.budget==="100-300" && !(row.total<300)) return false;
      if(state.budget==="300-1000" && !(row.total>=300 && row.total<1000)) return false;
      if(state.budget==="1000" && !(row.total>=1000)) return false;
      return matchesQuery(row, state.q);
    });
  }
  function pageSize(){
    return window.innerWidth<=640 ? 8 : 12;
  }
  function stepSize(){
    return pageSize();
  }
  function canShowSold(key){
    if(HIDE_SOLD[key]) return false;
    var info=state.sold && state.sold[key];
    if(!info) return false;
    var st=info.status||"";
    if(st!=="mapped" && st!=="mapped_tcgp" && st!=="approved") return false;
    if(!info.nkw) return false;
    return true;
  }
  function fmtUpdated(iso){
    var d=new Date(iso);
    if(!isFinite(d.getTime())) return "";
    var months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    var h=d.getHours();
    var ampm=h>=12?"PM":"AM";
    var h12=h%12; if(!h12) h12=12;
    var mm=String(d.getMinutes()).padStart(2,"0");
    return "Updated "+months[d.getMonth()]+" "+d.getDate()+", "+h12+":"+mm+" "+ampm;
  }
  function writeUrl(){
    var p=new URLSearchParams();
    if(state.tier!=="all") p.set("tier", state.tier);
    if(state.budget!=="any") p.set("budget", state.budget);
    if(state.q) p.set("q", state.q);
    if(state.sort!=="asc") p.set("sort", state.sort);
    var qs=p.toString();
    var next=location.pathname+(qs? "?"+qs : "")+location.hash;
    history.replaceState(null, "", next);
  }
  function readUrl(){
    var p=new URLSearchParams(location.search);
    var tier=p.get("tier")||"all";
    var budget=p.get("budget")||"any";
    if(["all","grail","premium","core"].indexOf(tier)>=0) state.tier=tier;
    if(["any","100-300","300-1000","1000"].indexOf(budget)>=0) state.budget=budget;
    state.q=p.get("q")||"";
    state.sort=p.get("sort")==="desc" ? "desc" : "asc";
  }
  function syncControls(){
    var q=document.getElementById("bin-q");
    if(q && q.value!==state.q) q.value=state.q;
    document.querySelectorAll("[data-bin-tier]").forEach(function(btn){
      btn.setAttribute("aria-pressed", btn.getAttribute("data-bin-tier")===state.tier ? "true" : "false");
    });
    document.querySelectorAll("[data-bin-budget]").forEach(function(btn){
      btn.setAttribute("aria-pressed", btn.getAttribute("data-bin-budget")===state.budget ? "true" : "false");
    });
    var sel=document.getElementById("bin-sort");
    if(sel) sel.value=state.sort;
  }
  function cardNode(row, index){
    var m=row.m, bin=row.bin, key=row.key;
    var li=document.createElement("li");
    var art=document.createElement("article");
    art.className="tile bin-card";
    art.setAttribute("data-card", key);
    var photo=document.createElement("a");
    photo.className="chl-ph";
    photo.href=buyHref(bin.itm, key, "bin_photo__");
    photo.rel="sponsored noopener";
    photo.target="_blank";
    var img=document.createElement("img");
    img.src="https://i.ebayimg.com/images/g/"+bin.img+"/s-l500.jpg";
    img.srcset="https://i.ebayimg.com/images/g/"+bin.img+"/s-l500.jpg 500w, https://i.ebayimg.com/images/g/"+bin.img+"/s-l1000.jpg 1000w";
    img.alt=(m.c||"")+" "+(m.n||"")+" "+(m.v||"")+" PSA 10 listing photo";
    img.loading=index<4 ? "eager" : "lazy";
    img.referrerPolicy="no-referrer";
    img.width=500; img.height=667;
    photo.appendChild(img);
    var body=document.createElement("div");
    body.className="bin-body";
    var cn=document.createElement("a");
    cn.className="cn";
    cn.href="/"+m.h;
    cn.appendChild(document.createTextNode((m.c||"")+" "));
    var sp=document.createElement("span");
    sp.textContent=m.n||"";
    cn.appendChild(sp);
    var ver=document.createElement("p");
    ver.className="bin-ver";
    ver.textContent=(m.v||"")+" · "+(m.s||"");
    var meta=document.createElement("p");
    meta.className="sold-meta";
    meta.appendChild(document.createTextNode("Buy It Now · "));
    var b=document.createElement("b");
    b.textContent=money(row.total);
    meta.appendChild(b);
    var pair=document.createElement("div");
    pair.className="sold-pair";
    if(canShowSold(key)){
      var sold=document.createElement("a");
      sold.className="ebtn-sold";
      sold.href=soldHref(state.sold[key].nkw, key);
      sold.rel="sponsored noopener";
      sold.target="_blank";
      sold.textContent="Sold prices";
      pair.appendChild(sold);
    }
    var buy=document.createElement("a");
    buy.className="ebtn ebtn-buy";
    buy.setAttribute("data-btn","buy");
    buy.href=buyHref(bin.itm, key, "bin_buy__");
    buy.rel="sponsored noopener";
    buy.target="_blank";
    buy.textContent="Buy now";
    pair.appendChild(buy);
    var vp=document.createElement("a");
    vp.className="bin-vp";
    vp.href="/"+m.h;
    vp.textContent="Version page ›";
    body.appendChild(cn);
    body.appendChild(ver);
    body.appendChild(meta);
    body.appendChild(pair);
    body.appendChild(vp);
    art.appendChild(photo);
    art.appendChild(body);
    li.appendChild(art);
    return li;
  }
  function stripSold(){
    Object.keys(HIDE_SOLD).forEach(function(key){
      var card=document.querySelector('article.bin-card[data-card="'+key+'"]');
      if(!card) return;
      card.querySelectorAll(".ebtn-sold, a[data-btn='sold']").forEach(function(a){ a.remove(); });
    });
  }
  function render(reset){
    var grid=document.getElementById("bin-grid");
    var more=document.getElementById("bin-more");
    var empty=document.getElementById("bin-empty");
    var count=document.getElementById("bin-count");
    if(!grid) return;
    var rows=sortRows(filtered().slice(), state.sort);
    if(reset) state.shown=Math.min(pageSize(), rows.length);
    if(state.shown<Math.min(pageSize(), rows.length) && reset) state.shown=Math.min(pageSize(), rows.length);
    if(state.shown>rows.length) state.shown=rows.length;
    if(!state.shown && rows.length) state.shown=Math.min(pageSize(), rows.length);
    grid.textContent="";
    rows.slice(0, state.shown).forEach(function(row, i){ grid.appendChild(cardNode(row, i)); });
    if(count) count.textContent=rows.length===1 ? "1 version" : rows.length+" versions";
    if(empty) empty.hidden=rows.length!==0;
    if(more) more.hidden=!(rows.length>state.shown);
    stripSold();
    document.dispatchEvent(new Event("opc:listings"));
    stripSold();
  }
  function showFallback(){
    var tools=document.getElementById("bin-tools");
    var meta=document.getElementById("bin-meta");
    var zone=document.getElementById("bin-zone");
    var more=document.getElementById("bin-more-wrap");
    var empty=document.getElementById("bin-empty");
    var fb=document.getElementById("bin-fallback");
    if(tools) tools.hidden=true;
    if(meta) meta.hidden=true;
    if(zone) zone.hidden=true;
    if(more) more.hidden=true;
    if(empty) empty.hidden=true;
    if(fb) fb.hidden=false;
  }
  function showLive(){
    ["bin-tools","bin-meta","bin-zone","bin-more-wrap"].forEach(function(id){
      var el=document.getElementById(id);
      if(el) el.hidden=false;
    });
    var fb=document.getElementById("bin-fallback");
    if(fb) fb.hidden=true;
  }
  function fetchJson(url){
    var ctrl=typeof AbortController==="function" ? new AbortController() : null;
    var timer=setTimeout(function(){ if(ctrl) ctrl.abort(); }, 8000);
    return fetch(url,{cache:"no-cache", signal:ctrl?ctrl.signal:undefined}).then(function(r){
      clearTimeout(timer);
      if(!r.ok) throw new Error("bad status");
      return r.json();
    }).catch(function(err){
      clearTimeout(timer);
      throw err;
    });
  }
  function bindPage(){
    readUrl();
    syncControls();
    var q=document.getElementById("bin-q");
    if(q){
      q.addEventListener("input", function(){
        clearTimeout(debounceTimer);
        debounceTimer=setTimeout(function(){
          state.q=q.value;
          writeUrl();
          render(true);
        }, 150);
      });
    }
    document.querySelectorAll("[data-bin-tier]").forEach(function(btn){
      btn.addEventListener("click", function(){
        state.tier=btn.getAttribute("data-bin-tier");
        syncControls(); writeUrl(); render(true);
      });
    });
    document.querySelectorAll("[data-bin-budget]").forEach(function(btn){
      btn.addEventListener("click", function(){
        state.budget=btn.getAttribute("data-bin-budget");
        syncControls(); writeUrl(); render(true);
      });
    });
    var sel=document.getElementById("bin-sort");
    if(sel){
      sel.addEventListener("change", function(){
        state.sort=sel.value==="desc" ? "desc" : "asc";
        writeUrl(); render(true);
      });
    }
    var more=document.getElementById("bin-more");
    if(more){
      more.addEventListener("click", function(){
        var rows=filtered();
        state.shown=Math.min(rows.length, state.shown+stepSize());
        render(false);
      });
    }
    var clear=document.getElementById("bin-clear");
    if(clear){
      clear.addEventListener("click", function(){
        state.tier="all"; state.budget="any"; state.q=""; state.sort="asc";
        syncControls(); writeUrl(); render(true);
      });
    }
    window.addEventListener("resize", function(){
      var rows=filtered();
      if(state.shown<=pageSize()) state.shown=Math.min(pageSize(), rows.length);
      render(false);
    });
  }
  function startPage(){
    bindPage();
    Promise.all([
      fetchJson("/data/listings/bin.v4.json"),
      fetchJson("/assets/sold-map.json").catch(function(){ return {keys:{}}; })
    ]).then(function(pair){
      var doc=pair[0];
      state.sold=(pair[1] && pair[1].keys) || {};
      if(!fileOk(doc)){ showFallback(); return; }
      state.fetched=doc.fetched_at;
      state.cards=liveRows(doc);
      var upd=document.getElementById("bin-updated");
      if(upd) upd.textContent=fmtUpdated(doc.fetched_at);
      showLive();
      state.shown=0;
      render(true);
      setInterval(function(){
        if(!fileOk({schema:4, page:"bin", cards:{}, fetched_at:state.fetched})){ showFallback(); return; }
        var before=state.cards.length;
        state.cards=liveRows(doc);
        if(state.cards.length!==before) render(true);
      }, 60000);
      try{
        var obs=new MutationObserver(stripSold);
        obs.observe(document.getElementById("bin-grid"), {childList:true, subtree:true});
      }catch(e){}
    }).catch(function(){ showFallback(); });
  }
  function startHome(){
    var n=document.getElementById("bin-entry-n");
    if(!n) return;
    fetchJson("/data/listings/bin.v4.json").then(function(doc){
      if(!fileOk(doc)) return;
      var count=liveRows(doc).length;
      if(!count) return;
      n.textContent=count===1 ? "1 version" : count+" versions";
      n.hidden=false;
    }).catch(function(){});
  }
  function boot(){
    if(document.getElementById("bin-grid")) startPage();
    if(document.getElementById("bin-entry-n")) startHome();
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
