/* OPChase Card Database search (2026-12-25). Lazy-loads assets/db-search.json on first focus/typing.
   Markup: <div class="dbs" data-input="q" data-root="" data-limit="12" data-url="0|1"></div>
   Matches card number, character / card name, variant keywords, rarity and set code.
   Three visual modes: exact card-number version grid, name+variant printing rows, broad pages+cards.
   Results stay on the current page. No prices. */
(function () {
  var DATA = null, LOADING = null, ROWS = null, VKP = null, VKP_L = null, PGROWS = null, CARDS = null;
  var LM7 = 'No PSA 10 listed right now \u2014 raw copies below if you want to grade one yourself';
  var EPN = 'mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339217952&customid={c}&toolid=10001&mkevt=1', REL = 'sponsored noopener';
  var VK_RX = /\b(manga|sp|wanted|winner|alt|aa|alternate|parallel|pre-?release|prerelease|anniversary|serial|foil|reprint|promo|super)\b|\bfull art\b|\balt art\b/i;
  function vkLoad(root) {
    if (VKP) return Promise.resolve(VKP);
    /* EPIC-FIND-CARD-P1 r3: target-status strategy A; signed pilot preserved */
    if (!VKP_L) VKP_L = fetch(root + 'assets/version-keywords-pilot.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { VKP = (d && Array.isArray(d.rows)) ? d : { rows: [] }; return VKP; }).catch(function () { VKP = { rows: [] }; return VKP; });
    return VKP_L;
  }
  function vkByCode() {
    var m = {};
    if (!VKP || !VKP.rows) return m;
    VKP.rows.forEach(function (r) { if (!r || !r.c) return; (m[r.c] = m[r.c] || []).push(r); });
    return m;
  }
  function scoreVk(r, vlabel) {
    var vl = String(vlabel || ''), vll = vl.toLowerCase(), vt = String(r.vt || ''), vtl = vt.toLowerCase();
    var blob = ((r.psa || '') + ' ' + (r.raw || '') + ' ' + (r.req || '') + ' ' + vt).toLowerCase();
    var s = 0;
    if (vt && vl === vt) s += 100; /* exact runtime label match */
    else if (vt && (vtl === vll)) s += 90;
    else if (vt && vtl.indexOf(vll) === 0 && (vt.length === vl.length || vt.charAt(vl.length) === ' ' || vt.charAt(vl.length) === '·')) s += 40;
    else if (vt && vll.indexOf(vtl) === 0 && vtl.length >= 4) s += 25;
    String(vll).split(/[^a-z0-9]+/).filter(function (t) { return t.length > 2; }).forEach(function (t) { if (blob.indexOf(t) >= 0) s += 2; });
    if (/manga/.test(vll) && /manga/.test(blob)) s += 8;
    if (/\bsp\b|special/.test(vll) && /\bsp\b|special/.test(blob)) s += 8;
    if (/alternate|\baa\b|parallel/.test(vll) && /alt|alternate|parallel|aa/.test(blob)) s += 6;
    if (/pre-?release|prerelease/.test(vll) && /pre-?release|prerelease/.test(blob)) s += 8;
    if (/release event/.test(vll) && /release event/.test(blob)) s += 8;
    if (/anniversary/.test(vll) && /anniversary/.test(blob)) s += 8;
    if ((/^normal|base|^l$|^c$|^r$|^sr$|^sec$|^uc$|^p$/i.test(String(vl).split(/[·(]/)[0].trim()) || /(^|\s)normal(\s|$)/.test(vll)) && (r.k === r.c || /\bnormal\b/i.test(vt))) s += 6;
    /* penalize longer specialized vt when query is shorter generic AA/Normal */
    if (/alternate art \(aa\)/i.test(vl) && /super leader/i.test(vt)) s -= 20;
    if (/^normal$/i.test(vl.trim()) && /pre-?release|release event|anniversary|deck|dash pack/i.test(vt)) s -= 30;
    return s;
  }
  function pickVk(num, vlabel, setHint) {
    /* EPIC-FIND-CARD-P1 r3 strategy A: score ALL; enhance ONLY best TARGET if calibrated; never borrow other version */
    var list = vkByCode()[num] || [];
    if (!list.length) return null;
    var scored = list.map(function (r) {
      var s = scoreVk(r, vlabel);
      if (setHint && r.req && String(r.req).indexOf(String(setHint)) >= 0) s += 15;
      if (setHint && r.psa && String(r.psa).indexOf(String(setHint)) >= 0) s += 8;
      /* prefer calibrated over nm/paused on equal semantic score */
      var pri = (r.status === 'calibrated' || !r.status) ? 2 : (r.status === 'needs_manual' ? 0 : 1);
      return { r: r, s: s, pri: pri };
    }).sort(function (a, b) { return b.s - a.s || b.pri - a.pri; });
    var best = scored[0];
    if (!best || best.s < 8) return null;
    var tied = scored.filter(function (x) { return x.s === best.s && x.pri === best.pri; });
    if (tied.length > 1) return null; /* ambiguous same-status targets */
    var st = best.r.status;
    if (st === 'paused' || st === 'needs_manual') return null;
    if (st && st !== 'calibrated') return null;
    return best.r;
  }
  function schUrl(kw, ex, cid) {
    var c = /^[A-Za-z0-9_]{1,80}$/.test(cid || '') ? cid : 'findcard';
    return 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent((String(kw || '') + ' ' + String(ex || '')).replace(/\s+/g, ' ').trim()) + '&_sacat=183454&LH_PrefLoc=1&' + EPN.replace('{c}', c);
  }
  function tierHtml(r, root) {
    if (!r) return '';
    var psa = '<a class="dbs-ebay dbs-psa" href="' + schUrl(r.psa, r.psa_x, 'findcard') + '" rel="' + REL + '" target="_blank" data-opc-tier="psa10">Search PSA 10 on eBay</a>';
    var raw = '<span class="dbs-raw" data-opc-tier="raw"><span class="dbs-lm7">' + LM7.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span> '
      + '<a class="dbs-guide" href="' + (root || '') + 'guides/read-psa-label/" rel="noopener noreferrer">How to read a PSA label</a> '
      + '<a class="dbs-ebay dbs-rawa" href="' + schUrl(r.raw, r.raw_x, 'findcard') + '" rel="' + REL + '" target="_blank" data-opc-tier="raw-search">Search on eBay</a></span>';
    return '<span class="dbs-tiers">' + psa + ' ' + raw + '</span>';
  }

  var ALIAS = [[/alternate art|parallel/i, 'aa alt alternate art parallel'], [/\bmanga\b/i, 'manga'], [/super aa/i, 'manga super aa'], [/red manga/i, 'red manga'],
    [/^sp\b|\bsp\b/i, 'sp special'], [/winner/i, 'winner win'], [/finalist|top cut/i, 'finalist top'], [/pre-release/i, 'prerelease pre release'],
    [/don!!/i, 'don'], [/treasure/i, 'tr treasure'], [/wanted/i, 'wanted poster'], [/promo/i, 'promo'], [/full art/i, 'fa full art'], [/serial/i, 'serial'],
    [/foil/i, 'foil'], [/reprint/i, 'reprint'], [/anniversary/i, 'anniversary anni'], [/release event/i, 'release event'], [/box topper/i, 'box topper']];
  function norm(s) { return String(s || '').toLowerCase(); }
  function words(s) {   // word starts: split on non-alnum + every whitespace chunk with punctuation removed (op05-119 -> op05119, monkey.d.luffy -> monkeydluffy)
    var t = norm(s), out = t.split(/[^a-z0-9]+/);
    t.split(/\s+/).forEach(function (c) { c = c.replace(/[^a-z0-9]/g, ''); if (c) out.push(c); });
    return out.filter(Boolean);
  }
  function joinw(s) {   // AB-4a TY-SEP-1: multi-word name -> one joined word (kouzuki oden -> kouzukioden); final key must be > 2 chars
    var p = norm(s).split(/[^a-z0-9]+/).filter(Boolean), j = p.join('');
    return p.length > 1 && j.length > 2 ? [j] : [];
  }
  var NUMS = {}, RX = /^\s*(op|st|eb|prb)(\d{1,2})-(\d{1,3})\s*$/i, RXP = /^\s*p-?(\d{1,3})\s*$/i;
  function pad(d, w) { d = String(parseInt(d, 10)); return d.length > w ? null : new Array(w - d.length + 1).join('0') + d; }
  function r4(q) {   // AB-4a TY-NUM-1: op5-119, op05 119, op05119 -> OP05-119 only when that number exists in c
    var raw = String(q || '').trim(), m = RX.exec(raw), k = null, a, b, compact;
    if (m) { a = pad(m[2], 2); b = pad(m[3], 3); if (a && b) k = m[1].toUpperCase() + a + '-' + b; }
    else if ((m = RXP.exec(raw))) { b = pad(m[1], 3); if (b) k = 'P-' + b; }
    else {
      /* compact forms only: op05119 / op5119. Do not treat set codes such as op18 or eb05 as card numbers. */
      compact = raw.toLowerCase().replace(/\s+/g, '');
      m = /^(op|st|eb|prb)(\d{2})(\d{3})$/.exec(compact) || /^(op|st|eb|prb)(\d)(\d{3})$/.exec(compact);
      if (m) { a = pad(m[2], 2); b = pad(m[3], 3); if (a && b) k = m[1].toUpperCase() + a + '-' + b; }
      else if ((m = /^p(\d{3})$/.exec(compact))) { b = pad(m[1], 3); if (b) k = 'P-' + b; }
    }
    return k && NUMS[k] ? k : null;
  }
  function alnum(s) { return norm(s).replace(/[^a-z0-9]/g, ''); }
  function natSlug(s) { return String(s || '').replace(/\d+/g, function (d) { while (d.length < 4) d = '0' + d; return d; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function imgSrc(root, compact) {
    if (!compact) return '';
    var p = String(compact).split('/');
    if (p.length !== 2 || !p[0] || !p[1]) return '';
    return root + 'assets/cardimg/' + p[0] + '/t200/' + p[1] + '.webp';
  }
  function thumbHtml(root, compact, alt, cls) {
    var src = imgSrc(root, compact);
    if (!src) return '<span class="' + (cls || 'dbs-noimg') + '">' + esc(alt) + '</span>';
    return '<img class="dbs-th" src="' + esc(src) + '" width="200" height="279" loading="lazy" decoding="async" alt="' + esc(alt) + '" onerror="this.onerror=null;var s=document.createElement(\'span\');s.className=\'dbs-noimg\';s.textContent=this.alt;this.replaceWith(s)">';
  }
  function labScore(vt, lab) {
    var a = norm(vt), b = norm(lab);
    if (!a || !b) return 0;
    if (a === b) return 2;
    if (a.indexOf(b) === 0 && (a.length === b.length || a.charAt(b.length) === ' ' || a.charAt(b.length) === '·' || a.charAt(b.length) === '(' || a.charAt(b.length) === ';')) return 1;
    if (b.indexOf(a) === 0 && a.length >= 4) return 1;
    return 0;
  }
  function resolveVar(num, vlabel) {
    var card = CARDS && CARDS[num], vars = card && card.vars, best = 0, hits = [], i, s;
    if (!vars || !vars.length) return null;
    for (i = 0; i < vars.length; i++) {
      s = labScore(vlabel, vars[i][1]);
      if (s > best) { best = s; hits = [vars[i]]; }
      else if (s && s === best) hits.push(vars[i]);
    }
    if (hits.length === 1) return { aid: hits[0][0], label: hits[0][1], img: hits[0][2] || '', unique: true };
    return { unique: false };
  }
  function cardHref(root, num, hit) {
    var base = root + 'card/' + String(num).toLowerCase() + '/';
    if (hit && hit.unique && hit.aid) return base + '#p-' + hit.aid;
    return base;
  }
  function pgBuild(d) {
    var pg = d && d.pg, out = [];
    if (!pg || typeof pg !== 'object' || !Array.isArray(pg.s) || !Array.isArray(pg.c)) return out;
    pg.s.forEach(function (r) {
      if (!r || !r[0]) return;
      var code = r[1] || '', name = r[2] || '';
      var w = words(code + ' ' + name).concat(joinw(name));
      out.push({ kind: 'set', slug: r[0], name: name, code: code, alias: '', cards: 0, versions: 0, cover: r[4] || '', w: ' ' + w.join(' ') + ' ' });
    });
    pg.c.forEach(function (r) {
      if (!r || !r[0]) return;
      var name = r[1] || '', alias = r[4] || '';
      var w = words(name + ' ' + alias).concat(joinw(name), joinw(alias));
      out.push({ kind: 'char', slug: r[0], name: name, code: '', alias: alias, cards: +r[2] || 0, versions: +r[3] || 0, cover: r[5] || '', w: ' ' + w.join(' ') + ' ' });
    });
    return out;
  }
  function pgSearch(q) {
    var rows = PGROWS || [], toks = norm(q).split(/\s+/).map(function (t) { return t.replace(/[^a-z0-9]/g, ''); }).filter(Boolean);
    if (!toks.length) return [];
    var whole = toks.join(''), hit = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i], ok = true;
      for (var k = 0; k < toks.length; k++) { if (r.w.indexOf(' ' + toks[k]) < 0) { ok = false; break; } }
      if (!ok) continue;
      var k1 = 1, k2 = 1;
      if (r.kind === 'set' && (whole === alnum(r.code) || whole === alnum(r.slug))) k1 = 0;
      if (whole === alnum(r.name) || (r.alias && whole === alnum(r.alias))) k2 = 0;
      hit.push({ kind: r.kind, slug: r.slug, name: r.name, code: r.code, alias: r.alias, cards: r.cards, versions: r.versions, cover: r.cover, k1: k1, k2: k2, k3: r.kind === 'char' ? 0 : 1 });
    }
    hit.sort(function (a, b) {
      if (a.k1 !== b.k1) return a.k1 - b.k1;
      if (a.k2 !== b.k2) return a.k2 - b.k2;
      if (a.k3 !== b.k3) return a.k3 - b.k3;
      if (a.kind === 'char' && b.kind === 'char') {
        if (a.cards !== b.cards) return b.cards - a.cards;
        return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
      }
      var na = natSlug(a.slug), nb = natSlug(b.slug);
      return na < nb ? -1 : na > nb ? 1 : 0;
    });
    var nc = 0, ns = 0, kept = [];
    hit.forEach(function (r) {
      if (r.kind === 'char') { if (nc >= 3) return; nc++; }
      else { if (ns >= 3) return; ns++; }
      kept.push(r);
    });
    return kept;
  }
  function pgRow(r, root) {
    var st = 'align-self:stretch;display:flex;align-items:center;min-height:44px';
    var alt = r.kind === 'set' ? (r.code || r.name) : r.name;
    var thumb = thumbHtml(root, r.cover, alt);
    if (r.kind === 'set') {
      return '<li class="dbs-r dbs-pgr"><a class="dbs-a" style="' + st + '" href="' + esc(root) + 'sets/' + esc(r.slug) + '/">' + thumb
        + '<span class="dbs-tx"><b class="dbs-id">' + esc(r.code) + '</b> <span class="dbs-n">' + esc(r.name) + '</span><span class="dbs-m">Set page · card list &amp; chase cards</span></span></a></li>';
    }
    var cards = r.cards, vers = r.versions;
    var cardTxt = cards.toLocaleString('en-US') + ' English card' + (cards === 1 ? '' : 's');
    var verTxt = vers.toLocaleString('en-US') + ' version' + (vers === 1 ? '' : 's');
    return '<li class="dbs-r dbs-pgr"><a class="dbs-a" style="' + st + '" href="' + esc(root) + 'characters/' + esc(r.slug) + '/">' + thumb
      + '<span class="dbs-tx"><b class="dbs-id">Character</b> <span class="dbs-n">' + esc(r.name) + '</span><span class="dbs-m">All ' + cardTxt + ' · ' + verTxt + '</span></span></a></li>';
  }
  function pgBlock(rows, root) {
    if (!rows.length) return '';
    return '<p class="dbs-h"><b>Set &amp; character pages</b></p><ul class="dbs-l dbs-pg" aria-label="Set and character pages">' + rows.map(function (r) { return pgRow(r, root); }).join('') + '</ul>';
  }
  function build(d) {
    var rows = [], vtw = d.vt.map(function (l) { var x = l; ALIAS.forEach(function (a) { if (a[0].test(l)) x += ' ' + a[1]; }); return words(x); });
    CARDS = {};
    d.c.forEach(function (c) {
      var num = c[0], cw = words(num + ' ' + c[1]).concat(joinw(c[1]));
      NUMS[num] = 1;
      CARDS[num] = { name: c[1], vars: Array.isArray(c[3]) ? c[3] : [], rep: c[4] || '' };
      c[2].forEach(function (p, i) {
        var nm = p[5] || c[1], w = cw.concat(vtw[p[0]], words((p[1] || '') + ' ' + (p[2] || '')), p[5] ? words(p[5]).concat(joinw(p[5])) : []);
        if (p[3] != null) w.push('opchase', 'checked', 'listings', 'tracked');
        rows.push({ num: num, name: nm, v: d.vt[p[0]], r: p[1] || '', s: p[2] || '', val: p[3], oc: p[4] || '', w: ' ' + w.join(' ') + ' ', nn: num.toLowerCase().replace(/[^a-z0-9]/g, ''), nw: ' ' + words(nm).join(' ') + ' ', o: rows.length });
      });
    });
    PGROWS = pgBuild(d);
    return rows;
  }
  function load(root) {
    if (DATA) { vkLoad(root); return Promise.resolve(DATA); }
    if (!LOADING) LOADING = Promise.all([
      fetch(root + 'assets/db-search.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
      vkLoad(root)
    ]).then(function (arr) { DATA = arr[0]; ROWS = build(arr[0]); return arr[0]; }).catch(function (e) { LOADING = null; throw e; });
    return LOADING;
  }
  function search(q) {
    var z = r4(q); if (z) q = z;
    var toks = norm(q).split(/\s+/).map(function (t) { return t.replace(/[^a-z0-9]/g, ''); }).filter(Boolean);
    if (!toks.length) return [];
    var whole = toks.join(''), res = [];
    for (var i = 0; i < ROWS.length; i++) {
      var r = ROWS[i], ok = true, sc = 0;
      for (var k = 0; k < toks.length; k++) { if (r.w.indexOf(' ' + toks[k]) < 0) { ok = false; break; } if (r.nw.indexOf(' ' + toks[k]) >= 0) sc += 40; }
      if (!ok) continue;
      if (r.val != null) sc += 1000;
      if (r.nn === whole) sc += 300; else if (r.nn.indexOf(whole) === 0 && whole.length >= 4) sc += 120;
      if (r.v.indexOf('Normal') === 0) sc += 5;
      res.push([sc, r]);
    }
    res.sort(function (a, b) { return b[0] - a[0] || (b[1].val || 0) - (a[1].val || 0) || a[1].o - b[1].o; });
    return res.map(function (x) { return x[1]; });
  }
  function isModeB(q) {
    var toks = String(q || '').trim().split(/\s+/).filter(Boolean);
    return toks.length >= 2 && VK_RX.test(q);
  }
  function row(r, root, modeB) {
    var set = DATA.sets[r.s] ? ' title="' + esc(DATA.sets[r.s]) + '"' : '';
    var hit = resolveVar(r.num, r.v);
    var href, thumb;
    if (modeB) {
      href = cardHref(root, r.num, hit);
      thumb = thumbHtml(root, hit && hit.unique ? hit.img : '', (hit && hit.unique && hit.label) || r.v || r.num);
    } else {
      href = (hit && hit.unique) ? cardHref(root, r.num, hit) : (root + 'card/' + esc(r.num.toLowerCase()) + '/');
      thumb = thumbHtml(root, (CARDS[r.num] && CARDS[r.num].rep) || '', r.num);
    }
    // 2026-10-07 affiliate-only pivot: no index value; tracked printings link to their checked eBay listings
    var badge = r.val != null ? (r.oc ? '<a class="dbs-ix" href="' + root + esc(r.oc) + '" title="Live eBay listings checked for this exact version, English, PSA 10">eBay listings</a>'
      : '<span class="dbs-ix">Tracked</span>') : '';
    // 2026-10-05: Bandai official card-list search link (only when the number is in our official scrape; freewords search URL)
    var bd = (DATA.bd && DATA.bd[r.num]) ? ('<a class="dbs-bd" href="https://en.onepiece-cardgame.com/cardlist/?freewords=' + encodeURIComponent(r.num) + '" rel="noopener noreferrer" target="_blank" title="Official Bandai English card list">Bandai ↗</a>') : '';
    var tier = '';
    try { var vk = pickVk(r.num, r.v, r.s); if (vk) tier = tierHtml(vk, root); } catch (_) {}
    return '<li class="dbs-r' + (r.val != null ? ' ix' : '') + '"><a class="dbs-a" href="' + href + '">' + thumb
      + '<span class="dbs-tx"><b class="dbs-id">' + esc(r.num) + '</b> <span class="dbs-n">' + esc(r.name) + '</span>'
      + '<span class="dbs-m">' + esc(r.v) + (r.r ? ' · ' + esc(r.r) : '') + (r.s ? ' · <span' + set + '>' + esc(r.s) + '</span>' : '') + '</span></span></a>' + badge + bd + tier + '</li>';
  }
  function vgrid(num, root) {
    var card = CARDS[num], vars = (card && card.vars) || [], name = (card && card.name) || '';
    var head = '<p class="dbs-h"><b>' + esc(num) + '</b> · <span class="dbs-n">' + esc(name) + '</span> · ' + vars.length + ' version' + (vars.length === 1 ? '' : 's')
      + ' · <a class="dbs-a" href="' + root + 'card/' + esc(num.toLowerCase()) + '/">Card page</a></p>';
    var tiles = vars.map(function (v) {
      var aid = v[0], lab = v[1] || '', img = v[2] || '';
      var href = root + 'card/' + esc(num.toLowerCase()) + '/#p-' + esc(aid);
      var media = img
        ? '<img class="dbs-th" src="' + esc(imgSrc(root, img)) + '" width="200" height="279" loading="lazy" decoding="async" alt="' + esc(lab || num) + '" onerror="this.onerror=null;var s=document.createElement(\'span\');s.className=\'dbs-noimg\';s.textContent=this.alt;this.replaceWith(s)">'
        : '<span class="dbs-noimg">' + esc(lab || num) + '</span>';
      return '<li><a class="dbs-vt" href="' + href + '">' + media + '<span class="dbs-vl">' + esc(lab) + '</span></a></li>';
    }).join('');
    return head + '<ul class="dbs-vgrid" aria-label="Versions of ' + esc(num) + '">' + tiles + '</ul>';
  }
  function itemsOf(box) {
    return [].slice.call(box.querySelectorAll('a.dbs-a, a.dbs-vt'));
  }
  function clearActive(box) {
    itemsOf(box).forEach(function (el) { el.classList.remove('dbs-active'); el.removeAttribute('aria-selected'); });
  }
  function setActive(box, idx) {
    var items = itemsOf(box);
    if (!items.length) return -1;
    if (idx < 0) idx = items.length - 1;
    if (idx >= items.length) idx = 0;
    clearActive(box);
    items[idx].classList.add('dbs-active');
    items[idx].setAttribute('aria-selected', 'true');
    if (items[idx].scrollIntoView) items[idx].scrollIntoView({ block: 'nearest' });
    return idx;
  }
  function init(box) {
    var inp = document.getElementById(box.dataset.input); if (!inp) return;
    var root = box.dataset.root || '', lim = +box.dataset.limit || 12, shown = lim, t, last = '', active = -1;
    box.setAttribute('aria-live', 'polite');
    function render() {
      var q = inp.value.trim();
      if (box.dataset.url === '1') { try { var u = new URL(location.href); if (q) u.searchParams.set('q', q); else u.searchParams.delete('q'); history.replaceState(null, '', u); } catch (_) {} }
      if (q.replace(/[^a-z0-9]/gi, '').length < 2) { box.hidden = true; box.innerHTML = ''; active = -1; return; }
      box.hidden = false;
      if (!DATA) { box.innerHTML = '<p class="dbs-h">Searching the Card Database…</p>'; }
      load(root).then(function () {
        if (inp.value.trim() !== q) return;
        if (q !== last) { shown = lim; last = q; active = -1; }
        var exact = r4(q), pages = exact ? [] : pgSearch(q), qn = document.getElementById('qn');
        if (exact && CARDS[exact]) {
          box.innerHTML = vgrid(exact, root);
          if (qn && box.dataset.input === 'q' && qn.dataset.zero === '1') qn.textContent = qn.textContent.replace(/\..*$/, '.') + ' Card Database matches are listed below.';
          return;
        }
        var res = search(q), modeB = isModeB(q);
        if (qn && box.dataset.input === 'q' && qn.dataset.zero === '1') qn.textContent = qn.textContent.replace(/\..*$/, '.') + (res.length ? ' Card Database matches are listed below.' : '');
        var nix = res.filter(function (r) { return r.val != null; }).length;
        var pagesHtml = pgBlock(pages, root);
        if (!res.length) {
          if (pages.length) { box.innerHTML = pagesHtml + '<p class="dbs-h">No card printing names match “' + esc(q) + '”.</p>'; return; }
          box.innerHTML = '<p class="dbs-h"><b>In the Card Database</b> · no printing matches “' + esc(q) + '”. Try a card number (OP05-119) or a character name.</p>';
          return;
        }
        var more = res.length > shown ? '<button type="button" class="dbtn dbtn-sm dbs-more">Show all ' + res.length.toLocaleString('en-US') + ' matches</button>' : '';
        box.innerHTML = pagesHtml + '<p class="dbs-h"><b>In the Card Database</b> · ' + res.length.toLocaleString() + ' printing' + (res.length === 1 ? '' : 's') + ' match' + (res.length === 1 ? 'es' : '')
          + (nix ? ' (' + nix + ' with checked listings)' : '') + (res.length > shown ? ', showing ' + shown : '') + '</p><ul class="dbs-l">' + res.slice(0, shown).map(function (r) { return row(r, root, modeB); }).join('') + '</ul>' + (more ? '<p class="dbs-f">' + more + '</p>' : '');
      }).catch(function () { box.innerHTML = '<p class="dbs-h">Card Database search is unavailable right now. <a href="' + root + 'sets/">Browse the Card Database</a>.</p>'; });
    }
    box.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.dbs-more')) { shown = 1e9; render(); }
    });
    inp.addEventListener('focus', function () { load(root).catch(function () {}); }, { once: true });
    inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(render, 140); });
    inp.addEventListener('keydown', function (e) {
      var key = e.key;
      if (key === 'Escape') {
        if (!box.hidden) { e.preventDefault(); clearActive(box); active = -1; box.hidden = true; }
        return;
      }
      if (box.hidden) return;
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        e.preventDefault();
        active = setActive(box, active + (key === 'ArrowDown' ? 1 : -1));
        return;
      }
      if (key === 'Enter') {
        var items = itemsOf(box);
        if (active >= 0 && items[active]) { e.preventDefault(); location.href = items[active].getAttribute('href'); return; }
        if (!box.hidden && items.length) { e.preventDefault(); shown = 1e9; render(); }
      }
    });
    var goBtn = document.getElementById('hp1-go');
    if (goBtn) goBtn.addEventListener('click', function () {
      var v = inp.value.trim();
      if (!v) { inp.focus(); return; }
      load(root).then(function () { render(); }).catch(function () { render(); });
    });
    if (box.dataset.url === '1') { try { var q0 = new URLSearchParams(location.search).get('q'); if (q0) { inp.value = q0; render(); } } catch (_) {} }
    else if (inp.value.trim()) render();
  }
  window.OPC_DB_SEARCH = function (q) { return ROWS ? search(q) : null; };   // QA hook
  window.OPC_DB_PAGES = function (q) { return PGROWS ? pgSearch(q).map(function (r) { return { kind: r.kind, slug: r.slug }; }) : null; };
  function go() { [].forEach.call(document.querySelectorAll('.dbs[data-input]'), init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
