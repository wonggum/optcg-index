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
      s += ' (' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' your time)';
    }
    return s;
  }
  function fmtEnded(end, tz) {
    var pt = fmtTimePT(end);
    var s = 'Ended ' + pt + ' PT';
    if (!visitorIsPT(tz)) {
      var p = partsInTz(end, tz);
      s += ' (' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' your time)';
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
  function shapeOk(d) {
    if (!d || typeof d !== 'object') return false;
    if (d.schema !== 4 || d.page !== 'tonight') return false;
    if (!Array.isArray(d.auctions)) return false;
    if (typeof d.n !== 'number' || d.n !== d.auctions.length) return false;
    if (!d.window || typeof d.window !== 'object') return false;
    if (!parseIso(d.fetched_at)) return false;
    for (var k in d) {
      if (Object.prototype.hasOwnProperty.call(d, k) && !TOP_KEYS[k]) return false;
    }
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

  function renderModel(data, now, tz) {
    tz = tz || PT;
    var empty = {
      ok: false,
      closed: false,
      stale3: false,
      stale6: false,
      checkedLine: '',
      quiet: '',
      zero: '',
      groups: [],
      liveCount: 0
    };
    if (!shapeOk(data)) {
      empty.zero = 'No checked PSA 10 auctions end between 5 and 9 PM Pacific tonight.';
      return empty;
    }
    var fetchedAt = pickCheckedAt(data, now);
    var wStart = parseIso(data.window.start);
    var g = groupAuctions(data.auctions, now, wStart);
    var age = now.getTime() - fetchedAt.getTime();
    var stale3 = age > 3 * 3600 * 1000;
    var stale6 = age > 6 * 3600 * 1000;
    var liveCount = g.next_two.length + g.later.length;
    var out = {
      ok: true,
      closed: g.closed,
      stale3: stale3,
      stale6: stale6,
      checkedLine: fmtChecked(fetchedAt),
      quiet: '',
      zero: '',
      groups: [],
      liveCount: liveCount,
      fetchedAt: fetchedAt
    };
    if (g.closed) {
      /* closed copy */
    } else if (liveCount === 0) {
      out.zero = 'No checked PSA 10 auctions end between 5 and 9 PM Pacific tonight.';
    } else if (liveCount < 3) {
      out.quiet = 'A quiet evening: ' + liveCount + ' checked auctions end tonight.';
    }
    if (g.closed && g.tomorrow.length === 0 && g.just_ended.length === 0) {
      out.zero = 'No checked PSA 10 auctions end between 5 and 9 PM Pacific tomorrow.';
    }

    function mapRows(list, ended) {
      return list.map(function (L) {
        var end = parseIso(L.end);
        var slot = ended ? 'tonight_result' : 'tonight_bid';
        var img = safeImg(L.img);
        var bidHref = safeLink(L.itm, L.card, slot);
        var photoHref = img ? safeLink(L.itm, L.card, 'tonight_photo') : '';
        var row = {
          itm: L.itm,
          title: L.title,
          card: L.card,
          img: img,
          seller: L.seller || null,
          ended: !!ended,
          endsText: ended ? fmtEnded(end, tz) : fmtEnds(end, tz),
          countdown: ended || stale6 ? '' : countdown(end, now),
          endingNow: !ended && endingNow(end, now),
          bidText: ended || stale6 ? '' : bidLabel(L, fetchedAt),
          bidHref: bidHref,
          photoHref: photoHref,
          btnText: ended ? 'See result on eBay' : 'View on eBay'
        };
        return row;
      });
    }
    if (!g.closed) {
      if (g.next_two.length) out.groups.push({ title: 'Next 2 hours', rows: mapRows(g.next_two, false) });
      if (g.later.length) out.groups.push({ title: 'Later tonight', rows: mapRows(g.later, false) });
    } else {
      if (g.tomorrow.length) out.groups.push({ title: 'Tomorrow evening', rows: mapRows(g.tomorrow, false) });
    }
    if (g.just_ended.length) out.groups.push({ title: 'Just ended', rows: mapRows(g.just_ended, true), ended: true });
    return out;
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

  function paintListFull(model) {
    var list = document.getElementById('tn-list');
    if (!list) return;
    var prevEnded = list.querySelector('details.tn-ended');
    var endedWasOpen = !!(prevEnded && prevEnded.open);
    list.textContent = '';
    ui.rows = {};
    (model.groups || []).forEach(function (g) {
      if (g.ended) {
        var ended = ensureEnded(list, endedWasOpen);
        g.rows.forEach(function (r) {
          var row = rowEl(r);
          ui.rows[r.itm] = row;
          ended.box.appendChild(row);
        });
        if (endedWasOpen) ended.det.open = true;
      } else {
        var grp = ensureLiveGroup(list, g.title);
        setText(grp.h2, g.title);
        g.rows.forEach(function (r) {
          var row = rowEl(r);
          ui.rows[r.itm] = row;
          grp.wrap.appendChild(row);
        });
      }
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

  function applyModel(model, force) {
    updateStatus(model);
    if (force || !ui.painted) {
      paintListFull(model);
      ui.painted = true;
    } else {
      patchList(model);
    }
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
