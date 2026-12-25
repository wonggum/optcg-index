(function () {
  var KEY = "opchase_saved_v1";
  var CODE_RE = /^(?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3}$/;
  var LINK_RE = /(?:^|\/)card\/([a-z0-9]+-[0-9]{3})\//;
  var CAMP = "5339217952";
  var ALL_B = (function () {
    var raw = "EB01:002,004,005,008,011,020,024,025,026,028,029,030,032,033,035,036,037,038,039,041,044,053,055,058,059;EB02:002,004,009,013,014,023,027,030,032,033,034,038,039,042,043,046,047,051,057,059,060;EB03:002,004,009,012,014,015,016,019,021,022,028,030,032,033,036,038,039,040,046,047,050,051,056;EB04:004,005,006,009,010,011,014,016,017,020,021,026,032,035,042,045,047,049,053,055,056,057;EB05:002,003,005,007,008,009,011,012,013,015,017,019,020,022,023,024,025,026,027,029,030,032,033,035,036,038,039,040,041,042,044,045,047,048,049,050,051,053,054,056,058,059,060;OP01:034,048,084,095;OP02:027,031,038,064,067;OP03:002,004,005,010,011,017,028,039,063,082,083,096,107,115,117;OP04:022,059,062,069,103;OP05:072;OP06:006,008,012,014,017,026,029,032,034,037,040,046,048,053,070,083,084,085,088,089,098,100,102,103,105,108,109,111;OP07:007,011,012,013,017,018,023,025,035,039,049,052,058,063,067,069,070,075,078,083,087,088,089,092,094,095,102,105,106,117;OP08:003,004,005,006,011,012,022,024,025,026,028,031,033,035,042,044,045,048,050,061,066,068,070,071,072,073,083,088,093,095,097,102,103,107,108,113,117;OP09:012,017,047,052,059,064,066,083,091;OP10:004,006,007,010,015,017,021,023,028,031,034,043,044,048,050,051,052,054,056,060,061,066,068,070,073,074,075,077,080,083,084,086,093,096,100,101,102,104,110,115,117;OP11:002,005,006,015,019,020,024,025,027,029,032,033,034,035,039,042,043,044,045,046,050,052,055,057,059,061,063,064,065,066,071,072,076,077,086,087,088,090,091,094,096,098,100,103,105,107,109,110,113,116,117;OP12:002,003,004,005,010,011,016,017,018,019,021,022,023,024,025,027,029,032,033,038,045,046,047,048,050,052,054,057,064,065,068,072,074,078,083,085,088,090,103,104,109,110,111,114;OP13:005,006,008,009,015,049,050,052,055,056,058,059,061,063,071,085,104,105,106;OP14:003,004,005,006,008,010,012,017,021,024,025,030,032,035,039,044,045,048,050,051,052,053,054,056,058,062,064,065,066,070,071,073,081,082,085,086,088,092,093,094,095,101,102,103,106,110,114,117;OP15:004,005,006,009,010,012,013,015,016,017,018,019,021,024,026,027,028,029,030,031,033,034,035,036,037,041,043,044,045,048,049,050,052,054,056,057,059,062,063,064,065,066,067,068,069,070,072,073,074,075,079,080,081,082,083,084,088,089,091,093,095,096,097,099,100,101,102,103,104,110,111,115,117;OP16:002,004,005,006,007,008,009,010,012,013,016,017,018,019,020,023,024,025,027,028,029,030,031,033,035,036,037,038,039,040,042,043,044,045,046,047,049,050,051,052,053,054,057,058,059,061,062,064,066,067,068,069,070,071,072,074,075,076,077,078,081,083,084,086,087,088,089,090,091,092,093,094,096,097,099,100,101,102,103,104,105,106,107,109,110,111,112,113,114,115,117;OP17:002,003,004,006,007,008,009,010,011,012,013,014,015,016,017,018,019,021,023,024,025,026,028,029,030,032,033,034,035,036,038,041,042,043,044,045,047,050,051,052,053,055,056,057,059,060,064,065,066,067,068,069,070,071,072,073,074,075,076,077,078,081,082,083,084,085,086,088,089,090,091,092,094,095,096,097,098,100,101,102,103,104,105,106,107,108,109,110,111,113,115,116,117;OP18:002,003,004,005,006,007,008,009,010,012,013,014,015,016,017,018,019,020,023,024,025,026,027,028,029,030,032,033,035,036,037,038,039,040,042,043,044,045,047,049,050,051,052,053,054,055,056,057,058,059,062,063,064,066,067,068,069,070,071,072,073,074,075,076,077,078,080,081,082,083,085,086,087,088,089,090,091,092,093,094,095,096,097,098,099,101,102,103,104,105,106,107,108,109,110,111,112,114,115,116,117;P:024,037,040,080,108,114,116,118,119,136,137,138,139,140,141,142,143,144,145,146,147,148,149,152,153,154,155,157;ST03:016;ST05:003,006,007,009,010,012,013,015,016,017;ST06:002,003,005,007,009,011,013,015,016,017;ST07:002,004,005,006,009,012,013,014,015,016,017;ST08:003,004,008,009,012,013,014,015;ST09:002,003,004,006,007,008,009,015;ST10:007,009,011,014;ST12:002,004,006,007,009,013,014,015,016,017;ST13:018;ST14:002,004,008,009,011,014;ST15:001,003,004;ST16:002;ST17:001;ST19:005;ST20:002,004;ST22:015,016,017;ST23:003,005;ST24:001,003,005;ST25:002,005;ST26:001,004;ST27:001,002,004;ST28:001,002,003;ST29:002,003,006,010,011,013,015,016,017;ST30:002,003,004,005,006,008,009,010,011,013,014;ST31:002,003,005;ST32:001,004,005;ST33:001,002,003;ST34:002,003,005;ST35:001,002,003;ST36:001,003,004;ST37:002,003,004,005,006,008,009,010,011,012,014;ST38:002,004,005,006,007,009,010,011,012,013,014";
    var out = {};
    raw.split(";").forEach(function (part) {
      var i = part.indexOf(":");
      if (i < 1) return;
      var pfx = part.slice(0, i);
      part.slice(i + 1).split(",").forEach(function (n) { if (n) out[pfx + "-" + n] = 1; });
    });
    return out;
  })();
  function isAllB(code) { return !!ALL_B[code]; }
  var DISCLOSE = "Listings from eBay · we may earn a commission";
  var mem = null;
  var useMem = false;

  function norm(raw) {
    if (raw == null) return null;
    var s = String(raw).trim().toUpperCase();
    return CODE_RE.test(s) ? s : null;
  }

  function uniq(list) {
    var out = [];
    var seen = {};
    for (var i = 0; i < list.length; i++) {
      var c = norm(list[i]);
      if (!c || seen[c]) continue;
      seen[c] = 1;
      out.push(c);
    }
    return out;
  }

  function readStore() {
    if (useMem) return uniq(mem || []);
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return [];
      var data = JSON.parse(raw);
      if (!Array.isArray(data)) return [];
      return uniq(data);
    } catch (e) {
      if (e && (e.name === "SecurityError" || e.name === "QuotaExceededError")) {
        useMem = true;
        mem = mem || [];
        return uniq(mem);
      }
      return [];
    }
  }

  function writeStore(list) {
    var clean = uniq(list);
    mem = clean.slice();
    if (useMem) return clean;
    try {
      localStorage.setItem(KEY, JSON.stringify(clean));
    } catch (e) {
      useMem = true;
    }
    return clean;
  }

  function has(code) {
    return readStore().indexOf(code) >= 0;
  }

  function toggle(code) {
    var list = readStore();
    var i = list.indexOf(code);
    if (i >= 0) list.splice(i, 1);
    else list.push(code);
    return writeStore(list);
  }

  function slugOf(code) {
    return String(code || "").toLowerCase();
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function heartSvg(filled) {
    if (filled) {
      return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 21s-6.7-4.35-9.33-8.1C.7 10.2 1.2 6.7 4.05 5.2 6.2 4.05 8.7 4.7 12 7.4c3.3-2.7 5.8-3.35 7.95-2.2 2.85 1.5 3.35 5 1.38 7.7C18.7 16.65 12 21 12 21z"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M12 20.2S5.7 16.1 3.3 12.7C1.5 10.2 2 7.3 4.4 6.05 6.25 5.1 8.45 5.7 12 8.15 15.55 5.7 17.75 5.1 19.6 6.05c2.4 1.25 2.9 4.15 1.1 6.65C18.3 16.1 12 20.2 12 20.2z"/></svg>';
  }

  function injectCss() {
    if (document.getElementById("opchase-fav-css")) return;
    var st = document.createElement("style");
    st.id = "opchase-fav-css";
    st.textContent = [
      ".fav-hbtn{position:relative;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;color:inherit;text-decoration:none;flex:0 0 32px}",
      ".fav-hbtn svg{display:block}",
      ".fav-n{position:absolute;top:-2px;right:-4px;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:var(--op-buy,#2563eb);color:#fff;font:700 10px/16px Inter,system-ui,sans-serif;text-align:center}",
      ".fav-n[hidden]{display:none!important}",
      ".fav-save{display:inline-flex;align-items:center;gap:6px;margin-left:10px;min-height:32px;padding:4px 10px;border:1px solid var(--border,#d0d5dd);border-radius:8px;background:var(--surface,#fff);color:var(--text,#111);font:600 14px/1.2 Inter,system-ui,sans-serif;cursor:pointer;vertical-align:middle}",
      ".fav-save[aria-pressed=true]{border-color:var(--op-buy,#2563eb);color:var(--op-buy,#2563eb)}",
      "main h1{display:flex;flex-wrap:wrap;align-items:center;gap:8px}",
      ".gx-tile{position:relative}",
      ".fav-heart{position:absolute;top:6px;right:6px;z-index:3;width:32px;height:32px;padding:0;border:0;border-radius:999px;background:rgba(255,255,255,.92);color:#667085;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 1px 2px rgba(16,24,40,.12)}",
      ".fav-heart[aria-pressed=true]{color:#e11d48;background:rgba(255,255,255,.96)}",
      "html[data-theme=dark] .fav-heart{background:rgba(17,24,39,.88);color:#d0d5dd}",
      "html[data-theme=dark] .fav-heart[aria-pressed=true]{color:#fb7185}",
      "@media (max-width:640px){.fav-heart{width:30px;height:30px}}",
      ".fav-tools{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}",
      ".fav-tools button,.fav-banner button{min-height:32px;padding:6px 10px;border:1px solid var(--border,#d0d5dd);border-radius:8px;background:var(--surface,#fff);color:var(--text,#111);font:600 13px/1.2 Inter,system-ui,sans-serif;cursor:pointer}",
      ".fav-status{min-height:1.2em;margin:8px 0;color:var(--muted,#667085)}",
      ".fav-chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 14px}",
      ".fav-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border:1px solid var(--border,#d0d5dd);border-radius:999px;background:var(--surface,#fff)}",
      ".fav-chip a{color:inherit;text-decoration:none;font-weight:650}",
      ".fav-chip button{border:0;background:transparent;color:inherit;cursor:pointer;font-size:16px;line-height:1}",
      ".fav-tabs{display:flex;gap:8px;margin:8px 0}",
      ".fav-tabs button{min-height:32px;padding:6px 12px;border:1px solid var(--border,#d0d5dd);border-radius:999px;background:var(--surface,#fff);color:var(--text,#111);cursor:pointer}",
      ".fav-tabs button[aria-pressed=true]{background:var(--op-buy,#2563eb);border-color:var(--op-buy,#2563eb);color:#fff}",
      ".fav-note{margin:6px 0 12px;color:var(--muted,#667085);font-size:13px}",
      ".fav-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}",
      "@media (min-width:900px){.fav-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}",
      "@media (min-width:1200px){.fav-grid{grid-template-columns:repeat(5,minmax(0,1fr))}}",
      ".fav-card{display:flex;flex-direction:column;min-width:0;border:1px solid var(--border,#d0d5dd);border-radius:12px;background:var(--surface,#fff);overflow:hidden}",
      ".fav-fig{position:relative;display:block;background:var(--img-bg,#f2f4f7);aspect-ratio:600/838}",
      ".fav-fig img{width:100%;height:100%;object-fit:contain;display:block}",
      ".fav-plate{display:flex;align-items:center;justify-content:center;height:100%;font-weight:700}",
      ".fav-tonight{position:absolute;left:6px;top:6px;padding:2px 6px;border-radius:6px;background:#111;color:#fff;font-size:11px}",
      ".fav-body{display:flex;flex-direction:column;gap:6px;padding:8px;min-width:0}",
      ".fav-body a{color:inherit}",
      ".fav-title{font-size:13px;line-height:1.35;overflow-wrap:anywhere}",
      ".fav-meta{font-size:12px;color:var(--muted,#667085)}",
      ".fav-actions{display:flex;gap:6px;margin-top:auto}",
      ".fav-actions a{flex:1;display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:4px 6px;border-radius:8px;text-decoration:none;font:650 12px/1.2 Inter,system-ui,sans-serif;text-align:center}",
      ".fav-sold{border:1.5px solid var(--ok,#1a7f37);color:var(--ok,#1a7f37);background:transparent}",
      ".fav-buy{border:1.5px solid var(--op-buy,#2563eb);background:var(--op-buy,#2563eb);color:#fff}",
      ".fav-empty,.fav-banner{padding:14px;border:1px solid var(--border,#d0d5dd);border-radius:12px;background:var(--surface,#fff)}",
      ".fav-banner{margin:0 0 12px}",
      ".fav-paste{width:100%;min-height:88px;margin:8px 0}",
      ".fav-sec{margin-top:22px}"
    ].join("");
    document.head.appendChild(st);
  }

  function syncChrome() {
    var list = readStore();
    var n = list.length;
    var btn = document.querySelector("a.fav-hbtn");
    if (btn) {
      var badge = btn.querySelector(".fav-n");
      if (badge) {
        if (n <= 0) {
          badge.hidden = true;
          badge.textContent = "";
          btn.setAttribute("aria-label", "Saved cards");
        } else {
          badge.hidden = false;
          badge.textContent = n > 99 ? "99+" : String(n);
          btn.setAttribute("aria-label", "Saved cards (" + n + ")");
        }
      }
    }
    var save = document.querySelector("button.fav-save");
    if (save) {
      var code = save.getAttribute("data-fav-id");
      var on = has(code);
      save.setAttribute("aria-pressed", on ? "true" : "false");
      save.setAttribute("aria-label", (on ? "Remove " : "Save ") + code + (on ? " from saved cards" : " to saved cards"));
      save.innerHTML = heartSvg(on) + "<span>" + (on ? "Saved" : "Save") + "</span>";
    }
    var hearts = document.querySelectorAll("button.fav-heart");
    for (var i = 0; i < hearts.length; i++) {
      var h = hearts[i];
      var id = h.getAttribute("data-fav-id");
      var saved = has(id);
      h.setAttribute("aria-pressed", saved ? "true" : "false");
      h.setAttribute("aria-label", (saved ? "Remove " : "Save ") + id + (saved ? " from saved cards" : " to saved cards"));
      h.innerHTML = heartSvg(saved);
    }
  }

  function injectChrome() {
    var header = document.querySelector("header.site-h");
    if (header) {
      var hact = header.querySelector(".hact");
      var theme = hact && hact.querySelector("button.js-theme");
      if (hact && theme && !hact.querySelector("a.fav-hbtn")) {
        var a = document.createElement("a");
        a.className = "ibtn fav-hbtn";
        a.href = "/saved/";
        a.setAttribute("aria-label", "Saved cards");
        a.innerHTML = heartSvg(false) + '<span class="fav-n" hidden></span>';
        hact.insertBefore(a, theme);
      }
      var nav = header.querySelector("nav.site-nav");
      if (nav && !nav.querySelector("a.fav-nav")) {
        var link = document.createElement("a");
        link.className = "fav-nav";
        link.href = "/saved/";
        link.textContent = "Saved";
        if (location.pathname === "/saved/" || location.pathname === "/saved/index.html") {
          link.setAttribute("aria-current", "page");
        }
        nav.appendChild(link);
      }
    }
    var cols = document.querySelectorAll("footer .op-ft-col");
    for (var i = 0; i < cols.length; i++) {
      var head = cols[i].querySelector(".op-ft-h");
      var ul = cols[i].querySelector("ul");
      if (head && ul && head.textContent.trim() === "Explore" && !ul.querySelector("a.fav-foot")) {
        var li = document.createElement("li");
        li.innerHTML = '<a class="fav-foot" href="/saved/">Saved</a>';
        ul.appendChild(li);
      }
    }
  }

  function cardCodeFromPath() {
    var m = /^\/card\/([a-z0-9]+-[0-9]{3})\/$/.exec(location.pathname);
    return m ? norm(m[1]) : null;
  }

  function injectSave() {
    var code = cardCodeFromPath();
    if (!code) return;
    var h1 = document.querySelector("main h1");
    if (!h1 || h1.querySelector("button.fav-save")) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fav-save";
    btn.setAttribute("data-fav-id", code);
    btn.addEventListener("click", function (ev) {
      ev.preventDefault();
      toggle(code);
      syncChrome();
      if (document.getElementById("fav-root")) renderSaved();
    });
    h1.appendChild(btn);
  }

  function tileCode(tile) {
    var links = tile.querySelectorAll("a[href]");
    for (var i = 0; i < links.length; i++) {
      var m = LINK_RE.exec(links[i].getAttribute("href") || "");
      if (m) return norm(m[1]);
    }
    var face = tile.querySelector(".gx-face b");
    if (face) return norm(face.textContent);
    return null;
  }

  function injectHearts() {
    if (!/^\/(sets|characters)\/[^/]+\/$/.test(location.pathname)) return;
    var tiles = document.querySelectorAll("li.gx-tile");
    for (var i = 0; i < tiles.length; i++) {
      var tile = tiles[i];
      if (tile.querySelector("button.fav-heart")) continue;
      var code = tileCode(tile);
      if (!code) continue;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fav-heart";
      btn.setAttribute("data-fav-id", code);
      btn.addEventListener("pointerdown", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
      });
      btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var id = ev.currentTarget.getAttribute("data-fav-id");
        toggle(id);
        syncChrome();
      });
      tile.appendChild(btn);
    }
  }

  function codeFromKey(key) {
    if (!key || String(key).indexOf("JP") === 0) return null;
    var k = String(key);
    if (k.indexOf("CHx") === 0) k = k.slice(3);
    var m = /^(OP|EB|ST|PRB)([0-9]{2})x([0-9]{3})/.exec(k);
    if (m) return m[1] + m[2] + "-" + m[3];
    m = /^Px([0-9]{3})/.exec(k);
    if (m) return "P-" + m[1];
    return null;
  }

  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) return null;
      return r.json();
    }).catch(function () {
      return null;
    });
  }

  function money(n) {
    var x = Number(n);
    if (!isFinite(x)) return "$0.00";
    return "$" + x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function when(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function left(iso) {
    var ms = new Date(iso).getTime() - Date.now();
    if (!isFinite(ms) || ms <= 0) return "ended";
    var mins = Math.floor(ms / 60000);
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    if (h >= 48) return Math.floor(h / 24) + "d " + (h % 24) + "h left";
    return h + "h " + m + "m left";
  }

  function soldHref(code) {
    var q = encodeURIComponent(code.toLowerCase() + " psa 10 -japanese -jp -jpn -chinese -korean -bgs -cgc -sgc -beckett -lot -proxy -custom");
    return "https://www.ebay.com/sch/i.html?_nkw=" + q + "&_sacat=183454&LH_PrefLoc=1&LH_Sold=1&LH_Complete=1&_sop=13&mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=" + CAMP + "&customid=db_sold__" + code.replace("-", "x") + "&toolid=10001&mkevt=1";
  }

  function shopHref(code) {
    var q = encodeURIComponent(code.toLowerCase() + " psa 10 -japanese -jp -jpn -chinese -korean -bgs -cgc -sgc -beckett -lot -proxy -custom");
    return "https://www.ebay.com/sch/i.html?_nkw=" + q + "&_sacat=183454&LH_PrefLoc=1&mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=" + CAMP + "&customid=fav_shop__" + code.replace("-", "x") + "&toolid=10001&mkevt=1";
  }

  function rawSoldHref(code) {
    var q = encodeURIComponent(code.toLowerCase() + " -japanese -jp -jpn -chinese -korean -psa -bgs -cgc -sgc -beckett -graded -lot -proxy -custom");
    return "https://www.ebay.com/sch/i.html?_nkw=" + q + "&_sacat=183454&LH_PrefLoc=1&LH_Sold=1&LH_Complete=1&_sop=13&mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=" + CAMP + "&customid=db_sold__" + code.replace("-", "x") + "&toolid=10001&mkevt=1";
  }

  function rawShopHref(code) {
    var q = encodeURIComponent(code.toLowerCase() + " -japanese -jp -jpn -chinese -korean -psa -bgs -cgc -sgc -beckett -graded -lot -proxy -custom");
    return "https://www.ebay.com/sch/i.html?_nkw=" + q + "&_sacat=183454&LH_PrefLoc=1&mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=" + CAMP + "&customid=fav_shop__" + code.replace("-", "x") + "&toolid=10001&mkevt=1";
  }

  function itemHref(itm, key, slot) {
    var clean = String(key || "").replace(/[^A-Za-z0-9]/g, "");
    return "https://www.ebay.com/itm/" + encodeURIComponent(itm) + "?mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=" + CAMP + "&customid=" + slot + "__" + clean + "&toolid=10001&mkevt=1";
  }

  function nameFromAlt(alt, code) {
    if (!alt) return "";
    var i = alt.indexOf(" " + code);
    if (i > 0) return alt.slice(0, i);
    return "";
  }

  function rememberName(code, name) {
    if (!code || !name) return;
    var prev = savedState.names[code] || "";
    if (String(name).length >= prev.length) savedState.names[code] = name;
  }

  function pickMapEntry(versions, code) {
    if (!versions) return null;
    var keys = Object.keys(versions);
    for (var i = 0; i < keys.length; i++) {
      if (versions[keys[i]] && versions[keys[i]].entry_id === code) return versions[keys[i]];
    }
    return keys.length ? versions[keys[0]] : null;
  }

  function thumbOf(src) {
    if (!src) return "";
    var slash = src.lastIndexOf("/");
    if (slash < 0) return src;
    return src.slice(0, slash + 1) + "t200/" + src.slice(slash + 1);
  }

  var savedState = { tab: "auc", listings: [], names: {}, maps: {}, tonight: {}, banner: "", status: "" };

  function collectFromCards(cards, bucket, kind) {
    if (!cards) return;
    Object.keys(cards).forEach(function (key) {
      var row = cards[key];
      if (!row) return;
      ["auc", "bin"].forEach(function (fld) {
        var arr = row[fld];
        if (!Array.isArray(arr)) return;
        for (var i = 0; i < arr.length; i++) {
          var it = arr[i];
          if (!it || !it.itm) continue;
          bucket.push({ item: it, key: it.card || key, from: kind + ":" + fld });
        }
      });
      if (row.m && row.m.n && row.m.c) rememberName(row.m.n, row.m.c);
    });
  }

  function collectList(arr, bucket, kind) {
    if (!Array.isArray(arr)) return;
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (!it || !it.itm) continue;
      bucket.push({ item: it, key: it.card, from: kind });
    }
  }

  function isAuction(rec) {
    var it = rec.item;
    if (rec.from.indexOf(":auc") >= 0) return true;
    if (it.auction === true) return true;
    if (rec.from === "ending" || rec.from === "tonight") return true;
    return false;
  }

  function loadSavedData(codes) {
    var prefixes = {};
    codes.forEach(function (c) { prefixes[c.split("-")[0].toLowerCase()] = 1; });
    var jobs = [
      getJSON("/data/listings/home.v4.json"),
      getJSON("/data/listings/bin.v4.json"),
      getJSON("/data/listings/tonight.v4.json")
    ];
    Object.keys(prefixes).forEach(function (p) {
      jobs.push(getJSON("/data/listings/cards/db-" + p + ".v4.json"));
      jobs.push(getJSON("/assets/cardimg/map/" + p + ".json"));
    });
    return Promise.all(jobs).then(function (rows) {
      var home = rows[0], bin = rows[1], tonight = rows[2];
      var bucket = [];
      if (home) {
        collectFromCards(home.cards, bucket, "home");
        collectList(home.ending, bucket, "ending");
      }
      if (bin) collectFromCards(bin.cards, bucket, "bin");
      savedState.tonight = {};
      if (tonight) {
        collectList(tonight.auctions, bucket, "tonight");
        collectList(tonight.evening, bucket, "tonight");
        collectList(tonight.later, bucket, "tonight");
        [].concat(tonight.auctions || [], tonight.evening || []).forEach(function (it) {
          if (it && it.itm) savedState.tonight[it.itm] = 1;
        });
      }
      var idx = 3;
      Object.keys(prefixes).forEach(function (p) {
        var shard = rows[idx++];
        var map = rows[idx++];
        if (shard) collectFromCards(shard.cards, bucket, "shard");
        if (map && map.card) {
          Object.keys(map.card).forEach(function (path) {
            var m = LINK_RE.exec("/" + path);
            if (!m) return;
            var code = norm(m[1]);
            if (!code) return;
            var entry = pickMapEntry(map.card[path], code);
            if (entry) savedState.maps[code] = entry;
            if (entry) rememberName(code, nameFromAlt(entry.alt, code));
          });
        }
      });
      var want = {};
      codes.forEach(function (c) { want[c] = 1; });
      var byItm = {};
      bucket.forEach(function (rec) {
        var code = codeFromKey(rec.key);
        if (!code || !want[code]) return;
        var prev = byItm[rec.item.itm];
        if (!prev) {
          byItm[rec.item.itm] = { item: rec.item, key: rec.key, code: code, auction: isAuction(rec) };
        } else if (isAuction(rec)) {
          prev.auction = true;
        }
      });
      var now = Date.now();
      savedState.listings = Object.keys(byItm).map(function (k) { return byItm[k]; }).filter(function (rec) {
        if (!rec.auction) return true;
        if (!rec.item.end) return true;
        var t = new Date(rec.item.end).getTime();
        return !isFinite(t) || t >= now;
      });
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    return true;
  }

  function setStatus(msg) {
    savedState.status = msg || "";
    var el = document.getElementById("fav-status");
    if (el) el.textContent = savedState.status;
  }

  function mergeCodes(extra) {
    var before = readStore();
    var seen = {};
    before.forEach(function (c) { seen[c] = 1; });
    var added = 0;
    var next = before.slice();
    uniq(extra).forEach(function (c) {
      if (!seen[c]) {
        seen[c] = 1;
        next.push(c);
        added++;
      }
    });
    writeStore(next);
    return { added: added, total: uniq(extra).length };
  }

  function parseHash() {
    var raw = (location.hash || "").replace(/^#/, "");
    if (!raw) return [];
    var parts = [];
    raw.split(/[,+\s]+/).forEach(function (p) {
      if (!p) return;
      try { parts.push(decodeURIComponent(p)); } catch (e) { parts.push(p); }
    });
    return uniq(parts);
  }

  function applyHash() {
    if (!location.hash) return;
    var codes = parseHash();
    if (!codes.length) {
      history.replaceState(null, "", location.pathname + location.search);
      return;
    }
    var before = readStore();
    var info = mergeCodes(codes);
    savedState.banner = "Merged " + codes.length + " cards from the sync link (" + info.added + " new). Your existing saved cards were kept.";
    savedState.replaceWith = codes.slice();
    history.replaceState(null, "", location.pathname + location.search);
    syncChrome();
    void before;
  }

  function parseImport(text) {
    var data = JSON.parse(text);
    if (Array.isArray(data)) return uniq(data);
    if (data && Array.isArray(data.saved)) return uniq(data.saved);
    throw new Error("bad");
  }

  function cardFigure(code, href) {
    var entry = savedState.maps[code];
    if (!entry || !entry.src) {
      return '<a class="fav-fig" href="' + esc(href) + '"><span class="fav-plate">' + esc(code) + "</span></a>";
    }
    var thumb = thumbOf(entry.src);
    var full = "/" + entry.src.replace(/^\//, "");
    var tsrc = "/" + thumb.replace(/^\//, "");
    return '<a class="fav-fig" href="' + esc(href) + '"><img src="' + esc(tsrc) + '" alt="' + esc(entry.alt || code) + '" data-full="' + esc(full) + '"></a>';
  }

  function bindImages(root) {
    var imgs = root.querySelectorAll("img[data-full]");
    for (var i = 0; i < imgs.length; i++) {
      imgs[i].addEventListener("error", function () {
        var img = this;
        if (img.getAttribute("data-step") !== "full") {
          img.setAttribute("data-step", "full");
          img.src = img.getAttribute("data-full");
          return;
        }
        var plate = document.createElement("span");
        plate.className = "fav-plate";
        plate.textContent = img.getAttribute("alt") || "";
        if (img.parentNode) img.parentNode.replaceChild(plate, img);
      });
    }
  }

  function listingCard(rec) {
    var it = rec.item;
    var code = rec.code;
    var href = itemHref(it.itm, rec.key, rec.auction ? "fav_bid" : "fav_buy");
    var img = it.img ? "https://i.ebayimg.com/images/g/" + it.img + "/s-l500.jpg" : "";
    var name = savedState.names[code] || "";
    var fig = img
      ? '<a class="fav-fig" href="' + esc(href) + '" rel="sponsored noopener" target="_blank"><img src="' + esc(img) + '" alt="">' + (savedState.tonight[it.itm] ? '<span class="fav-tonight">Ending tonight</span>' : "") + "</a>"
      : cardFigure(code, "/card/" + slugOf(code) + "/");
    var meta = rec.auction
      ? "Current bid " + money(it.price) + " · " + (it.bids == null ? 0 : it.bids) + " bids · " + left(it.end)
      : money(it.price) + (Number(it.ship) > 0 ? " + " + money(it.ship) + " shipping" : "");
    var right = rec.auction ? "Bid" : "Buy now";
    return '<article class="fav-card">' + fig + '<div class="fav-body">' +
      '<div><a href="/card/' + esc(slugOf(code)) + '/">' + esc(code) + "</a>" + (name ? " · " + esc(name) : "") + "</div>" +
      '<div class="fav-title"><a href="' + esc(href) + '" rel="sponsored noopener" target="_blank">' + esc(it.title || "") + "</a></div>" +
      (rec.auction && it.end ? '<div class="fav-meta">Ends ' + esc(when(it.end)) + "</div>" : "") +
      '<div class="fav-meta">' + esc(meta) + "</div>" +
      '<div class="fav-actions"><a class="fav-sold" href="' + esc(soldHref(code)) + '" rel="sponsored noopener" target="_blank">Sold prices</a>' +
      '<a class="fav-buy" href="' + esc(href) + '" rel="sponsored noopener" target="_blank">' + right + "</a></div>" +
      "</div></article>";
  }

  function bareCard(code) {
    var href = "/card/" + slugOf(code) + "/";
    var raw = isAllB(code);
    var sold = raw ? rawSoldHref(code) : soldHref(code);
    var shop = raw ? rawShopHref(code) : shopHref(code);
    var soldLabel = raw ? "Raw sold" : "Sold prices";
    var buyLabel = raw ? "Buy raw" : "Shop PSA 10";
    return '<article class="fav-card">' + cardFigure(code, href) + '<div class="fav-body">' +
      '<div><a href="' + esc(href) + '">' + esc(code) + "</a></div>" +
      '<div class="fav-meta">No active listing right now</div>' +
      '<div class="fav-actions"><a class="fav-sold" href="' + esc(sold) + '" rel="sponsored noopener" target="_blank">' + soldLabel + "</a>" +
      '<a class="fav-buy" href="' + esc(shop) + '" rel="sponsored noopener" target="_blank">' + buyLabel + "</a></div>" +
      "</div></article>";
  }

  function renderSaved() {
    var root = document.getElementById("fav-root");
    if (!root) return;
    var codes = readStore();
    var html = "";
    html += '<div class="fav-tools">' +
      '<button type="button" data-act="sync">Copy sync link</button>' +
      '<button type="button" data-act="export">Export JSON</button>' +
      '<button type="button" data-act="copyjson">Copy JSON</button>' +
      '<button type="button" data-act="import">Import JSON</button>' +
      '<button type="button" data-act="paste">Paste JSON</button>' +
      '<button type="button" data-act="clear">Clear all</button>' +
      '<input id="fav-file" type="file" accept="application/json,.json" hidden>' +
      "</div>";
    html += '<p class="fav-status" id="fav-status">' + esc(savedState.status) + "</p>";
    html += '<div id="fav-paste-box" hidden><textarea class="fav-paste" id="fav-paste" placeholder=\'{"v":1,"saved":["OP05-119"]}\'></textarea><button type="button" data-act="pastego">Import pasted JSON</button></div>';
    if (savedState.banner) {
      html += '<div class="fav-banner" id="fav-banner"><p>' + esc(savedState.banner) + '</p><button type="button" data-act="replace">Replace my list with the link</button> <button type="button" data-act="dismiss">Dismiss</button></div>';
    }
    if (!codes.length) {
      html += '<section class="fav-empty"><h2>No saved cards yet</h2>' +
        "<p>Tap Save next to the title on any card page, or the heart on a card in any set or character page. Your saved cards stay in this browser, no account needed.</p>" +
        '<p><a href="/sets/">Browse the Card Database</a> · <a href="/characters/">Browse Characters</a> · <a href="/tonight/">See auctions ending tonight</a></p>' +
        "<p>Already saved cards on another device? Open your sync link there, or use Import JSON above.</p></section>";
      root.innerHTML = html;
      bindSaved(root);
      return;
    }
    html += "<p><strong>" + codes.length + " saved cards</strong></p><div class=\"fav-chips\">";
    codes.forEach(function (code) {
      html += '<span class="fav-chip"><a href="/card/' + esc(slugOf(code)) + '/">' + esc(code) + '</a><button type="button" data-remove="' + esc(code) + '" aria-label="Remove ' + esc(code) + '">×</button></span>';
    });
    html += "</div>";
    var auc = savedState.listings.filter(function (r) { return r.auction; }).sort(function (a, b) {
      return new Date(a.item.end || 0) - new Date(b.item.end || 0);
    });
    var bin = savedState.listings.filter(function (r) { return !r.auction; }).sort(function (a, b) {
      return (Number(a.item.price) + Number(a.item.ship || 0)) - (Number(b.item.price) + Number(b.item.ship || 0));
    });
    var tab = savedState.tab === "bin" ? "bin" : "auc";
    html += '<div class="fav-tabs"><button type="button" data-tab="auc" aria-pressed="' + (tab === "auc" ? "true" : "false") + '">Auctions (' + auc.length + ')</button>' +
      '<button type="button" data-tab="bin" aria-pressed="' + (tab === "bin" ? "true" : "false") + '">Buy Now (' + bin.length + ")</button></div>";
    html += '<p class="fav-note">' + DISCLOSE + "</p>";
    var show = tab === "bin" ? bin : auc;
    html += '<div class="fav-grid">';
    show.forEach(function (rec) { html += listingCard(rec); });
    html += "</div>";
    var active = {};
    savedState.listings.forEach(function (r) { active[r.code] = 1; });
    var quiet = codes.filter(function (c) { return !active[c]; });
    if (quiet.length) {
      html += '<section class="fav-sec"><h2>Saved cards with no active listings right now</h2><div class="fav-grid">';
      quiet.forEach(function (c) { html += bareCard(c); });
      html += "</div></section>";
    }
    root.innerHTML = html;
    bindImages(root);
    bindSaved(root);
  }

  function bindSaved(root) {
    root.onclick = function (ev) {
      var t = ev.target.closest("[data-act],[data-tab],[data-remove]");
      if (!t) return;
      if (t.hasAttribute("data-remove")) {
        var code = t.getAttribute("data-remove");
        writeStore(readStore().filter(function (c) { return c !== code; }));
        syncChrome();
        renderSaved();
        return;
      }
      if (t.hasAttribute("data-tab")) {
        savedState.tab = t.getAttribute("data-tab");
        renderSaved();
        return;
      }
      var act = t.getAttribute("data-act");
      var list = readStore();
      if (act === "sync") {
        if (!list.length) { setStatus("Save a card first, then copy the sync link."); return; }
        copyText("https://opchase.gg/saved/#" + list.join(",")).then(function () {
          setStatus("Sync link copied. Open it on your other device or in the Home Screen app to merge this list.");
        });
      } else if (act === "export") {
        var blob = new Blob([JSON.stringify({ v: 1, saved: list })], { type: "application/json" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "opchase-saved.json";
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 500);
      } else if (act === "copyjson") {
        copyText(JSON.stringify({ v: 1, saved: list })).then(function () { setStatus("JSON copied."); });
      } else if (act === "import") {
        var inp = document.getElementById("fav-file");
        if (inp) inp.click();
      } else if (act === "paste") {
        var box = document.getElementById("fav-paste-box");
        if (box) box.hidden = false;
      } else if (act === "pastego") {
        var ta = document.getElementById("fav-paste");
        try {
          var info = mergeCodes(parseImport(ta.value));
          setStatus("Imported " + info.added + " new cards.");
          syncChrome();
          bootSaved();
        } catch (e) {
          setStatus('That JSON could not be read. Expected {"v":1,"saved":["OP05-119"]}.');
        }
      } else if (act === "clear") {
        if (confirm("Remove all saved cards from this browser?")) {
          writeStore([]);
          savedState.listings = [];
          syncChrome();
          renderSaved();
        }
      } else if (act === "replace") {
        writeStore(savedState.replaceWith || []);
        savedState.banner = "";
        syncChrome();
        bootSaved();
      } else if (act === "dismiss") {
        savedState.banner = "";
        renderSaved();
      }
    };
    var file = document.getElementById("fav-file");
    if (file) {
      file.onchange = function () {
        var f = file.files && file.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var info = mergeCodes(parseImport(String(reader.result || "")));
            setStatus("Imported " + info.added + " new cards.");
            syncChrome();
            bootSaved();
          } catch (e) {
            setStatus('That JSON could not be read. Expected {"v":1,"saved":["OP05-119"]}.');
          }
        };
        reader.readAsText(f);
      };
    }
  }

  function bootSaved() {
    if (!document.getElementById("fav-root")) return;
    var codes = readStore();
    if (!codes.length) {
      savedState.listings = [];
      renderSaved();
      return;
    }
    loadSavedData(codes).then(function () { renderSaved(); });
  }

  function boot() {
    injectCss();
    injectChrome();
    injectSave();
    injectHearts();
    syncChrome();
    if (document.getElementById("fav-root")) {
      applyHash();
      bootSaved();
    }
  }

  window.addEventListener("storage", function (ev) {
    if (ev.key && ev.key !== KEY) return;
    syncChrome();
    if (document.getElementById("fav-root")) bootSaved();
  });

  window.addEventListener("hashchange", function () {
    if (!document.getElementById("fav-root")) return;
    applyHash();
    bootSaved();
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
