(function () {
  "use strict";

  var READER_FILES = [
    "ort.wasm.min.mjs",
    "ort-wasm-simd-threaded.mjs",
    "ort-wasm-simd-threaded.wasm",
    "ch_PP-OCRv3_det_infer.onnx",
    "ch_PP-OCRv3_rec_infer.onnx",
    "ppocr_keys_v1.txt"
  ];
  var CACHE_NAME = "opchase-scan-reader-v1";
  var SCAN_DIR = "../assets/scan/";
  var RE_STD = /(OP|ST|EB|PRB)\s?\d{2}\s*-?\s*\d{3}(?!\d)/g;
  var RE_P = /(?<![A-Z0-9])P\s*-\s*\d{3}(?!\d)/g;
  var DIGIT_MIN_P = 0.25;
  var NAME_MAX_EDIT_SHORT = 1;
  var NAME_MAX_EDIT_LONG = 2;
  var CHECK_NOTE = "Check the number against your card, then match the artwork or PSA label.";
  var READ_BUDGET_DESKTOP = 6000;
  var READ_BUDGET_PHONE = 10000;
  var activeDeadline = 0;
  var jobStarted = 0;
  var lastCallMs = 120;
  var slowDevice = false;
  var speedProbed = false;
  var readerReady = false;
  var canvasCache = new WeakMap();
  var perf = { detectMs: 0, recMs: 0, detectN: 0, recN: 0, stages: 0, decodeMs: 0 };

  function resetPerf() {
    perf = { detectMs: 0, recMs: 0, detectN: 0, recN: 0, stages: 0, decodeMs: 0 };
  }

  function budgetMs() {
    return slowDevice ? READ_BUDGET_PHONE : READ_BUDGET_DESKTOP;
  }

  function imageCanvas(image) {
    var hit = canvasCache.get(image);
    if (hit) return hit;
    var src = document.createElement("canvas");
    src.width = image.width;
    src.height = image.height;
    src.getContext("2d").putImageData(image, 0, 0);
    canvasCache.set(image, src);
    return src;
  }

  function pastDeadline() {
    return activeDeadline > 0 && Date.now() > activeDeadline;
  }

  function stopMarginMs() {
    return slowDevice ? 500 : 200;
  }

  function labelReserveMs() {
    return slowDevice ? 2600 : 1000;
  }

  function callWouldOverrun(estimate) {
    if (!(activeDeadline > 0)) return false;
    var need = Math.max(estimate || 0, lastCallMs) + stopMarginMs();
    return Date.now() + need > activeDeadline;
  }

  function noteCall(ms) {
    if (ms > lastCallMs) lastCallMs = ms;
    else lastCallMs = Math.round(lastCallMs * 0.6 + ms * 0.4);
  }

  var indexData = null;
  var reader = null;
  var readerPromise = null;
  var objectUrls = [];
  var jobSeq = 0;
  var previewUrl = "";
  var labelIndex = null;

  var els = {};

  function $(id) { return document.getElementById(id); }

  function gcOff() {
    if (navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true) return true;
    try { return localStorage.getItem("skipgc") === "t"; } catch (e) { return true; }
  }

  function track(name, tries) {
    var meta = document.querySelector('meta[name="opc-click-events"]');
    if (!meta || meta.getAttribute("content") !== "on") return;
    if (gcOff()) return;
    var gc = window.goatcounter;
    if (!gc || typeof gc.count !== "function" || gc.no_onload) {
      if ((tries || 0) < 40) setTimeout(function () { track(name, (tries || 0) + 1); }, 50);
      return;
    }
    gc.count({ path: name, title: name, event: true });
  }

  function setStatus(text) {
    els.status.textContent = text || "";
  }

  function revokeUrls() {
    for (var i = 0; i < objectUrls.length; i++) {
      try { URL.revokeObjectURL(objectUrls[i]); } catch (e) {}
    }
    objectUrls = [];
  }

  function showManual(focus) {
    els.manual.hidden = false;
    if (els.retry) els.retry.hidden = false;
    if (focus) els.manualInput.focus();
  }

  function hideManual() {
    if (els.manual) els.manual.hidden = true;
    if (els.retry) els.retry.hidden = true;
    if (els.manualError) {
      els.manualError.hidden = true;
      els.manualError.textContent = "";
    }
    if (els.manualInput) els.manualInput.removeAttribute("aria-invalid");
  }

  function setPageState(name) {
    var page = document.querySelector(".scan-page");
    if (page) page.setAttribute("data-scan-state", name);
    if (els.initial) els.initial.hidden = name !== "initial";
    if (els.reading) els.reading.hidden = name !== "reading";
    if (els.sub) els.sub.hidden = name !== "initial";
    if (name === "reading" && els.readingTitle) els.readingTitle.focus();
  }

  function clearPreview() {
    if (previewUrl) {
      try { URL.revokeObjectURL(previewUrl); } catch (e) {}
      previewUrl = "";
    }
    if (els.preview) {
      els.preview.removeAttribute("src");
      els.preview.hidden = true;
    }
  }

  function showPreview(file) {
    clearPreview();
    if (!file || !els.preview) return;
    previewUrl = URL.createObjectURL(file);
    els.preview.src = previewUrl;
    els.preview.hidden = false;
  }

  function yieldUi() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  function clearResult() {
    els.result.hidden = true;
    els.result.innerHTML = "";
    els.result.removeAttribute("data-matched-vid");
    els.result.removeAttribute("data-label-vids");
    els.result.removeAttribute("data-label-lang");
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }

  function versionNeedsEntry(rows, row) {
    var same = 0;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i][1] === row[1] && rows[i][2] === row[2] && rows[i][3] === row[3]) same++;
    }
    return same > 1;
  }

  function thumbHtml(code, row, hero) {
    if (row[5]) {
      return "<img src=\"../assets/cardimg/" + escapeHtml(row[5]) + "\" alt=\"\" width=\"" + (hero ? "180" : "80") + "\" height=\"" + (hero ? "252" : "112") + "\">";
    }
    return "<span class=\"scan-ver-ph" + (hero ? " is-hero" : "") + "\">" + escapeHtml(code) + "</span>";
  }

  function versionItemHtml(code, entry, row, hero, matchNote) {
    var vid = row[0];
    var href = "../card/" + code.toLowerCase() + "/#p-" + vid;
    var html = "<li><a class=\"scan-ver" + (hero ? " scan-ver-hero" : "") + "\" href=\"" + escapeHtml(href) + "\" data-version-id=\"" + escapeHtml(vid) + "\" data-scan-code=\"" + escapeHtml(code) + "\">";
    html += thumbHtml(code, row, hero);
    html += "<span class=\"scan-ver-text\"><span class=\"scan-ver-name\">" + escapeHtml(row[1]) + "</span>";
    if (row[2]) html += "<span class=\"scan-ver-sub\">" + escapeHtml(row[2]) + "</span>";
    if (row[3]) html += "<span class=\"scan-ver-sub\">PSA label: " + escapeHtml(row[3]) + "</span>";
    if (versionNeedsEntry(entry[1], row) && row[4]) html += "<span class=\"scan-ver-sub\">Card page entry " + escapeHtml(row[4]) + "</span>";
    if (matchNote) html += "<span class=\"scan-ver-match\">" + escapeHtml(matchNote) + "</span>";
    html += "<span class=\"scan-ver-open\">Open card page and listings</span></span></a></li>";
    return html;
  }

  function renderVersions(code, source, match) {
    var entry = indexData.codes[code];
    if (!entry) return;
    match = match || {};
    var matchVid = match.vid || "";
    var matchVids = match.vids || [];
    var name = entry[0];
    var rows = entry[1].slice();
    var html = "<div class=\"scan-summary" + (previewUrl ? "" : " is-text") + "\">";
    if (previewUrl) html += "<img src=\"" + escapeHtml(previewUrl) + "\" alt=\"\">";
    html += "<div><p class=\"scan-kicker\">" + (source === "manual" ? "Card number" : "Card number read") + "</p>";
    html += "<h2 class=\"scan-card-name\" tabindex=\"-1\">" + escapeHtml(name) + "</h2>";
    html += "<p class=\"scan-card-code\">" + escapeHtml(code) + "</p></div></div>";
    hideManual();
    var i;
    if (match.lang === "JP") {
      matchVid = "";
      matchVids = [];
      html += "<div class=\"scan-jp\"><p class=\"scan-kicker\">Japanese card</p>";
      html += "<p>This PSA label is Japanese. The versions listed here are the English catalog entries, so no English version is selected.</p>";
      html += "<a class=\"scan-btn scan-primary\" href=\"../japanese/\">See Japanese PSA 10 listings</a></div>";
    }
    if (matchVid) {
      var hit = null;
      var rest = [];
      for (i = 0; i < rows.length; i++) {
        if (rows[i][0] === matchVid) hit = rows[i];
        else rest.push(rows[i]);
      }
      if (hit) {
        html += "<div class=\"scan-hero\">";
        html += thumbHtml(code, hit, true);
        html += "<div class=\"scan-hero-text\"><p class=\"scan-kicker\">Your version</p>";
        html += "<h2 class=\"scan-hero-name\">" + escapeHtml(hit[1]) + "</h2>";
        if (hit[2]) html += "<p class=\"scan-ver-sub\">" + escapeHtml(hit[2]) + "</p>";
        html += "<p class=\"scan-ver-match\">Matches the PSA label</p>";
        if (match.lang === "JP") html += "<p class=\"scan-label-lang\">Japanese PSA label</p>";
        html += "<a class=\"scan-btn scan-primary\" href=\"" + escapeHtml("../card/" + code.toLowerCase() + "/#p-" + hit[0]) + "\" data-version-id=\"" + escapeHtml(hit[0]) + "\" data-scan-code=\"" + escapeHtml(code) + "\">Open card page and listings</a>";
        html += "</div></div>";
        if (rest.length) {
          html += "<details class=\"scan-other\"><summary>Other versions</summary><ul class=\"scan-vers\">";
          for (i = 0; i < rest.length; i++) html += versionItemHtml(code, entry, rest[i], false, "");
          html += "</ul></details>";
        }
      } else matchVid = "";
    }
    if (!matchVid) {
      var group = [];
      var other = [];
      var grouped = matchVids.length > 1;
      for (i = 0; i < rows.length; i++) {
        if (grouped && matchVids.indexOf(rows[i][0]) >= 0) group.push(rows[i]);
        else other.push(rows[i]);
      }
      if (grouped && group.length > 1) {
        html += "<div class=\"scan-choose-head\"><h2>The PSA label points to these versions</h2><span class=\"scan-count\">" + group.length + " versions</span></div>";
        html += "<p class=\"scan-check\">" + CHECK_NOTE + "</p>";
        html += "<ul class=\"scan-vers\">";
        for (i = 0; i < group.length; i++) html += versionItemHtml(code, entry, group[i], false, "");
        html += "</ul>";
        if (other.length) {
          html += "<div class=\"scan-choose-head\"><h2>Other versions</h2><span class=\"scan-count\">" + other.length + " versions</span></div>";
          html += "<ul class=\"scan-vers\">";
          for (i = 0; i < other.length; i++) html += versionItemHtml(code, entry, other[i], false, "");
          html += "</ul>";
        }
      } else {
        var count = rows.length;
        if (count === 1) html += "<div class=\"scan-choose-head\"><h2>Your card</h2><span class=\"scan-count\">1 version</span></div>";
        else html += "<div class=\"scan-choose-head\"><h2>Choose your version</h2><span class=\"scan-count\">" + count + " versions</span></div>";
        html += "<p class=\"scan-check\">" + CHECK_NOTE + "</p>";
        html += "<ul class=\"scan-vers\">";
        for (i = 0; i < rows.length; i++) html += versionItemHtml(code, entry, rows[i], false, "");
        html += "</ul>";
      }
    }
    html += afterHtml();
    els.result.innerHTML = html;
    els.result.hidden = false;
    els.result.setAttribute("data-codes", code);
    if (matchVid) els.result.setAttribute("data-matched-vid", matchVid);
    else els.result.removeAttribute("data-matched-vid");
    if (matchVids.length) els.result.setAttribute("data-label-vids", matchVids.join(","));
    else els.result.removeAttribute("data-label-vids");
    if (match.lang) els.result.setAttribute("data-label-lang", match.lang);
    else els.result.removeAttribute("data-label-lang");
    setPageState("result");
    var title = els.result.querySelector(".scan-card-name");
    if (title) title.focus();
    bindResult();
  }

  function afterHtml() {
    return "<div class=\"scan-after\"><p>Japanese card? See <a href=\"../japanese/\">Japanese PSA 10 listings</a>.</p>" +
      "<button type=\"button\" class=\"scan-btn\" id=\"scan-again\">Scan another card</button></div>";
  }

  function bindResult() {
    var links = els.result.querySelectorAll("a.scan-ver, a.scan-primary");
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener("click", function () { track("scan_pick"); });
    }
    var again = $("scan-again");
    if (again) again.addEventListener("click", resetScan);
    var picks = els.result.querySelectorAll("button[data-pick-code]");
    for (var j = 0; j < picks.length; j++) {
      picks[j].addEventListener("click", function (ev) {
        var code = ev.currentTarget.getAttribute("data-pick-code");
        renderVersions(code, "ocr");
      });
    }
  }

  function renderCodes(codes, source, match) {
    if (codes.length === 1) {
      renderVersions(codes[0], source, match || {});
      return;
    }
    var html = "<h2 tabindex=\"-1\">More than one card number was read. Choose the one on your card.</h2>";
    html += "<div class=\"scan-codes\">";
    hideManual();
    for (var i = 0; i < codes.length; i++) {
      html += "<button type=\"button\" class=\"scan-btn\" data-pick-code=\"" + escapeHtml(codes[i]) + "\" data-scan-code=\"" + escapeHtml(codes[i]) + "\">" + escapeHtml(codes[i]) + "</button>";
    }
    html += "</div>" + afterHtml();
    els.result.innerHTML = html;
    els.result.hidden = false;
    els.result.setAttribute("data-codes", codes.join(","));
    els.result.removeAttribute("data-matched-vid");
    els.result.removeAttribute("data-label-vids");
    els.result.removeAttribute("data-label-lang");
    setPageState("result");
    var title = els.result.querySelector("h2");
    if (title) title.focus();
    bindResult();
  }

  function renderMiss(kind) {
    var html = "";
    if (kind === "load") {
      html += "<h2 tabindex=\"-1\">The reader could not load.</h2><p>Check your connection and try again, or type the card number.</p>";
    } else if (kind === "unknown") {
      html += "<h2 tabindex=\"-1\">No card number was read.</h2>";
    } else {
      html += "<div class=\"scan-summary" + (previewUrl ? "" : " is-text") + "\">";
      if (previewUrl) html += "<img src=\"" + escapeHtml(previewUrl) + "\" alt=\"\">";
      html += "<h2 tabindex=\"-1\">No card number was read.</h2></div>";
    }
    html += afterHtml();
    els.result.innerHTML = html;
    els.result.hidden = false;
    els.result.setAttribute("data-codes", "");
    els.result.removeAttribute("data-matched-vid");
    els.result.removeAttribute("data-label-vids");
    els.result.removeAttribute("data-label-lang");
    if (kind === "unknown") {
      if (els.manualError) {
        els.manualError.hidden = false;
        els.manualError.textContent = "No card with that number was found. Check the number and try again.";
      }
      if (els.manualInput) els.manualInput.setAttribute("aria-invalid", "true");
      els.manual.hidden = false;
      if (els.retry) els.retry.hidden = false;
    } else {
      showManual(false);
    }
    setPageState("miss");
    var title = els.result.querySelector("h2");
    if (title) title.focus();
    bindResult();
  }

  function resetScan() {
    jobSeq++;
    IMAGE_JOB++;
    closeCamera(false);
    revokeUrls();
    clearPreview();
    clearResult();
    setStatus("");
    SHOT_KIND = "whole";
    CLOSEUP_USED = false;
    FIRST_CARD_LINES = [];
    FIRST_CARD_NAME = false;
    MISS_KIND = "";
    setCardMode("raw");
    if (els.file) els.file.value = "";
    if (els.camera) els.camera.value = "";
    if (els.manualInput) els.manualInput.value = "";
    hideManual();
    setPageState("initial");
  }

  function bindPicker(input, kind) {
    if (!input) return;
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      input.value = "";
      if (!file) {
        if (MISS_KIND === "miss") renderMiss("miss");
        return;
      }
      beginShot(file, kind || "whole");
    });
  }

  function normalizeManual(raw) {
    var s = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
    var m = s.match(/^P-?([0-9O]{3})$/);
    if (m) return "P-" + m[1].replace(/O/g, "0");
    m = s.match(/^(OP|ST|EB|PRB)-?([0-9O]{2})-?([0-9O]{3})$/);
    if (m) return m[1] + m[2].replace(/O/g, "0") + "-" + m[3].replace(/O/g, "0");
    return "";
  }

  function ocrDigits(text) {
    var t = String(text || "").toUpperCase();
    t = t.replace(/(OP|ST|EB|PRB)(\s?)([0-9O]{2})(\s*-?\s*)([0-9O]{3})/g, function (_, pre, sp, a, mid, b) {
      return pre + sp + a.replace(/O/g, "0") + mid + b.replace(/O/g, "0");
    });
    t = t.replace(/(^|[^A-Z0-9])(P\s*-\s*)([0-9O]{3})/g, function (_, lead, pre, digits) {
      return lead + pre + digits.replace(/O/g, "0");
    });
    return t;
  }

  function extractCodes(text) {
    var t = ocrDigits(text);
    var found = [];
    var m;
    RE_STD.lastIndex = 0;
    while ((m = RE_STD.exec(t))) {
      var raw = m[0];
      var letters = raw.match(/^(OP|ST|EB|PRB)/)[1];
      var digits = raw.replace(/\D/g, "");
      if (digits.length === 5) {
        var code = letters + digits.slice(0, 2) + "-" + digits.slice(2);
        if (indexData.codes[code] && found.indexOf(code) < 0) found.push(code);
      }
    }
    RE_P.lastIndex = 0;
    while ((m = RE_P.exec(t))) {
      var pd = m[0].replace(/\D/g, "");
      var pc = "P-" + pd;
      if (indexData.codes[pc] && found.indexOf(pc) < 0) found.push(pc);
    }
    return found;
  }

  function codesFromLines(lines) {
    var found = [];
    var blob = lines.join("\n");
    var parts = lines.concat([blob]);
    for (var i = 0; i < parts.length; i++) {
      var got = extractCodes(parts[i]);
      for (var j = 0; j < got.length; j++) {
        if (found.indexOf(got[j]) < 0) found.push(got[j]);
      }
    }
    return found;
  }

  function digitScoresReliable(text, scores) {
    var t = ocrDigits(text);
    var matched = false;
    var patterns = [RE_STD, RE_P];
    for (var p = 0; p < patterns.length; p++) {
      patterns[p].lastIndex = 0;
      var m;
      while ((m = patterns[p].exec(t))) {
        var raw = m[0];
        var code = "";
        if (p === 0) {
          var letters = raw.match(/^(OP|ST|EB|PRB)/)[1];
          var digits = raw.replace(/\D/g, "");
          if (digits.length === 5) code = letters + digits.slice(0, 2) + "-" + digits.slice(2);
        } else {
          code = "P-" + raw.replace(/\D/g, "");
        }
        if (!code || !indexData.codes[code]) continue;
        matched = true;
        var start = m.index;
        var end = m.index + m[0].length;
        if (!scores || end > scores.length) return false;
        for (var i = start; i < end; i++) {
          var ch = scores[i] && scores[i].ch;
          if (!ch) return false;
          if ((ch >= "0" && ch <= "9") || ch === "O" || ch === "o") {
            if (scores[i].p < DIGIT_MIN_P) return false;
          }
        }
      }
    }
    return matched;
  }

  function reliableCodes(reads) {
    var found = [];
    for (var i = 0; i < reads.length; i++) {
      var read = reads[i];
      if (!digitScoresReliable(read.text, read.scores)) continue;
      var got = extractCodes(read.text);
      for (var j = 0; j < got.length; j++) {
        if (found.indexOf(got[j]) < 0) found.push(got[j]);
      }
    }
    if (!found.length && reads.length) {
      var blob = reads.map(function (r) { return r.text; }).join("\n");
      var blobScores = [];
      for (var k = 0; k < reads.length; k++) {
        if (k) blobScores.push({ ch: "\n", p: 1 });
        blobScores = blobScores.concat(reads[k].scores || []);
      }
      if (digitScoresReliable(blob, blobScores)) found = extractCodes(blob);
    }
    return found;
  }

  function sameCodes(a, b) {
    if (a.length !== b.length) return false;
    var left = a.slice().sort();
    var right = b.slice().sort();
    for (var i = 0; i < left.length; i++) if (left[i] !== right[i]) return false;
    return true;
  }

  function agreedCodes(groups) {
    if (!groups.length) return [];
    for (var i = 0; i < groups.length; i++) {
      if (!groups[i] || !groups[i].length) return [];
    }
    for (var j = 1; j < groups.length; j++) {
      if (!sameCodes(groups[0], groups[j])) return [];
    }
    return groups[0].slice();
  }

  function normText(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function editDistance(a, b) {
    var prev = [];
    for (var j = 0; j <= b.length; j++) prev[j] = j;
    for (var i = 1; i <= a.length; i++) {
      var cur = [i];
      for (var k = 1; k <= b.length; k++) {
        var cost = a.charAt(i - 1) === b.charAt(k - 1) ? 0 : 1;
        cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + cost);
      }
      prev = cur;
    }
    return prev[b.length];
  }

  function nameAllowedEdit(name) {
    if (name.length <= 5) return 0;
    if (name.length <= 11) return NAME_MAX_EDIT_SHORT;
    return NAME_MAX_EDIT_LONG;
  }

  function nameMatchesLines(code, lines) {
    var entry = indexData.codes[code];
    if (!entry) return false;
    var name = normText(entry[0]);
    if (!name) return false;
    var allowed = nameAllowedEdit(name);
    for (var i = 0; i < lines.length; i++) {
      var line = normText(lines[i]);
      if (!line) continue;
      if (line === name || line.indexOf(name) >= 0) return true;
      if (allowed > 0 && Math.abs(line.length - name.length) <= allowed && editDistance(name, line) <= allowed) return true;
    }
    var blob = "";
    for (var n = 0; n < lines.length; n++) blob += normText(lines[n]);
    if (blob.indexOf(name) >= 0) return true;
    if (allowed > 0 && blob.length >= name.length) {
      for (var p = 0; p <= blob.length - name.length; p++) {
        if (editDistance(name, blob.substr(p, name.length)) <= allowed) return true;
      }
    }
    return false;
  }

  function confirmCodes(groups, lines) {
    var agreed = agreedCodes(groups);
    if (agreed.length !== 1) return [];
    var code = agreed[0];
    if (!nameMatchesLines(code, lines)) return [];
    var seen = [];
    for (var i = 0; i < groups.length; i++) {
      for (var j = 0; j < groups[i].length; j++) {
        if (seen.indexOf(groups[i][j]) < 0) seen.push(groups[i][j]);
      }
    }
    for (var k = 0; k < seen.length; k++) {
      if (seen[k] !== code && nameMatchesLines(seen[k], lines)) return [];
    }
    return [code];
  }

  function toGray(image) {
    var gray = new ImageData(image.width, image.height);
    for (var i = 0; i < image.data.length; i += 4) {
      var y = (image.data[i] * 0.299 + image.data[i + 1] * 0.587 + image.data[i + 2] * 0.114) | 0;
      gray.data[i] = gray.data[i + 1] = gray.data[i + 2] = y;
      gray.data[i + 3] = 255;
    }
    return gray;
  }

  async function cachedBytes(name, onProgress) {
    var url = SCAN_DIR + name;
    var cache = null;
    try { cache = await caches.open(CACHE_NAME); } catch (e) { cache = null; }
    if (cache) {
      var hit = await cache.match(url);
      if (hit) return new Uint8Array(await hit.arrayBuffer());
    }
    var res = await fetch(url);
    if (!res.ok) throw new Error("reader file");
    var buf = await res.arrayBuffer();
    if (cache) {
      try { await cache.put(url, new Response(buf.slice(0), { headers: { "Content-Type": res.headers.get("Content-Type") || "application/octet-stream" } })); } catch (e) {}
    }
    if (onProgress) onProgress(buf.byteLength);
    return new Uint8Array(buf);
  }

  async function loadReader(onProgress) {
    if (reader) return reader;
    if (readerPromise) return readerPromise;
    readerPromise = (async function () {
      var total = 0;
      var sizes = [];
      // Known uncompressed sizes for progress; updated if a fetch reports bytes.
      var planned = [53725, 24738, 14848852, 2432880, 10690752, 26249];
      var plannedTotal = planned.reduce(function (a, b) { return a + b; }, 0);
      var loaded = 0;
      function bump(n) {
        loaded += n;
        var pct = Math.max(0, Math.min(99, Math.round(loaded * 100 / plannedTotal)));
        setStatus("Loading the reader… " + pct + "%");
      }
      setStatus("Loading the reader… 0%");
      var blobs = {};
      for (var i = 0; i < READER_FILES.length; i++) {
        var before = loaded;
        blobs[READER_FILES[i]] = await cachedBytes(READER_FILES[i], bump);
        if (loaded === before) bump(blobs[READER_FILES[i]].byteLength);
        sizes.push(blobs[READER_FILES[i]].byteLength);
        total += blobs[READER_FILES[i]].byteLength;
      }
      setStatus("Loading the reader… 100%");
      var ort = await import(SCAN_DIR + "ort.wasm.min.mjs");
      ort.env.wasm.wasmPaths = new URL(SCAN_DIR, location.href).href;
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      var det = await ort.InferenceSession.create(blobs["ch_PP-OCRv3_det_infer.onnx"], { executionProviders: ["wasm"] });
      var rec = await ort.InferenceSession.create(blobs["ch_PP-OCRv3_rec_infer.onnx"], { executionProviders: ["wasm"] });
      var keys = new TextDecoder("utf-8").decode(blobs["ppocr_keys_v1.txt"]).split(/\n/);
      if (keys.length && keys[keys.length - 1] === "") keys.pop();
      reader = { ort: ort, det: det, rec: rec, chars: ["blank"].concat(keys).concat([" "]) };
      var probe = new Float32Array(3 * 320 * 320);
      var pt = Date.now();
      await det.run({ x: new ort.Tensor("float32", probe, [1, 3, 320, 320]) });
      slowDevice = Date.now() - pt >= 90;
      speedProbed = true;
      readerReady = true;
      return reader;
    })();
    try {
      return await readerPromise;
    } catch (err) {
      readerPromise = null;
      throw err;
    }
  }

  function decodeFile(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () {
        return decodeImg(file);
      });
    }
    return decodeImg(file);
  }

  function decodeImg(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      objectUrls.push(url);
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("decode")); };
      img.src = url;
    });
  }

  function drawScaled(src, maxLong) {
    var w = src.width || src.naturalWidth;
    var h = src.height || src.naturalHeight;
    var longEdge = Math.max(w, h);
    var cap = maxLong || 2800;
    var scale = longEdge > cap ? cap / longEdge : 1;
    var cw = Math.max(1, Math.round(w * scale));
    var ch = Math.max(1, Math.round(h * scale));
    var canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(src, 0, 0, cw, ch);
    if (src.close) src.close();
    return ctx.getImageData(0, 0, cw, ch);
  }

  function scaleBox(box, fromW, fromH, toW, toH) {
    return [
      Math.max(0, Math.round(box[0] * toW / fromW)),
      Math.max(0, Math.round(box[1] * toH / fromH)),
      Math.min(toW, Math.round(box[2] * toW / fromW)),
      Math.min(toH, Math.round(box[3] * toH / fromH))
    ];
  }

  function fitCrop(image, box, targetLong) {
    var crop = cropImage(image, box);
    var longEdge = Math.max(crop.width, crop.height);
    if (longEdge < 640) return scaleImage(crop, targetLong || 960);
    if (longEdge > (targetLong || 1280)) {
      var scale = (targetLong || 1280) / longEdge;
      var cw = Math.max(1, Math.round(crop.width * scale));
      var ch = Math.max(1, Math.round(crop.height * scale));
      var src = imageCanvas(crop);
      var canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      var ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(src, 0, 0, cw, ch);
      return ctx.getImageData(0, 0, cw, ch);
    }
    return crop;
  }

  function detTensor(image) {
    var h = image.height, w = image.width;
    var limit = 960;
    var ratio = Math.max(h, w) > limit ? limit / Math.max(h, w) : 1;
    var nh = Math.max(32, Math.ceil(Math.round(h * ratio) / 32) * 32);
    var nw = Math.max(32, Math.ceil(Math.round(w * ratio) / 32) * 32);
    var canvas = document.createElement("canvas");
    canvas.width = nw;
    canvas.height = nh;
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    var src = imageCanvas(image);
    ctx.drawImage(src, 0, 0, nw, nh);
    var pix = ctx.getImageData(0, 0, nw, nh).data;
    var data = new Float32Array(3 * nh * nw);
    var mean = [0.485, 0.456, 0.406];
    var std = [0.229, 0.224, 0.225];
    for (var y = 0; y < nh; y++) {
      for (var x = 0; x < nw; x++) {
        var i = (y * nw + x) * 4;
        for (var c = 0; c < 3; c++) {
          data[c * nh * nw + y * nw + x] = ((pix[i + c] / 255) - mean[c]) / std[c];
        }
      }
    }
    return { data: data, nh: nh, nw: nw, srcW: w, srcH: h };
  }

  function findBoxes(pred, mh, mw, srcW, srcH) {
    var thresh = 0.3;
    var seen = new Uint8Array(mh * mw);
    var boxes = [];
    for (var y0 = 0; y0 < mh; y0++) {
      for (var x0 = 0; x0 < mw; x0++) {
        var start = y0 * mw + x0;
        if (seen[start] || pred[start] <= thresh) continue;
        var stack = [start];
        seen[start] = 1;
        var minx = x0, maxx = x0, miny = y0, maxy = y0, n = 0;
        while (stack.length) {
          var p = stack.pop();
          var y = (p / mw) | 0;
          var x = p - y * mw;
          n++;
          if (x < minx) minx = x;
          if (x > maxx) maxx = x;
          if (y < miny) miny = y;
          if (y > maxy) maxy = y;
          for (var dy = -1; dy <= 1; dy++) {
            var yy = y + dy;
            if (yy < 0 || yy >= mh) continue;
            for (var dx = -1; dx <= 1; dx++) {
              var xx = x + dx;
              if (xx < 0 || xx >= mw) continue;
              var q = yy * mw + xx;
              if (!seen[q] && pred[q] > thresh) {
                seen[q] = 1;
                stack.push(q);
              }
            }
          }
        }
        if (n < 8 || maxx - minx < 3 || maxy - miny < 3) continue;
        var bw = maxx - minx + 1, bh = maxy - miny + 1;
        var dist = (bw * bh) * 1.6 / Math.max(2 * (bw + bh), 1);
        var x1 = Math.max(0, Math.floor((minx - dist) * srcW / mw));
        var y1 = Math.max(0, Math.floor((miny - dist) * srcH / mh));
        var x2 = Math.min(srcW, Math.ceil((maxx + 1 + dist) * srcW / mw));
        var y2 = Math.min(srcH, Math.ceil((maxy + 1 + dist) * srcH / mh));
        boxes.push([x1, y1, x2, y2]);
      }
    }
    return boxes;
  }

  async function recognizeCrop(image, box, nearest) {
    var x1 = box[0], y1 = box[1], x2 = box[2], y2 = box[3];
    var cw = x2 - x1, ch = y2 - y1;
    if (cw < 2 || ch < 2) return { text: "", scores: [] };
    var imgW = Math.min(960, Math.max(16, Math.ceil(48 * cw / Math.max(ch, 1))));
    var src = imageCanvas(image);
    var canvas = document.createElement("canvas");
    canvas.width = imgW;
    canvas.height = 48;
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (nearest) ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, x1, y1, cw, ch, 0, 0, imgW, 48);
    var pix = ctx.getImageData(0, 0, imgW, 48).data;
    var data = new Float32Array(3 * 48 * imgW);
    for (var y = 0; y < 48; y++) {
      for (var x = 0; x < imgW; x++) {
        var i = (y * imgW + x) * 4;
        for (var c = 0; c < 3; c++) {
          data[c * 48 * imgW + y * imgW + x] = ((pix[i + c] / 255) - 0.5) / 0.5;
        }
      }
    }
    var tensor = new reader.ort.Tensor("float32", data, [1, 3, 48, imgW]);
    var recT0 = Date.now();
    var out = await reader.rec.run({ x: tensor });
    var recMs = Date.now() - recT0;
    perf.recMs += recMs;
    perf.recN += 1;
    noteCall(recMs);
    var key = Object.keys(out)[0];
    var tensorOut = out[key];
    var dims = tensorOut.dims;
    var T = dims[1];
    var C = dims[2];
    var arr = tensorOut.data;
    var chars = [];
    var scores = [];
    var prev = -1;
    for (var t = 0; t < T; t++) {
      var best = 0;
      var bestV = -Infinity;
      var base = t * C;
      for (var k = 0; k < C; k++) {
        var v = arr[base + k];
        if (v > bestV) { bestV = v; best = k; }
      }
      if (best !== prev && best !== 0 && best < reader.chars.length) {
        chars.push(reader.chars[best]);
        scores.push({ ch: reader.chars[best], p: bestV });
      }
      prev = best;
    }
    return { text: chars.join(""), scores: scores };
  }

  async function detectBoxes(image) {
    var t0 = Date.now();
    var prep = detTensor(image);
    var input = new reader.ort.Tensor("float32", prep.data, [1, 3, prep.nh, prep.nw]);
    var detOut = await reader.det.run({ x: input });
    var detKey = Object.keys(detOut)[0];
    var map = detOut[detKey];
    var mh = map.dims[2], mw = map.dims[3];
    var boxes = findBoxes(map.data, mh, mw, prep.srcW, prep.srcH);
    var detMs = Date.now() - t0;
    perf.detectMs += detMs;
    perf.detectN += 1;
    noteCall(detMs);
    return boxes;
  }

  async function readBoxes(image, nearest, boxes, trim) {
    if (!boxes) {
      if (callWouldOverrun(lastCallMs)) return { codes: [], lines: [], reads: [], boxes: [], complete: false };
      boxes = await detectBoxes(image);
    }
    var reads = [];
    var crops = [];
    var complete = true;
    for (var i = 0; i < boxes.length; i++) {
      if (pastDeadline() || callWouldOverrun(lastCallMs)) { complete = false; break; }
      var rec = await recognizeCrop(image, boxes[i], nearest);
      if (rec.text) {
        reads.push({ text: rec.text, scores: rec.scores, box: boxes[i] });
        crops.push({ box: boxes[i], text: rec.text, scores: rec.scores });
      }
    }
    var codes = reliableCodes(reads);
    if (!codes.length && trim) {
      var order = [];
      for (var j = 0; j < crops.length; j++) {
        var sample = crops[j].text.toUpperCase().replace(/\s/g, "");
        if (!/[0-9]/.test(sample)) continue;
        var codeLike = /(OP|ST|EB|PRB)\d|P-?\d/.test(sample);
        order.push({ crop: crops[j], rank: codeLike ? 0 : 1 });
      }
      order.sort(function (a, b) { return a.rank - b.rank; });
      var tried = 0;
      for (var t = 0; t < order.length && tried < 4; t++) {
        if (order[t].rank !== 0 && tried > 0) break;
        var b = order[t].crop.box;
        var width = b[2] - b[0];
        var fracs = [0.10, 0.18];
        for (var f = 0; f < fracs.length; f++) {
          if (pastDeadline() || callWouldOverrun(lastCallMs) || tried >= 4) { complete = false; break; }
          tried++;
          var trimmed = [b[0], b[1], b[2] - Math.round(width * fracs[f]), b[3]];
          if (trimmed[2] - trimmed[0] < 8) continue;
          var again = await recognizeCrop(image, trimmed, nearest);
          var got = reliableCodes([{ text: again.text, scores: again.scores }]);
          if (got.length) {
            for (var g = 0; g < got.length; g++) {
              if (codes.indexOf(got[g]) < 0) codes.push(got[g]);
            }
            if (again.text) reads.push({ text: again.text, scores: again.scores, box: trimmed });
            break;
          }
        }
        if (codes.length) break;
      }
    }
    return {
      codes: codes,
      lines: reads.map(function (r) { return r.text; }),
      reads: reads,
      boxes: boxes,
      complete: complete
    };
  }

  async function readImage(image, nearest, boxes) {
    return readBoxes(image, nearest, boxes, true);
  }

  function cropImage(image, box) {
    var x1 = Math.max(0, box[0]), y1 = Math.max(0, box[1]);
    var x2 = Math.min(image.width, box[2]), y2 = Math.min(image.height, box[3]);
    var w = Math.max(1, x2 - x1), h = Math.max(1, y2 - y1);
    var src = imageCanvas(image);
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(src, x1, y1, w, h, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  }

  function rotateImage(image, turns) {
    var src = document.createElement("canvas");
    src.width = image.width;
    src.height = image.height;
    src.getContext("2d").putImageData(image, 0, 0);
    var canvas = document.createElement("canvas");
    var t = ((turns % 4) + 4) % 4;
    canvas.width = t % 2 ? image.height : image.width;
    canvas.height = t % 2 ? image.width : image.height;
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(t * Math.PI / 2);
    ctx.drawImage(src, -image.width / 2, -image.height / 2);
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  }

  function contentBounds(image) {
    var w = image.width, h = image.height, data = image.data;
    var minX = w, minY = h, maxX = 0, maxY = 0, hits = 0;
    for (var y = 0; y < h; y += 3) {
      for (var x = 0; x < w; x += 3) {
        var i = (y * w + x) * 4;
        if (data[i] > 246 && data[i + 1] > 246 && data[i + 2] > 246) continue;
        hits++;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    if (hits < 40 || maxX - minX < 40 || maxY - minY < 40) return null;
    var padX = Math.round((maxX - minX) * 0.03);
    var padY = Math.round((maxY - minY) * 0.03);
    return [Math.max(0, minX - padX), Math.max(0, minY - padY), Math.min(w, maxX + padX), Math.min(h, maxY + padY)];
  }

  function scaleImage(image, targetLong) {
    var longEdge = Math.max(image.width, image.height);
    if (longEdge >= targetLong) return image;
    var scale = targetLong / longEdge;
    var cw = Math.max(1, Math.round(image.width * scale));
    var ch = Math.max(1, Math.round(image.height * scale));
    var src = imageCanvas(image);
    var canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(src, 0, 0, cw, ch);
    return ctx.getImageData(0, 0, cw, ch);
  }

  function cornerBackground(image) {
    var w = image.width, h = image.height, data = image.data;
    var pts = [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3], [Math.floor(w / 2), 2], [2, Math.floor(h / 2)]];
    var rs = [], gs = [], bs = [];
    for (var i = 0; i < pts.length; i++) {
      var x = Math.max(0, Math.min(w - 1, pts[i][0]));
      var y = Math.max(0, Math.min(h - 1, pts[i][1]));
      var p = (y * w + x) * 4;
      rs.push(data[p]); gs.push(data[p + 1]); bs.push(data[p + 2]);
    }
    rs.sort(function (a, b) { return a - b; });
    gs.sort(function (a, b) { return a - b; });
    bs.sort(function (a, b) { return a - b; });
    var mid = Math.floor(rs.length / 2);
    return [rs[mid], gs[mid], bs[mid]];
  }

  function isPagePixel(data, i, bg) {
    var dr = Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]);
    if (dr <= 36) return true;
    return data[i] > 246 && data[i + 1] > 246 && data[i + 2] > 246;
  }

  function cardBox(image) {
    var w = image.width, h = image.height, data = image.data;
    var bg = cornerBackground(image);
    if (bg[0] + bg[1] + bg[2] < 600) return null;
    var step = 3;
    var rows = [];
    for (var y = 0; y < h; y += step) {
      var hits = 0, n = 0;
      for (var x = 0; x < w; x += step) {
        n++;
        if (!isPagePixel(data, (y * w + x) * 4, bg)) hits++;
      }
      rows.push([y, hits / Math.max(1, n)]);
    }
    var flags = [];
    for (var f = 0; f < rows.length; f++) flags.push(rows[f][1] >= 0.18);
    var gap = 0;
    while (gap < flags.length) {
      if (flags[gap]) { gap++; continue; }
      var gapEnd = gap;
      while (gapEnd < flags.length && !flags[gapEnd]) gapEnd++;
      if (gap > 0 && gapEnd < flags.length && (gapEnd - gap) * step <= 36) {
        for (var fill = gap; fill < gapEnd; fill++) flags[fill] = true;
      }
      gap = gapEnd;
    }
    var best = null, start = -1;
    for (var r = 0; r <= flags.length; r++) {
      var dense = r < flags.length && flags[r];
      if (dense && start < 0) start = r;
      if (!dense && start >= 0) {
        var strong = 0;
        for (var s = start; s < r; s++) if (rows[s][1] > strong) strong = rows[s][1];
        var run = [rows[start][0], Math.min(h, rows[r - 1][0] + step)];
        if (strong >= 0.40 && (!best || run[1] - run[0] > best[1] - best[0])) best = run;
        start = -1;
      }
    }
    if (!best || best[1] - best[0] < 40) return null;
    var y1 = best[0], y2 = best[1];
    var xs = [];
    for (var x2 = 0; x2 < w; x2 += step) {
      var chits = 0, cn = 0;
      for (var y3 = y1; y3 < y2; y3 += step) {
        cn++;
        if (!isPagePixel(data, (y3 * w + x2) * 4, bg)) chits++;
      }
      if (chits / Math.max(1, cn) >= 0.28) xs.push(x2);
    }
    if (xs.length < 8) return null;
    var x1 = Math.max(0, xs[0] - 4);
    var xRight = Math.min(w, xs[xs.length - 1] + step + 4);
    y1 = Math.max(0, y1 - 4);
    y2 = Math.min(h, y2 + 4);
    if (xRight - x1 < 40 || y2 - y1 < 40) return null;
    return [x1, y1, xRight, y2];
  }

  function borderDarkRatio(image, box) {
    var w = image.width, data = image.data;
    var dark = 0, tot = 0;
    for (var y = box[1]; y < box[3]; y += 4) {
      for (var x = box[0]; x < Math.min(box[2], box[0] + 8); x++) {
        var i = (y * w + x) * 4;
        tot++;
        if (data[i] + data[i + 1] + data[i + 2] < 280) dark++;
      }
      for (var x2 = Math.max(box[0], box[2] - 8); x2 < box[2]; x2++) {
        var j = (y * w + x2) * 4;
        tot++;
        if (data[j] + data[j + 1] + data[j + 2] < 280) dark++;
      }
    }
    return tot ? dark / tot : 1;
  }

  function listingCardBox(image) {
    if (image.height / image.width < 1.8) return null;
    var box = cardBox(image);
    if (!box) return null;
    var cw = box[2] - box[0], ch = box[3] - box[1];
    var wr = cw / image.width;
    var ar = cw / Math.max(1, ch);
    if (wr < 0.52 || wr > 0.82) return null;
    if (ar < 0.66 || ar > 0.82) return null;
    if (borderDarkRatio(image, box) > 0.48) return null;
    return box;
  }

  function nameBandBox(card) {
    var ch = card[3] - card[1];
    var top = card[1] + Math.round(ch * 0.72);
    return [card[0], top, card[2], card[3]];
  }

  function tileBoxes(image) {
    var w = image.width, h = image.height;
    var bounds = listingCardBox(image) || cardBox(image) || contentBounds(image);
    var x1 = 0, y1 = 0, x2 = w, y2 = h;
    if (bounds) {
      x1 = bounds[0]; y1 = bounds[1]; x2 = bounds[2]; y2 = bounds[3];
    }
    var cw = Math.max(1, x2 - x1), ch = Math.max(1, y2 - y1);
    var boxes = [];
    function add(a, b, c, d) {
      var left = Math.max(0, Math.min(a, w - 1));
      var top = Math.max(0, Math.min(b, h - 1));
      var right = Math.max(left + 32, Math.min(w, c));
      var bottom = Math.max(top + 32, Math.min(h, d));
      boxes.push([left, top, right, bottom]);
    }
    add(x1, y1 + Math.round(ch * 0.70), x2, y2);
    add(x1 + Math.round(cw * 0.42), y1 + Math.round(ch * 0.48), x2, y2);
    add(x1 + Math.round(cw * 0.78), y1 + Math.round(ch * 0.18), x2, y2);
    return boxes;
  }

  function locateBounds(image) {
    return listingCardBox(image) || cardBox(image) || contentBounds(image) || [0, 0, image.width, image.height];
  }

  function lowerBandBox(bounds) {
    var h = bounds[3] - bounds[1];
    return [bounds[0], bounds[1] + Math.round(h * 0.78), bounds[2], bounds[3]];
  }

  function cornerBandBox(bounds) {
    var w = bounds[2] - bounds[0], h = bounds[3] - bounds[1];
    return [bounds[0] + Math.round(w * 0.28), bounds[1] + Math.round(h * 0.70), bounds[2], bounds[3]];
  }

  function labelBandBox(image, bounds) {
    var h = bounds[3] - bounds[1];
    var y1 = bounds[1];
    if (bounds[1] > image.height * 0.06) y1 = Math.max(0, bounds[1] - Math.round(image.height * 0.18));
    var y2 = Math.min(image.height, bounds[1] + Math.round(h * 0.34));
    if (y2 - y1 < 32) y2 = Math.min(image.height, y1 + 32);
    return [bounds[0], y1, bounds[2], y2];
  }

  function boxKey(box) {
    return box[0] + "," + box[1] + "," + box[2] + "," + box[3];
  }

  function pickCandidateBoxes(reads) {
    var picked = [];
    var seen = {};
    function add(box) {
      if (!box) return;
      var key = boxKey(box);
      if (seen[key]) return;
      seen[key] = 1;
      picked.push(box);
    }
    var codeBoxes = [];
    var i;
    for (i = 0; i < reads.length; i++) {
      var text = reads[i].text || "";
      var codes = extractCodes(text);
      var compact = text.toUpperCase().replace(/\s/g, "");
      var codeLike = codes.length || /(OP|ST|EB|PRB)\d{0,2}-?\d{2,3}/.test(compact) || /P-?\d{2,3}/.test(compact);
      if (codeLike) {
        add(reads[i].box);
        codeBoxes.push(reads[i].box);
      }
    }
    var nameAdds = 0;
    for (i = 0; i < reads.length && nameAdds < 4; i++) {
      var line = reads[i].text || "";
      var letters = line.replace(/[^A-Za-z]/g, "");
      if (letters.length < 4) continue;
      var near = false;
      for (var c = 0; c < codeBoxes.length; c++) {
        var cb = codeBoxes[c];
        var rb = reads[i].box;
        if (rb[3] >= cb[1] - 8 && rb[1] <= cb[3] + Math.round((cb[3] - cb[1]) * 3)) near = true;
      }
      if (near || !codeBoxes.length) {
        add(reads[i].box);
        nameAdds++;
      }
    }
    return picked;
  }

  function seenCodes(groups) {
    var seen = [];
    for (var i = 0; i < groups.length; i++) {
      var group = groups[i] || [];
      for (var j = 0; j < group.length; j++) {
        if (seen.indexOf(group[j]) < 0) seen.push(group[j]);
      }
    }
    return seen;
  }

  function decideVotes(votes, lines, seen) {
    if (!votes.length) return [];
    var code = votes[0].code;
    for (var i = 1; i < votes.length; i++) if (votes[i].code !== code) return [];
    var accepted = [];
    for (var j = 0; j < votes.length; j++) {
      var got = confirmCodes(votes[j].groups, lines);
      if (got.length === 1 && got[0] === code) accepted = got;
    }
    if (accepted.length !== 1) return [];
    for (var k = 0; k < seen.length; k++) {
      if (seen[k] !== code && nameMatchesLines(seen[k], lines)) return [];
    }
    return accepted;
  }

  function labelLikeLines(lines) {
    var blob = (lines || []).join(" ").toUpperCase();
    return blob.indexOf("ONE PIECE") >= 0 || blob.indexOf("ONEPIECE") >= 0 || /\bPSA\b/.test(blob) || /#\s*\d{3}/.test(blob);
  }

  function labelLineBoxes(reads) {
    var picked = [];
    for (var i = 0; i < reads.length; i++) {
      var text = String(reads[i].text || "");
      var up = text.toUpperCase();
      if (/ONE\s*PIECE|PSA|GEM|MT|#\s*\d{3}|20\d{2}/.test(up) || /[A-Z]{4,}/.test(up)) picked.push(reads[i].box);
    }
    return picked.length ? picked : reads.map(function (r) { return r.box; });
  }

  async function confirmRegion(image, job) {
    if (job !== jobSeq || pastDeadline() || callWouldOverrun(lastCallMs)) return { codes: [], lines: [], groups: [], passes: [], seen: [] };
    perf.stages += 1;
    if (callWouldOverrun(lastCallMs)) return { codes: [], lines: [], groups: [], passes: [], seen: [] };
    var boxes = await detectBoxes(image);
    var base = await readBoxes(image, false, boxes, true);
    var lines = (base.lines || []).slice();
    var groups = [base.codes || []];
    var cand = pickCandidateBoxes(base.reads || []);
    if (!base.complete || !base.codes || !base.codes.length || !cand.length) {
      return { codes: [], lines: lines, groups: base.complete ? groups : [], passes: [base.lines || []], seen: base.codes || [] };
    }
    await yieldUi();
    if (job !== jobSeq || pastDeadline() || callWouldOverrun(lastCallMs)) return { codes: [], lines: lines, groups: [], passes: [base.lines || []], seen: base.codes || [] };
    var gray = await readBoxes(toGray(image), false, cand, true);
    lines = lines.concat(gray.lines || []);
    if (!gray.complete) return { codes: [], lines: lines, groups: [], passes: [base.lines || [], gray.lines || []], seen: seenCodes([base.codes || [], gray.codes || []]) };
    groups.push(gray.codes || []);
    await yieldUi();
    if (job !== jobSeq || pastDeadline() || callWouldOverrun(lastCallMs)) return { codes: [], lines: lines, groups: [], passes: [base.lines || [], gray.lines || []], seen: seenCodes(groups) };
    var nearest = await readBoxes(image, true, cand, true);
    lines = lines.concat(nearest.lines || []);
    if (!nearest.complete) return { codes: [], lines: lines, groups: [], passes: [base.lines || [], gray.lines || [], nearest.lines || []], seen: seenCodes(groups.concat([nearest.codes || []])) };
    groups.push(nearest.codes || []);
    var early = agreedCodes([base.codes || [], gray.codes || []]);
    if (early.length === 1 && !(nearest.codes && nearest.codes.length) && job === jobSeq && !pastDeadline() && !callWouldOverrun(lastCallMs)) {
      var retry = await readBoxes(toGray(image), true, cand, true);
      lines = lines.concat(retry.lines || []);
      if (retry.complete && retry.codes && retry.codes.length === 1 && retry.codes[0] === early[0]) groups[2] = retry.codes;
    }
    var agreed = agreedCodes(groups);
    return {
      codes: agreed.length === 1 ? agreed : [],
      lines: lines,
      groups: groups,
      passes: [base.lines || [], gray.lines || [], nearest.lines || []],
      seen: seenCodes(groups)
    };
  }

  async function readLabelBand(image, job) {
    if (job !== jobSeq || pastDeadline() || callWouldOverrun(lastCallMs)) return { lines: [], passes: [], seen: [], complete: false };
    perf.stages += 1;
    var boxes = await detectBoxes(image);
    var base = await readBoxes(image, false, boxes, false);
    var baseLines = base.lines || [];
    if (!base.complete || !labelLikeLines(baseLines)) {
      return { lines: baseLines, passes: base.complete ? [baseLines] : [], seen: base.codes || [], complete: !!base.complete };
    }
    await yieldUi();
    var grayLines = [];
    var grayCodes = [];
    var complete = true;
    if (job === jobSeq && !pastDeadline() && !callWouldOverrun(lastCallMs)) {
      var grayBoxes = labelLineBoxes(base.reads || []);
      var gray = await readBoxes(toGray(image), false, grayBoxes, false);
      grayLines = gray.lines || [];
      grayCodes = gray.codes || [];
      complete = !!gray.complete;
    } else complete = false;
    return {
      lines: baseLines.concat(grayLines),
      passes: complete ? [baseLines, grayLines] : [baseLines],
      seen: seenCodes([base.codes || [], grayCodes]),
      complete: complete
    };
  }

  async function readStable(image, job) {
    return confirmRegion(image, job);
  }

  async function readTiles(image, job) {
    var lines = [];
    var passes = [];
    var votes = [];
    var seen = [];
    var boxes = tileBoxes(image);
    for (var i = 2; i < boxes.length; i++) {
      if (job !== jobSeq || pastDeadline()) break;
      var tile = fitCrop(image, boxes[i], 960);
      if (Math.max(tile.width, tile.height) < 800) tile = scaleImage(tile, 960);
      var views = [tile, rotateImage(tile, 1)];
      for (var v = 0; v < views.length; v++) {
        if (job !== jobSeq || pastDeadline()) break;
        var got = await confirmRegion(views[v], job);
        lines = lines.concat(got.lines || []);
        passes = passes.concat(got.passes || []);
        seen = seen.concat(got.seen || []);
        if (got.codes && got.codes.length === 1 && got.groups && got.groups.length === 3) {
          votes.push({ code: got.codes[0], groups: got.groups });
          var decided = decideVotes(votes, lines, seen);
          if (decided.length) return { codes: decided, lines: lines, passes: passes, votes: votes, seen: seen };
        }
      }
    }
    return { codes: [], lines: lines, passes: passes, votes: votes, seen: seen };
  }

  function normLabel(s) {
    return labelCompact(s).toLowerCase();
  }

  function digitFixLabel(s) {
    return String(s || "").toUpperCase().replace(/[A-Z0-9]+/g, function (tok) {
      if (/[0-9]/.test(tok) && /^[0-9O]+$/.test(tok)) return tok.replace(/O/g, "0");
      return tok;
    });
  }

  function labelCompact(s) {
    return digitFixLabel(s).replace(/[^A-Z0-9]+/g, "");
  }

  function labelTokens(s) {
    var t = digitFixLabel(s).replace(/[^A-Z0-9]+/g, " ").replace(/^\s+|\s+$/g, "");
    return t ? t.split(/\s+/) : [];
  }

  function tokensContain(hay, needle) {
    if (!needle.length || needle.length > hay.length) return false;
    for (var i = 0; i + needle.length <= hay.length; i++) {
      var ok = true;
      for (var j = 0; j < needle.length; j++) {
        if (hay[i + j] !== needle[j]) { ok = false; break; }
      }
      if (ok) return true;
    }
    return false;
  }

  function splitPsaLabel(label) {
    var parts = String(label || "").split("·");
    return { head: parts[0] || "", suffix: parts.length > 1 ? parts.slice(1).join(" ") : "" };
  }

  function suffixTokensOf(suffix) {
    var tok = labelTokens(suffix);
    if (tok.length === 1 && tok[0] === "BASE") return [];
    return tok;
  }

  function eventTokensOf(head) {
    var tok = labelTokens(head);
    var out = [];
    for (var i = 0; i < tok.length; i++) {
      var w = tok[i];
      if (w === "ONE" || w === "PIECE" || w === "EN" || w === "JP" || w === "ENGLISH" || w === "JAPANESE" || w === "VERSION" || w === "THE" || w === "OF" || w === "PROMOS") continue;
      if (/^(OP|ST|EB|PRB)\d{2}$/.test(w)) continue;
      if (/^\d{3}$/.test(w)) continue;
      out.push(w);
    }
    return out;
  }

  function yearsOf(tokens) {
    var years = [];
    for (var i = 0; i < tokens.length; i++) {
      var found = String(tokens[i] || "").match(/20\d{2}/g) || [];
      for (var j = 0; j < found.length; j++) if (years.indexOf(found[j]) < 0) years.push(found[j]);
    }
    return years;
  }

  function yearFits(rowYear, ocrYears, eventTok) {
    if (!rowYear) return true;
    if (ocrYears.indexOf(rowYear) >= 0) return true;
    for (var i = 0; i < eventTok.length; i++) {
      if (/^20\d{2}$/.test(eventTok[i]) && ocrYears.indexOf(eventTok[i]) >= 0) return true;
    }
    return false;
  }

  function suffixMatchesLabel(ocrTok, suffixTok, siblingSuffixes) {
    if (!suffixTok.length) return true;
    if (tokensContain(ocrTok, suffixTok)) {
      for (var i = 0; i < siblingSuffixes.length; i++) {
        var sib = siblingSuffixes[i];
        if (sib.length > suffixTok.length && tokensContain(ocrTok, sib) && tokensContain(sib, suffixTok)) return false;
      }
      return true;
    }
    for (var n = suffixTok.length - 1; n >= 2; n--) {
      if (tokensContain(ocrTok, suffixTok.slice(0, n))) return true;
    }
    return false;
  }

  function textHasToken(text, tok) {
    if (!tok) return false;
    var up = digitFixLabel(text);
    var re = new RegExp("(^|[^A-Z0-9])" + tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^A-Z0-9]|$)");
    return re.test(up);
  }

  function eventSideFits(ocrCompact, eventTok) {
    var needOnline = eventTok.indexOf("ONLINE") >= 0;
    var needOffline = eventTok.indexOf("OFFLINE") >= 0;
    if (!needOnline && !needOffline) return true;
    var ocrOnline = ocrCompact.indexOf("ONLINE") >= 0;
    var ocrOffline = ocrCompact.indexOf("OFFLINE") >= 0;
    if (needOnline && ocrOffline && !ocrOnline) return false;
    if (needOffline && ocrOnline && !ocrOffline) return false;
    if ((needOnline || needOffline) && !ocrOnline && !ocrOffline) return true;
    if (needOnline && !ocrOnline) return false;
    if (needOffline && !ocrOffline) return false;
    return true;
  }

  function eventMatchesLabel(ocrText, eventTok) {
    eventTok = uniqueTokens(eventTok || []);
    if (!eventTok.length) return false;
    if (!eventSideFits(labelCompact(ocrText), eventTok)) return false;
    var hit = 0;
    for (var i = 0; i < eventTok.length; i++) if (textHasToken(ocrText, eventTok[i]) || (eventTok[i].length >= 4 && labelCompact(ocrText).indexOf(eventTok[i]) >= 0)) hit++;
    if (eventTok.length === 1) return hit === 1;
    return hit >= 2 && hit * 2 >= eventTok.length;
  }

  function buildLabelIndex() {
    if (labelIndex) return labelIndex;
    labelIndex = [];
    var codes = indexData.codes;
    for (var code in codes) {
      if (!Object.prototype.hasOwnProperty.call(codes, code)) continue;
      var rows = codes[code][1];
      for (var i = 0; i < rows.length; i++) {
        var label = rows[i][3] || "";
        var fixed = digitFixLabel(label || ((rows[i][1] || "") + " " + (rows[i][2] || "")));
        var year = (fixed.match(/\b(20\d{2})\b/) || [])[1] || "";
        var num = (fixed.match(/#\s*(\d{3})\b/) || [])[1] || "";
        var series = (fixed.match(/\b(OP|ST|EB|PRB)\s*-?\s*(\d{2})\b/) || []);
        var seriesKey = series.length ? (series[1] + series[2]) : "";
        var parts = splitPsaLabel(label);
        labelIndex.push({
          code: code,
          vid: rows[i][0],
          name: codes[code][0],
          year: year,
          num: num,
          series: seriesKey,
          version: normLabel(parts.suffix),
          suffixTok: suffixTokensOf(parts.suffix),
          eventTok: eventTokensOf(label ? parts.head : ((rows[i][1] || "") + " " + (rows[i][2] || ""))),
          label: label,
          blank: !label,
          display: rows[i][1] || "",
          sub: rows[i][2] || "",
          lang: versionLang(rows[i])
        });
      }
    }
    return labelIndex;
  }

  function siblingSuffixes(code) {
    var rows = buildLabelIndex();
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].code === code && rows[i].suffixTok.length) out.push(rows[i].suffixTok);
    }
    return out;
  }

  function codeHasBlankLabel(code) {
    var entry = indexData.codes[code];
    if (!entry) return true;
    var rows = entry[1];
    for (var i = 0; i < rows.length; i++) if (!rows[i][3]) return true;
    return false;
  }

  function parseLabel(lines) {
    var blob = lines.join(" ");
    var up = digitFixLabel(blob);
    var compact = up.replace(/[^A-Z0-9#]+/g, "");
    if (compact.indexOf("ONEPIECE") < 0) return null;
    var year = (compact.match(/(20\d{2})/) || [])[1] || "";
    var num = (up.match(/#\s*(\d{3})\b/) || compact.match(/#(\d{3})/) || [])[1] || "";
    var lang = "";
    if (/\bJAPANESE\b/.test(up) || /\bJPN\b/.test(up) || compact.indexOf("JAPANESE") >= 0 || compact.indexOf("JPN") >= 0) lang = "JP";
    else if (/\bENGLISH\b/.test(up) || compact.indexOf("ENGLISH") >= 0) lang = "EN";
    else if (/\bFRENCH\b/.test(up) || compact.indexOf("FRENCH") >= 0) lang = "FR";
    else if (/\bCHINESE\b/.test(up) || compact.indexOf("CHINESE") >= 0) lang = "CN";
    else if (/\bKOREAN\b/.test(up) || compact.indexOf("KOREAN") >= 0) lang = "KR";
    else {
      var langM = compact.match(/(?:ONEPIECE(?:OP|ST|EB|PRB)?\d{0,2})(EN|JP|FR|DE|IT|ES|PT|KR|CN)/) || up.match(/\b(EN|JP|FR|DE|IT|ES|PT|KR|CN)\b/);
      lang = langM ? langM[1] : "";
    }
    var seriesM = compact.match(/(OP|ST|EB|PRB)(\d{2})/);
    var series = seriesM ? (seriesM[1] + seriesM[2]) : "";
    if (!year || !num) return null;
    return { year: year, num: num, lang: lang, series: series, blob: normLabel(blob), tokens: labelTokens(blob), years: yearsOf(labelTokens(blob)), text: blob };
  }

  function compactDistance(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    var prev = [];
    var i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      var cur = [i];
      for (j = 1; j <= b.length; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      prev = cur;
    }
    return prev[b.length];
  }

  function compactNear(hay, needle, maxDist) {
    if (!needle) return false;
    if (hay.indexOf(needle) >= 0) return true;
    if (needle.length < 10 || hay.length < needle.length - maxDist) return false;
    var minLen = Math.max(8, needle.length - maxDist);
    var maxLen = needle.length + maxDist;
    for (var len = minLen; len <= maxLen; len++) {
      if (len > hay.length) break;
      for (var i = 0; i + len <= hay.length; i++) {
        if (compactDistance(hay.substr(i, len), needle) <= maxDist) return true;
      }
    }
    return false;
  }

  function suffixCompactHit(ocrCompact, suffixTok, siblingSuffixes) {
    if (!suffixTok.length) return true;
    var suffix = suffixTok.join("");
    var hit = ocrCompact.indexOf(suffix) >= 0 || compactNear(ocrCompact, suffix, 1);
    if (!hit) {
      for (var drop = 1; drop <= 5; drop++) {
        var pref = suffix.slice(0, suffix.length - drop);
        if (pref.length >= 12 && ocrCompact.indexOf(pref) >= 0) { hit = true; break; }
      }
    }
    if (!hit) return false;
    for (var i = 0; i < siblingSuffixes.length; i++) {
      var sib = siblingSuffixes[i].join("");
      if (sib.length > suffix.length && sib.indexOf(suffix) >= 0 && (ocrCompact.indexOf(sib) >= 0 || compactNear(ocrCompact, sib, 1))) return false;
    }
    return true;
  }

  function eventTokensWithoutName(eventTok, code) {
    var entry = indexData.codes[code];
    var nameTok = entry ? labelTokens(entry[0]) : [];
    var out = [];
    for (var i = 0; i < (eventTok || []).length; i++) {
      if (nameTok.indexOf(eventTok[i]) >= 0) continue;
      out.push(eventTok[i]);
    }
    return out;
  }

  function uniqueTokens(tokens) {
    var out = [];
    for (var i = 0; i < tokens.length; i++) if (out.indexOf(tokens[i]) < 0) out.push(tokens[i]);
    return out;
  }

  function eventCompactHit(ocrCompact, eventTok) {
    eventTok = uniqueTokens(eventTok || []);
    if (!eventTok.length) return false;
    if (!eventSideFits(ocrCompact, eventTok)) return false;
    var joined = eventTok.join("");
    if (joined.length >= 8 && (ocrCompact.indexOf(joined) >= 0 || compactNear(ocrCompact, joined, 2))) return true;
    var hit = 0;
    for (var i = 0; i < eventTok.length; i++) {
      var tok = eventTok[i];
      if (tok.length >= 4 && (ocrCompact.indexOf(tok) >= 0 || (tok.length >= 8 && compactNear(ocrCompact, tok, 1)))) hit++;
    }
    if (eventTok.length === 1) return hit === 1;
    return hit >= 2 && hit * 2 >= eventTok.length;
  }

  function rankWord(suffixTok) {
    for (var i = 0; i < (suffixTok || []).length; i++) {
      if (suffixTok[i] === "FINALIST" || suffixTok[i] === "WINNER" || suffixTok[i] === "PARTICIPANT") return suffixTok[i];
    }
    return "";
  }

  function codeNumber(code) {
    var m = String(code || "").match(/-(\d{3})$/);
    return m ? m[1] : "";
  }

  function versionLang(row) {
    var blob = String(row[1] || "") + " " + String(row[2] || "") + " " + String(row[3] || "");
    return /JAPANESE/i.test(blob) ? "JP" : "EN";
  }

  function genericEventToken(tok) {
    if (!tok || /^20\d{2}$/.test(tok) || tok.length < 3) return true;
    return tok === "STARTER" || tok === "DECK" || tok === "CARD" || tok === "CARDS" || tok === "PROMO" || tok === "PROMOS" || tok === "PACK" || tok === "SET" || tok === "THE" || tok === "AND" || tok === "VOL" || tok === "ONE" || tok === "PIECE" || tok === "BEST" || tok === "ENGLISH" || tok === "JAPANESE" || tok === "VERSION";
  }

  function distinctiveHitCount(ocrCompact, tokens) {
    var hit = 0;
    for (var i = 0; i < (tokens || []).length; i++) {
      var tok = tokens[i];
      if (genericEventToken(tok)) continue;
      if (ocrCompact.indexOf(tok) >= 0 || (tok.length >= 8 && compactNear(ocrCompact, tok, 1))) hit++;
    }
    return hit;
  }

  function rankWordsIn(text) {
    var compact = labelCompact(text || "");
    var words = ["WINNER", "FINALIST", "PARTICIPANT", "CHAMPION"];
    var out = [];
    for (var i = 0; i < words.length; i++) if (compact.indexOf(words[i]) >= 0) out.push(words[i]);
    return out;
  }

  function rowSearchText(row) {
    return String(row.label || "") + " " + String(row.display || "") + " " + String(row.sub || "");
  }

  function rankFitsRow(row, parsed) {
    var need = rankWordsIn(parsed.text || "");
    if (!need.length) return true;
    var have = labelCompact(rowSearchText(row));
    for (var i = 0; i < need.length; i++) if (have.indexOf(need[i]) < 0) return false;
    return true;
  }

  function versionFitsLabel(row, parsed) {
    var ocrYears = parsed.years || [];
    var ocrCompact = labelCompact(parsed.text || "");
    if (!rankFitsRow(row, parsed)) return false;
    if (row.blank) {
      var nameTok = eventTokensWithoutName(labelTokens(rowSearchText(row)), row.code);
      var nameHits = distinctiveHitCount(ocrCompact, nameTok);
      if (rankWordsIn(parsed.text || "").length && nameHits >= 1) return true;
      return nameHits >= 2;
    }
    if (!yearFits(row.year, ocrYears, row.eventTok)) return false;
    if (row.num && row.num !== parsed.num) return false;
    if (parsed.series && row.series && row.series !== parsed.series) return false;
    var rank = rankWord(row.suffixTok);
    var ocrHasRank = rankWordsIn(parsed.text || "").length > 0;
    var sufOk = suffixCompactHit(ocrCompact, row.suffixTok, siblingSuffixes(row.code));
    if (rank && !ocrHasRank) sufOk = true;
    if (row.suffixTok.length && !sufOk) return false;
    var evTok = eventTokensWithoutName(row.eventTok, row.code);
    var evOk = eventCompactHit(ocrCompact, evTok) || eventMatchesLabel(parsed.text || "", evTok);
    var distinctive = distinctiveHitCount(ocrCompact, evTok);
    if (evTok.length && !evOk) {
      if (!(row.suffixTok.length && sufOk && parsed.series && row.series && row.series === parsed.series)) return false;
    }
    if (!row.suffixTok.length && evTok.length && !evOk) return false;
    if (!row.suffixTok.length && !evTok.length) return false;
    if (!(row.suffixTok.length && sufOk) && distinctive < 1) return false;
    return true;
  }

  function packLabelHit(code, vids, lang) {
    var uniq = [];
    for (var i = 0; i < vids.length; i++) if (uniq.indexOf(vids[i]) < 0) uniq.push(vids[i]);
    return { code: code, vid: uniq.length === 1 ? uniq[0] : "", vids: uniq, lang: lang || "" };
  }

  function matchLabel(parsed, lines) {
    if (!parsed) return null;
    if (parsed.lang && parsed.lang !== "EN" && parsed.lang !== "JP") return null;
    var rows = buildLabelIndex();
    var hits = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.num && row.num !== parsed.num) continue;
      if (row.blank && parsed.num && codeNumber(row.code) && codeNumber(row.code) !== parsed.num) continue;
      if (parsed.series && row.series && row.series !== parsed.series) continue;
      if (!nameMatchesLines(row.code, lines)) continue;
      if (!versionFitsLabel(row, parsed)) continue;
      hits.push(row);
    }
    var jpCode = "";
    if (parsed.lang === "JP" && hits.length) {
      var jpCodes = [];
      for (var jc = 0; jc < hits.length; jc++) if (jpCodes.indexOf(hits[jc].code) < 0) jpCodes.push(hits[jc].code);
      if (jpCodes.length === 1) jpCode = jpCodes[0];
      var jpHits = [];
      for (var jh = 0; jh < hits.length; jh++) if (hits[jh].lang === "JP") jpHits.push(hits[jh]);
      hits = jpHits;
    }
    if (hits.length) {
      var codes = [];
      for (var h = 0; h < hits.length; h++) if (codes.indexOf(hits[h].code) < 0) codes.push(hits[h].code);
      if (codes.length !== 1) return null;
      var vids = [];
      for (var v = 0; v < hits.length; v++) vids.push(hits[v].vid);
      return packLabelHit(codes[0], vids, parsed.lang || "");
    }
    if (jpCode) return { code: jpCode, vid: "", vids: [], lang: "JP" };
    if (!parsed.series || !parsed.year || !parsed.num) return japaneseCardOnly(parsed, lines);
    var loose = [];
    for (var n = 0; n < rows.length; n++) {
      var item = rows[n];
      if (item.blank) continue;
      if (item.year && item.year !== parsed.year) continue;
      if (item.num && item.num !== parsed.num) continue;
      if (!item.series || item.series !== parsed.series) continue;
      if (!nameMatchesLines(item.code, lines)) continue;
      if (parsed.lang === "JP" && item.lang !== "JP") continue;
      loose.push(item);
    }
    if (!loose.length) return japaneseCardOnly(parsed, lines);
    var looseCodes = [];
    for (var q = 0; q < loose.length; q++) if (looseCodes.indexOf(loose[q].code) < 0) looseCodes.push(loose[q].code);
    if (looseCodes.length !== 1) return japaneseCardOnly(parsed, lines);
    var looseVids = [];
    if (!codeHasBlankLabel(looseCodes[0])) {
      for (var lv = 0; lv < loose.length; lv++) looseVids.push(loose[lv].vid);
    }
    var looseHit = packLabelHit(looseCodes[0], looseVids, parsed.lang || "");
    looseHit.vid = "";
    if (looseHit.vids.length < 2) looseHit.vids = [];
    return looseHit;
  }

  function japaneseCardOnly(parsed, lines) {
    if (!parsed || parsed.lang !== "JP") return null;
    var rows = buildLabelIndex();
    var codes = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.num && row.num !== parsed.num) continue;
      if (row.blank && parsed.num && codeNumber(row.code) && codeNumber(row.code) !== parsed.num) continue;
      if (parsed.series && row.series !== parsed.series) continue;
      if (!nameMatchesLines(row.code, lines)) continue;
      if (codes.indexOf(row.code) < 0) codes.push(row.code);
    }
    if (codes.length !== 1) return null;
    return { code: codes[0], vid: "", vids: [], lang: "JP" };
  }

  function seenConflictsLabel(seen, labelCode) {
    if (!labelCode) return false;
    for (var i = 0; i < seen.length; i++) {
      if (seen[i] && seen[i] !== labelCode) return true;
    }
    return false;
  }

  function unsupportedLabelLang(lineGroups) {
    var langs = [];
    for (var i = 0; i < lineGroups.length; i++) {
      var parsed = parseLabel(lineGroups[i] || []);
      if (parsed && parsed.lang) langs.push(parsed.lang);
    }
    if (langs.length < 2) return "";
    for (var j = 1; j < langs.length; j++) if (langs[j] !== langs[0]) return "";
    if (langs[0] === "EN" || langs[0] === "JP") return "";
    return langs[0];
  }

  function linesHintJapanese(lineGroups) {
    var blob = "";
    for (var i = 0; i < (lineGroups || []).length; i++) blob += " " + (lineGroups[i] || []).join(" ");
    var compact = digitFixLabel(blob).replace(/[^A-Z0-9]+/g, "");
    return compact.indexOf("JAPANESE") >= 0 || /ONEPIECE(?:OP|ST|EB|PRB)?\d{0,2}JP/.test(compact);
  }

  function langsFromReads(lineGroups) {
    var langs = [];
    for (var i = 0; i < lineGroups.length; i++) {
      var parsed = parseLabel(lineGroups[i] || []);
      if (parsed && parsed.lang) langs.push(parsed.lang);
    }
    return langs;
  }

  function resolveLabelLang(langs, fallback) {
    var sawJP = false, sawEN = false;
    for (var i = 0; i < langs.length; i++) {
      if (langs[i] === "JP") sawJP = true;
      else if (langs[i] === "EN") sawEN = true;
    }
    if (sawJP) return { lang: "JP", conflict: sawEN };
    if (sawEN) return { lang: "EN", conflict: false };
    return { lang: fallback || "", conflict: false };
  }

  function labelFromReads(lineGroups) {
    var found = [];
    for (var i = 0; i < lineGroups.length; i++) {
      var parsed = parseLabel(lineGroups[i] || []);
      var hit = matchLabel(parsed, lineGroups[i] || []);
      if (hit) found.push(hit);
    }
    if (found.length < 2) return null;
    for (var j = 1; j < found.length; j++) {
      if (found[j].code !== found[0].code) return null;
    }
    var langInfo = resolveLabelLang(langsFromReads(lineGroups), found[0].lang || "");
    var agreed = found[0].vid || "";
    var vids = (found[0].vids || []).slice();
    for (var k = 1; k < found.length; k++) {
      if (!found[k].vid || found[k].vid !== agreed) agreed = "";
      var next = [];
      var other = found[k].vids || [];
      for (var v = 0; v < vids.length; v++) if (other.indexOf(vids[v]) >= 0) next.push(vids[v]);
      vids = next;
    }
    var vid = "";
    if (agreed && vids.length === 1 && vids[0] === agreed) vid = agreed;
    else if (vids.length === 1) vids = [];
    if (langInfo.conflict || langInfo.lang === "JP") {
      vid = "";
      vids = [];
    }
    return { code: found[0].code, vid: vid, vids: vids, lang: langInfo.lang || "" };
  }

  async function onFile(file) {
    if (!file) return;
    var job = ++jobSeq;
    jobStarted = 0;
    activeDeadline = 0;
    resetPerf();
    clearResult();
    hideManual();
    revokeUrls();
    showPreview(file);
    setPageState("reading");
    if (els.readingTitle) els.readingTitle.textContent = CARD_MODE === "psa" ? "Reading the PSA label…" : "Reading the card number…";
    try {
      await loadReader();
    } catch (err) {
      if (job !== jobSeq) return;
      track("scan_fail");
      renderMiss("load");
      setStatus("");
      return;
    }
    if (job !== jobSeq) return;
    if (els.phaseReady) els.phaseReady.className = "is-done";
    if (els.phaseRead) els.phaseRead.className = "is-current";
    setStatus(CARD_MODE === "psa" ? "Reading the PSA label…" : "Reading the card number…");
    try {
      var decodeT0 = Date.now();
      jobStarted = decodeT0;
      lastCallMs = slowDevice ? 180 : 80;
      var hardDeadline = jobStarted + budgetMs();
      activeDeadline = hardDeadline - labelReserveMs();
      var decoded = await decodeFile(file);
      perf.decodeMs = Date.now() - decodeT0;
      var image = drawScaled(decoded, 2800);
      var bounds = locateBounds(image);
      var lines = [];
      var passLines = [];
      var votes = [];
      var seen = [];
      var conflict = false;

      function takeStage(stage) {
        lines = lines.concat(stage.lines || []);
        if (stage.passes && stage.passes.length) passLines = passLines.concat(stage.passes);
        seen = seen.concat(stage.seen || []);
        if (stage.codes && stage.codes.length === 1 && stage.groups && stage.groups.length === 3) {
          votes.push({ code: stage.codes[0], groups: stage.groups });
        }
      }

      var labelHit = null;
      var labelRead = false;
      LAST_OCR_LINES = [];
      LAST_VOTES = votes;
      if (SHOT_KIND === "closeup" && !pastDeadline() && !callWouldOverrun(lastCallMs)) {
        takeStage(await confirmRegion(image, job));
        if (job !== jobSeq) return;
      }
      function noteLabelConflict(labelHit) {
        if (!labelHit || !labelHit.code) return;
        for (var i = 0; i < seen.length; i++) {
          if (seen[i] && seen[i] !== labelHit.code) conflict = true;
        }
        for (var v = 0; v < votes.length; v++) {
          if (votes[v].code && votes[v].code !== labelHit.code) conflict = true;
        }
      }

      var numberImg = fitCrop(image, cornerBandBox(bounds), 1100);
      if (Math.max(numberImg.width, numberImg.height) < 900) numberImg = scaleImage(numberImg, 1100);
      takeStage(await confirmRegion(numberImg, job));
      if (job !== jobSeq) return;

      if (!votes.length && !pastDeadline() && !callWouldOverrun(lastCallMs)) {
        var lower = fitCrop(image, lowerBandBox(bounds), 1100);
        if (Math.max(lower.width, lower.height) < 900) lower = scaleImage(lower, 1100);
        takeStage(await confirmRegion(lower, job));
        if (job !== jobSeq) return;
      }

      activeDeadline = hardDeadline;
      if (!pastDeadline() && !callWouldOverrun(lastCallMs)) {
        var labelImg = fitCrop(image, labelBandBox(image, bounds), 1280);
        var labelStage = await readLabelBand(labelImg, job);
        if (job !== jobSeq) return;
        labelRead = labelRead || !!(labelStage.complete && labelStage.passes && labelStage.passes.length >= 2);
        lines = lines.concat(labelStage.lines || []);
        passLines = passLines.concat(labelStage.passes || []);
        var bandHit = labelFromReads(labelStage.passes || []);
        if (!labelHit) labelHit = bandHit;
        else if (bandHit && bandHit.code === labelHit.code && (bandHit.vid || (bandHit.vids && bandHit.vids.length)) && !(labelHit.vid || (labelHit.vids && labelHit.vids.length))) labelHit = bandHit;
        noteLabelConflict(labelHit);
      }

      var codes = conflict ? [] : decideVotes(votes, lines, seen);
      if (!conflict && labelHit && codes.length === 1 && codes[0] !== labelHit.code) conflict = true;
      if (conflict) codes = [];
      else if (!codes.length && labelHit && !seenConflictsLabel(seen, labelHit.code)) codes = [labelHit.code];

      if (!conflict && !codes.length && !pastDeadline() && !callWouldOverrun(lastCallMs)) {
        activeDeadline = hardDeadline - stopMarginMs();
        var full = await confirmRegion(image, job);
        if (job !== jobSeq) return;
        takeStage(full);
        if (!labelHit) labelHit = labelFromReads(passLines);
        noteLabelConflict(labelHit);
        codes = conflict ? [] : decideVotes(votes, lines, seen);
        if (!conflict && labelHit && codes.length === 1 && codes[0] !== labelHit.code) conflict = true;
        if (conflict) codes = [];
        else if (!codes.length && labelHit && !seenConflictsLabel(seen, labelHit.code)) codes = [labelHit.code];
      }

      if (!conflict && !codes.length && !pastDeadline() && !callWouldOverrun(lastCallMs)) {
        var tiles = await readTiles(image, job);
        if (job !== jobSeq) return;
        lines = lines.concat(tiles.lines || []);
        if (tiles.passes && tiles.passes.length) passLines = passLines.concat(tiles.passes);
        seen = seen.concat(tiles.seen || []);
        if (tiles.votes && tiles.votes.length) votes = votes.concat(tiles.votes);
        if (!labelHit) labelHit = labelFromReads(passLines);
        noteLabelConflict(labelHit);
        codes = conflict ? [] : decideVotes(votes, lines, seen);
        if (conflict) codes = [];
        else if (!codes.length && labelHit && !seenConflictsLabel(seen, labelHit.code)) codes = [labelHit.code];
      }

      if (!labelHit) labelHit = labelFromReads(passLines);
      noteLabelConflict(labelHit);
      if (conflict) codes = [];
      else if (labelHit && codes.length === 1 && codes[0] !== labelHit.code) {
        conflict = true;
        codes = [];
      } else if (!codes.length && labelHit && !seenConflictsLabel(seen, labelHit.code)) codes = [labelHit.code];
      if (CARD_MODE === "psa" && !conflict && !codes.length && !pastDeadline() && !callWouldOverrun(lastCallMs)) {
        var psaFull = await readLabelBand(image, job);
        if (job !== jobSeq) return;
        lines = lines.concat(psaFull.lines || []);
        if (psaFull.passes && psaFull.passes.length) passLines = passLines.concat(psaFull.passes);
        var psaHit = labelFromReads(psaFull.passes || []);
        if (psaFull.complete && psaFull.passes && psaFull.passes.length >= 2) labelRead = true;
        if (!labelHit) labelHit = psaHit;
        else if (psaHit && psaHit.code === labelHit.code && (psaHit.vid || (psaHit.vids && psaHit.vids.length)) && !(labelHit.vid || (labelHit.vids && labelHit.vids.length))) labelHit = psaHit;
        noteLabelConflict(labelHit);
        if (conflict) codes = [];
        else if (!codes.length && labelHit && !seenConflictsLabel(seen, labelHit.code)) codes = [labelHit.code];
      }
      if (unsupportedLabelLang(passLines)) codes = [];
      LAST_OCR_LINES = lines.slice();
      LAST_VOTES = votes.slice();
      LAST_SEEN = seen.slice();
      var pickCode = "";
      if (!codes.length && !conflict && SHOT_KIND === "closeup") {
        var voteCode = agreedVoteCode(votes);
        if (voteCode && seen.indexOf(voteCode) >= 0) {
          if (nameWasRead(lines)) {
            codes = [];
          } else if (FIRST_CARD_NAME && nameMatchesLines(voteCode, FIRST_CARD_LINES)) {
            codes = [voteCode];
          } else if (!FIRST_CARD_NAME) {
            pickCode = voteCode;
          }
        }
      }
      if (!conflict && codes.length === 1 && linesHintJapanese(passLines)) {
        if (!labelHit) labelHit = { code: codes[0], vid: "", vids: [], lang: "JP" };
        else if (labelHit.code === codes[0]) {
          labelHit.lang = "JP";
          labelHit.vid = "";
          labelHit.vids = [];
        }
      }
      if (!labelRead || !labelHit) {
        if (labelHit) {
          labelHit.vid = "";
          labelHit.vids = [];
        }
      }
      if (pastDeadline() && !codes.length) codes = [];
      perf.totalMs = jobStarted ? Date.now() - jobStarted : 0;
      revokeUrls();
      setStatus("");
      if (job !== jobSeq) return;
      if (codes.length) {
        track("scan_ok");
        var match = {};
        if (labelHit && (labelHit.lang === "EN" || labelHit.lang === "JP") && labelHit.code === codes[0]) {
          match = { vid: labelHit.lang === "JP" ? "" : (labelHit.vid || ""), vids: labelHit.lang === "JP" ? [] : (labelHit.vids || []), lang: labelHit.lang || "" };
        }
        renderCodes(codes, "ocr", match);
      } else if (pickCode) {
        track("scan_ok");
        renderVersions(pickCode, "ocr", { pickOnly: true });
      } else {
        if (SHOT_KIND !== "closeup") {
          FIRST_CARD_LINES = lines.slice();
          FIRST_CARD_NAME = nameWasRead(FIRST_CARD_LINES);
        }
        track("scan_fail");
        renderMiss("miss");
      }
    } catch (err) {
      if (job !== jobSeq) return;
      revokeUrls();
      setStatus("");
      track("scan_fail");
      renderMiss("miss");
    }
  }

  function onManual(ev) {
    if (ev) ev.preventDefault();
    var code = normalizeManual(els.manualInput.value);
    if (code && indexData.codes[code]) {
      track("scan_manual");
      renderVersions(code, "manual", "");
    } else {
      renderMiss("unknown");
    }
  }

  function showCode(code) {
    if (!indexData || !indexData.codes[code]) return false;
    renderVersions(code, "manual", "");
    return true;
  }

  async function boot() {
    els.status = $("scan-status");
    els.result = $("scan-result");
    els.manual = $("scan-manual");
    els.manualInput = $("scan-code");
    els.manualError = $("scan-manual-error");
    els.file = $("scan-file");
    els.camera = $("scan-camera");
    els.form = $("scan-manual");
    els.initial = $("scan-initial");
    els.reading = $("scan-reading");
    els.readingTitle = $("scan-reading-title");
    els.preview = $("scan-preview");
    els.retry = $("scan-retry");
    els.sub = $("scan-sub");
    els.phaseReady = $("scan-phase-ready");
    els.phaseRead = $("scan-phase-read");
    var cancel = $("scan-cancel");
    if (cancel) cancel.addEventListener("click", function () { resetScan(); });
    var retryCam = $("scan-retry-camera");
    var retryFile = $("scan-retry-file");
    if (retryCam) retryCam.addEventListener("click", function () { requestShot("whole", retryCam); });
    if (retryFile) retryFile.addEventListener("click", function () { openAlbum("whole"); });
    bindPicker(els.file, "whole");
    bindPicker(els.camera, "whole");
    bindPicker($("scan-close-file"), "closeup");
    bindPicker($("scan-close-camera"), "closeup");
    bindScanUi();
    els.form.addEventListener("submit", onManual);
    track("scan_open");
    var res = await fetch("../assets/scan-index.json");
    indexData = await res.json();
    window.OPChaseScan = {
      showCode: showCode,
      normalizeManual: normalizeManual,
      extractCodes: extractCodes,
      readerReady: function () { return readerReady; },
      slowDevice: function () { return slowDevice; },
      lastStats: function () { return perf; }
    };
    loadReader().then(function () {
      if (!jobSeq && els.status && String(els.status.textContent || "").indexOf("Loading the reader") === 0) setStatus("");
    }).catch(function () {});
  }


  var CARD_MODE = "raw";
  var SHOT_KIND = "whole";
  var CLOSEUP_USED = false;
  var FIRST_CARD_LINES = [];
  var FIRST_CARD_NAME = false;
  var LAST_OCR_LINES = [];
  var LAST_VOTES = [];
  var LAST_SEEN = [];
  var MISS_KIND = "";
  var IMAGE_JOB = 0;
  var MAP_CACHE = {};
  var SWITCH_CACHE = null;
  var PAIRS_CACHE = null;
  var CAM_STREAM = null;
  var CAM_KIND = "whole";
  var CAM_OPENER = null;
  var CAM_PENDING = 0;
  var PREFER_SYSTEM_CAMERA = false;
  var ENTRY_RE = /^((?:OP|EB|ST|PRB)[0-9]{2}|P)-([0-9]{3})(?:_p([0-9]{1,2})|_r([1-9]))?$/;
  var ALT_RE = /^(\S(?:.*\S)?) ((?:OP|EB|ST|PRB)[0-9]{2}-[0-9]{3}|P-[0-9]{3}) (Version|Reprint) ([0-9]{1,2}) \(([A-Z]{1,4}(?: CARD)?)\) official card image$/;
  var BD_RE = /^https:\/\/en\.onepiece-cardgame\.com\/cardlist\/\?(?:series=[0-9]{6}&)?freewords=((?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3})$/;
  var SHA_RE = /^[0-9a-f]{64}$/;
  var TCGP_RE = /^p-(?:(?:OP|EB|ST|PRB)[0-9]{2}|P)-[0-9]{3}_tcgp[0-9]+$/;
  var HINT_BOTTOM = "Photograph the bottom strip of the card. Include the card name and the card number.";

  function webCameraSupported() {
    return !PREFER_SYSTEM_CAMERA && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  function setCardMode(mode) {
    CARD_MODE = mode === "psa" ? "psa" : "raw";
    var rawBtn = $("scan-mode-raw");
    var psaBtn = $("scan-mode-psa");
    if (rawBtn) rawBtn.setAttribute("aria-pressed", CARD_MODE === "raw" ? "true" : "false");
    if (psaBtn) psaBtn.setAttribute("aria-pressed", CARD_MODE === "psa" ? "true" : "false");
    var camRaw = $("scan-cam-raw");
    var camPsa = $("scan-cam-psa");
    if (camRaw) camRaw.setAttribute("aria-pressed", CARD_MODE === "raw" ? "true" : "false");
    if (camPsa) camPsa.setAttribute("aria-pressed", CARD_MODE === "psa" ? "true" : "false");
    var lead = $("scan-hint-lead");
    var body = $("scan-hint-body");
    var extra = $("scan-hint-extra");
    var rawFig = $("scan-diagram-raw");
    var psaFig = $("scan-diagram-psa");
    if (CARD_MODE === "psa") {
      if (lead) lead.textContent = "Photograph the PSA label.";
      if (body) body.textContent = "The label at the top of the slab shows the card number and version name. Fit the whole label inside the frame and avoid glare.";
      if (extra) extra.hidden = true;
      if (rawFig) rawFig.hidden = true;
      if (psaFig) psaFig.hidden = false;
    } else {
      if (lead) lead.textContent = "Photograph the whole card.";
      if (body) body.textContent = "Hold the phone straight above the card. Fit the entire card inside the frame.";
      if (extra) {
        extra.hidden = false;
        extra.textContent = "PSA slab? Choose PSA slab and photograph the PSA label.";
      }
      if (rawFig) rawFig.hidden = false;
      if (psaFig) psaFig.hidden = true;
    }
    if (camIsOpen() && CAM_KIND !== "closeup") updateCameraChrome();
  }

  function camIsOpen() {
    var layer = $("scan-cam");
    return !!(layer && !layer.hidden);
  }

  function stopCamera() {
    CAM_PENDING++;
    if (CAM_STREAM) {
      var tracks = CAM_STREAM.getTracks();
      for (var i = 0; i < tracks.length; i++) {
        try { tracks[i].stop(); } catch (e) {}
      }
      CAM_STREAM = null;
    }
    var video = $("scan-cam-video");
    if (video) {
      try { video.pause(); } catch (e) {}
      video.srcObject = null;
    }
    var cap = $("scan-cam-capture");
    if (cap) cap.disabled = true;
  }

  function closeCamera(restoreFocus) {
    stopCamera();
    var layer = $("scan-cam");
    if (layer) layer.hidden = true;
    document.body.classList.remove("scan-cam-lock");
    if (restoreFocus && CAM_OPENER && CAM_OPENER.focus) {
      try { CAM_OPENER.focus(); } catch (e) {}
    }
  }

  function cameraHintText() {
    if (CAM_KIND === "closeup") return HINT_BOTTOM;
    if (CARD_MODE === "psa") return "Fit the whole PSA label in the frame, including the card number and version name.";
    return "Fit the whole card in the frame. Keep it straight and include all four corners.";
  }

  function updateCameraChrome() {
    var hint = $("scan-cam-hint");
    if (hint) hint.textContent = cameraHintText();
    var modes = $("scan-cam-modes");
    if (modes) modes.hidden = CAM_KIND === "closeup";
    var frame = $("scan-cam-frame");
    if (frame) {
      frame.className = "scan-cam-frame" + (CAM_KIND === "closeup" ? " is-close" : (CARD_MODE === "psa" ? " is-psa" : " is-raw"));
    }
    var left = $("scan-cam-mark-left");
    var right = $("scan-cam-mark-right");
    if (CAM_KIND === "closeup") {
      if (left) { left.hidden = false; left.textContent = "Card name"; }
      if (right) { right.hidden = false; right.textContent = "Card number"; }
    } else if (CARD_MODE === "raw") {
      if (left) left.hidden = true;
      if (right) { right.hidden = false; right.textContent = "Card number"; }
    } else {
      if (left) left.hidden = true;
      if (right) right.hidden = true;
    }
    layoutViewfinder();
  }

  function layoutViewfinder() {
    var video = $("scan-cam-video");
    var stage = $("scan-cam-stage");
    var frame = $("scan-cam-frame");
    var shade = $("scan-cam-shade");
    if (!video || !stage || !frame) return;
    var sw = stage.clientWidth;
    var sh = stage.clientHeight;
    var vw = video.videoWidth || 0;
    var vh = video.videoHeight || 0;
    var dw = sw;
    var dh = sh;
    var dx = 0;
    var dy = 0;
    if (vw && vh && sw && sh) {
      var scale = Math.min(sw / vw, sh / vh);
      dw = vw * scale;
      dh = vh * scale;
      dx = (sw - dw) / 2;
      dy = (sh - dh) / 2;
    }
    var fw;
    var fh;
    if (CAM_KIND === "closeup" || CARD_MODE === "psa") {
      fw = dw * 0.92;
      fh = fw * 2 / 5;
      if (fh > dh * 0.92) {
        fh = dh * 0.92;
        fw = fh * 5 / 2;
      }
    } else {
      fh = dh * 0.90;
      fw = fh * 63 / 88;
      if (fw > dw * 0.92) {
        fw = dw * 0.92;
        fh = fw * 88 / 63;
      }
    }
    var fx = dx + (dw - fw) / 2;
    var fy = dy + (dh - fh) / 2;
    frame.style.left = fx + "px";
    frame.style.top = fy + "px";
    frame.style.width = fw + "px";
    frame.style.height = fh + "px";
    if (shade) {
      shade.style.left = dx + "px";
      shade.style.top = dy + "px";
      shade.style.width = dw + "px";
      shade.style.height = dh + "px";
    }
  }

  function showCameraFallback() {
    closeCamera(false);
    var note = $("scan-cam-fallback");
    if (note) {
      note.hidden = false;
      note.textContent = "Camera preview is not available. Use your phone camera or choose a photo.";
    }
    var phone = $("scan-use-phone");
    var choose = $("scan-fallback-choose");
    if (phone) phone.hidden = false;
    if (choose) choose.hidden = false;
  }

  function openCamera(kind, opener) {
    CAM_KIND = kind || "whole";
    CAM_OPENER = opener || null;
    var note = $("scan-cam-fallback");
    if (note) note.hidden = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showCameraFallback();
      return;
    }
    var layer = $("scan-cam");
    var video = $("scan-cam-video");
    if (!layer || !video) return;
    layer.hidden = false;
    document.body.classList.add("scan-cam-lock");
    updateCameraChrome();
    var cap = $("scan-cam-capture");
    if (cap) cap.disabled = true;
    var token = ++CAM_PENDING;
    navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } }
    }).then(function (stream) {
      if (token !== CAM_PENDING || !camIsOpen()) {
        var tracks = stream.getTracks();
        for (var i = 0; i < tracks.length; i++) tracks[i].stop();
        return;
      }
      CAM_STREAM = stream;
      video.srcObject = stream;
      video.setAttribute("playsinline", "");
      video.muted = true;
      var play = video.play();
      if (play && play.catch) play.catch(function () {});
      video.onloadedmetadata = function () {
        layoutViewfinder();
        if (cap && video.videoWidth) cap.disabled = false;
      };
      if (video.videoWidth && cap) cap.disabled = false;
      layoutViewfinder();
      var closeBtn = $("scan-cam-close");
      if (closeBtn) closeBtn.focus();
    }).catch(function () {
      if (token !== CAM_PENDING) return;
      showCameraFallback();
    });
  }

  function captureCamera() {
    var video = $("scan-cam-video");
    if (!video || !video.videoWidth || !video.videoHeight) return;
    var canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    var ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    var kind = CAM_KIND;
    canvas.toBlob(function (blob) {
      closeCamera(false);
      if (!blob) return;
      var file = new File([blob], "scan-frame.jpg", { type: "image/jpeg" });
      beginShot(file, kind);
    }, "image/jpeg", 0.92);
  }

  function beginShot(file, kind) {
    if (!file) return;
    SHOT_KIND = kind || "whole";
    if (SHOT_KIND === "closeup") CLOSEUP_USED = true;
    onFile(file);
  }

  function openSystemCamera(kind) {
    var input = kind === "closeup" ? $("scan-close-camera") : $("scan-camera");
    if (input) input.click();
  }

  function openAlbum(kind) {
    var input = kind === "closeup" ? $("scan-close-file") : $("scan-file");
    if (input) input.click();
  }

  function requestShot(kind, opener) {
    if (webCameraSupported()) openCamera(kind, opener);
    else showCameraFallback();
  }

  function nameWasRead(lines) {
    if (!indexData || !indexData.codes) return false;
    var code;
    for (code in indexData.codes) {
      if (Object.prototype.hasOwnProperty.call(indexData.codes, code) && nameMatchesLines(code, lines || [])) return true;
    }
    return false;
  }

  function agreedVoteCode(votes) {
    if (!votes || !votes.length) return "";
    var code = votes[0].code;
    for (var i = 1; i < votes.length; i++) if (votes[i].code !== code) return "";
    if (!code || !indexData.codes[code]) return "";
    return code;
  }

  function verOfEntry(eid) {
    var m = ENTRY_RE.exec(eid);
    if (!m) return 0;
    if (m[4] !== undefined) return parseInt(m[4], 10);
    return m[3] === undefined ? 1 : (parseInt(m[3], 10) + 1);
  }

  function baseRec(e, code) {
    if (!e || typeof e !== "object") return null;
    if (typeof e.entry_id !== "string") return null;
    var em = ENTRY_RE.exec(e.entry_id);
    if (!em) return null;
    var want = "assets/cardimg/" + em[1].toLowerCase() + "/" + e.entry_id + ".webp";
    if (typeof e.src !== "string" || e.src !== want) return null;
    if (typeof e.alt !== "string") return null;
    if (typeof window.OPC_AOK !== "function") return null;
    var ok = false;
    try { ok = !!window.OPC_AOK(e.alt); } catch (err) { ok = false; }
    if (!ok) return null;
    var am = ALT_RE.exec(e.alt);
    if (!am || am[2] !== em[1] + "-" + em[2] || am[2] !== code) return null;
    var n = verOfEntry(e.entry_id);
    if (!n) return null;
    if (em[4] !== undefined) {
      if (am[3] !== "Reprint" || parseInt(am[4], 10) !== n) return null;
    } else if (am[3] !== "Version" || parseInt(am[4], 10) !== n) return null;
    if (typeof e.sha256 !== "string" || !SHA_RE.test(e.sha256)) return null;
    if (typeof e.w !== "number" || typeof e.h !== "number" || !isFinite(e.w) || !isFinite(e.h)) return null;
    if (Math.floor(e.w) !== e.w || Math.floor(e.h) !== e.h) return null;
    if (!(e.w > 0 && e.w <= 1200 && e.h > 0 && e.h <= 1700)) return null;
    return e;
  }

  function countEntries(map) {
    var counts = {};
    var k;
    if (!map) return counts;
    for (k in map) {
      if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
      var e = map[k];
      if (e && typeof e === "object" && typeof e.entry_id === "string") counts[e.entry_id] = (counts[e.entry_id] || 0) + 1;
    }
    return counts;
  }

  function ownAid(aid, code) {
    return aid === "p-" + code || aid.indexOf("p-" + code + "_") === 0;
  }

  function fetchJson(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("bad");
      return r.json();
    });
  }

  function loadSwitch() {
    if (SWITCH_CACHE) return Promise.resolve(SWITCH_CACHE);
    return fetchJson("../assets/opchase-cardimg.json").then(function (sw) {
      SWITCH_CACHE = sw;
      return sw;
    }).catch(function () { return null; });
  }

  function loadPairs() {
    if (PAIRS_CACHE) return Promise.resolve(PAIRS_CACHE);
    return fetchJson("../assets/cardimg/tcgp_match.json").then(function (pairs) {
      PAIRS_CACHE = pairs;
      return pairs;
    }).catch(function () { return null; });
  }

  function loadMap(key) {
    if (MAP_CACHE[key]) return Promise.resolve(MAP_CACHE[key]);
    return fetchJson("../assets/cardimg/map/" + key + ".json").then(function (d) {
      MAP_CACHE[key] = d;
      return d;
    }).catch(function () { return null; });
  }

  function loadCardPage(code) {
    return fetch("../card/" + code.toLowerCase() + "/", { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("bad");
      return r.text();
    }).catch(function () { return ""; });
  }

  function articleOk(html, aid, code) {
    if (!html) return false;
    var doc = new DOMParser().parseFromString(html, "text/html");
    var arts = doc.querySelectorAll("article.pcard");
    var found = [];
    for (var i = 0; i < arts.length; i++) {
      if (arts[i].id === aid) found.push(arts[i]);
    }
    if (found.length !== 1) return false;
    var links = found[0].querySelectorAll("a.bd-btn");
    if (links.length !== 1) return false;
    var href = links[0].getAttribute("href") || "";
    var m = BD_RE.exec(href);
    return !!(m && m[1] === code);
  }

  function resolveVersion(code, vid, sw, map, pairs, pageHtml) {
    var key = code.indexOf("P-") === 0 ? "p" : code.split("-")[0].toLowerCase();
    var on = sw && sw.on === true && sw.v === 3 && Array.isArray(sw.sets) && sw.ph && typeof sw.ph === "object" && sw.sets.indexOf(key) >= 0;
    var ok = on && map && map.v === 3 && map.key === key && map.card && typeof map.card === "object" && map.chase && typeof map.chase === "object";
    if (!ok) return null;
    var page = "card/" + code.toLowerCase() + "/";
    var P = map.card[page] && typeof map.card[page] === "object" ? map.card[page] : {};
    var aliases = map.card_alias && typeof map.card_alias === "object" ? map.card_alias : {};
    var A = aliases[page] && typeof aliases[page] === "object" ? aliases[page] : {};
    var pc = countEntries(P);
    var ac = countEntries(A);
    var aid = "p-" + vid;
    var rec = null;
    if (Object.prototype.hasOwnProperty.call(P, aid)) {
      rec = baseRec(P[aid], code);
      if (!(rec && pc[rec.entry_id] === 1 && ownAid(aid, code))) rec = null;
    } else if (TCGP_RE.test(aid) && aid.indexOf("p-" + code + "_tcgp") === 0 && pairs && pairs.v === 1 && pairs.pairs && typeof pairs.pairs[aid] === "string" && Object.prototype.hasOwnProperty.call(P, pairs.pairs[aid])) {
      rec = baseRec(P[pairs.pairs[aid]], code);
      if (!(rec && pc[rec.entry_id] === 1)) rec = null;
    } else if (Object.prototype.hasOwnProperty.call(A, aid)) {
      rec = baseRec(A[aid], code);
      if (!(rec && ac[rec.entry_id] === 1 && ownAid(aid, code))) rec = null;
    }
    if (!rec) return null;
    if (!articleOk(pageHtml, aid, code)) return null;
    return rec;
  }

  function paintImages(code, job) {
    var key = code.indexOf("P-") === 0 ? "p" : code.split("-")[0].toLowerCase();
    Promise.all([loadSwitch(), loadMap(key), loadPairs(), loadCardPage(code)]).then(function (got) {
      if (job !== IMAGE_JOB) return;
      var sw = got[0];
      var map = got[1];
      var pairs = got[2];
      var pageHtml = got[3];
      var links = els.result.querySelectorAll("a.scan-ver[data-version-id]");
      var pending = 0;
      var any = false;
      function finishOne() {
        pending--;
        if (pending <= 0 && job === IMAGE_JOB) {
          els.result.setAttribute("data-scan-images", "done");
          var credit = $("scan-credit");
          if (credit) credit.hidden = !els.result.querySelector("a.scan-ver img");
        }
      }
      for (var i = 0; i < links.length; i++) {
        (function (link) {
          var vid = link.getAttribute("data-version-id");
          var rec = resolveVersion(code, vid, sw, map, pairs, pageHtml);
          var art = link.querySelector("[data-scan-art]");
          if (!rec || !art) return;
          any = true;
          pending++;
          var img = document.createElement("img");
          img.alt = "";
          img.setAttribute("data-scan-entry", rec.entry_id);
          var settled = false;
          function settle(ok) {
            if (settled) return;
            settled = true;
            if (!ok && img.parentNode) img.parentNode.removeChild(img);
            finishOne();
          }
          img.onload = function () { settle(img.naturalWidth > 0); };
          img.onerror = function () { settle(false); };
          img.src = "../" + rec.src;
          art.appendChild(img);
          if (img.complete) settle(img.naturalWidth > 0);
        })(links[i]);
      }
      if (!any) {
        els.result.setAttribute("data-scan-images", "done");
        var credit0 = $("scan-credit");
        if (credit0) credit0.hidden = true;
      } else if (pending <= 0) {
        els.result.setAttribute("data-scan-images", "done");
      }
    }).catch(function () {
      if (job !== IMAGE_JOB) return;
      els.result.setAttribute("data-scan-images", "done");
    });
  }

  function versionItemHtml(code, entry, row, matchNote, unique) {
    var vid = row[0];
    var href = "../card/" + code.toLowerCase() + "/#p-" + vid;
    var name = row[1] || code;
    var html = "<li><a class=\"scan-ver" + (unique ? " is-match" : "") + "\" href=\"" + escapeHtml(href) + "\" data-version-id=\"" + escapeHtml(vid) + "\" data-scan-code=\"" + escapeHtml(code) + "\">";
    html += "<span class=\"scan-ver-art\" data-scan-art=\"" + escapeHtml(vid) + "\"></span>";
    html += "<span class=\"scan-ver-text\"><span class=\"scan-ver-name\">" + escapeHtml(name) + "</span>";
    if (row[2]) html += "<span class=\"scan-ver-sub\">" + escapeHtml(row[2]) + "</span>";
    if (row[3]) html += "<span class=\"scan-ver-sub\">PSA label: " + escapeHtml(row[3]) + "</span>";
    if (versionNeedsEntry(entry[1], row) && row[4]) html += "<span class=\"scan-ver-sub\">Card page entry " + escapeHtml(row[4]) + "</span>";
    if (unique) {
      html += "<span class=\"scan-ver-match\">Your version</span>";
      html += "<span class=\"scan-ver-match\">Matches the PSA label</span>";
    } else if (matchNote) {
      html += "<span class=\"scan-ver-match\">" + escapeHtml(matchNote) + "</span>";
    }
    html += "<span class=\"scan-ver-open\">Open card page and listings</span></span></a></li>";
    return html;
  }

  function orderedRows(rows, matchVid, matchVids) {
    var front = [];
    var rest = [];
    var i;
    if (matchVid) {
      for (i = 0; i < rows.length; i++) {
        if (rows[i][0] === matchVid) front.push(rows[i]);
        else rest.push(rows[i]);
      }
      return front.concat(rest);
    }
    if (matchVids && matchVids.length > 1) {
      for (i = 0; i < rows.length; i++) {
        if (matchVids.indexOf(rows[i][0]) >= 0) front.push(rows[i]);
        else rest.push(rows[i]);
      }
      return { group: front, other: rest };
    }
    return rows.slice();
  }

  function renderVersions(code, source, match) {
    var entry = indexData.codes[code];
    if (!entry) return;
    match = match || {};
    var matchVid = match.vid || "";
    var matchVids = match.vids || [];
    var name = entry[0];
    var rows = entry[1].slice();
    var pickOnly = !!match.pickOnly;
    if (pickOnly) {
      matchVid = "";
      matchVids = [];
    }
    var html = "<div class=\"scan-summary" + (previewUrl ? "" : " is-text") + "\">";
    if (previewUrl) html += "<img src=\"" + escapeHtml(previewUrl) + "\" alt=\"\">";
    html += "<div><p class=\"scan-kicker\">" + (source === "manual" ? "Card number" : "Card number read") + "</p>";
    html += "<h2 class=\"scan-card-name\" tabindex=\"-1\">" + escapeHtml(name) + "</h2>";
    html += "<p class=\"scan-card-code\">" + escapeHtml(code) + "</p></div></div>";
    if (pickOnly) html += "<p class=\"scan-pick-note\">Card number read: " + escapeHtml(code) + " — pick your card</p>";
    hideManual();
    if (els.retry) els.retry.hidden = true;
    var i;
    if (match.lang === "JP") {
      matchVid = "";
      matchVids = [];
      html += "<div class=\"scan-jp\"><p class=\"scan-kicker\">Japanese card</p>";
      html += "<p>This PSA label is Japanese. The versions listed here are the English catalog entries, so no English version is selected.</p>";
      html += "<a class=\"scan-btn scan-primary\" href=\"../japanese/\">See Japanese PSA 10 listings</a></div>";
    }
    var grouped = !matchVid && matchVids.length > 1;
    if (grouped) {
      var split = orderedRows(rows, "", matchVids);
      html += "<div class=\"scan-choose-head\"><h2>The PSA label points to these versions</h2><span class=\"scan-count\">" + split.group.length + " versions</span></div>";
      html += "<p class=\"scan-check\">" + CHECK_NOTE + "</p>";
      html += "<ul class=\"scan-vers\">";
      for (i = 0; i < split.group.length; i++) html += versionItemHtml(code, entry, split.group[i], "", false);
      html += "</ul>";
      if (split.other.length) {
        html += "<div class=\"scan-choose-head\"><h2>Other versions</h2><span class=\"scan-count\">" + split.other.length + " versions</span></div>";
        html += "<ul class=\"scan-vers\">";
        for (i = 0; i < split.other.length; i++) html += versionItemHtml(code, entry, split.other[i], "", false);
        html += "</ul>";
      }
    } else {
      var shown = orderedRows(rows, matchVid, []);
      var count = shown.length;
      if (count === 1) html += "<div class=\"scan-choose-head\"><h2>Your card</h2><span class=\"scan-count\">1 version</span></div>";
      else html += "<div class=\"scan-choose-head\"><h2>Choose your version</h2><span class=\"scan-count\">" + count + " versions</span></div>";
      html += "<p class=\"scan-check\">" + CHECK_NOTE + "</p>";
      html += "<ul class=\"scan-vers\">";
      for (i = 0; i < shown.length; i++) html += versionItemHtml(code, entry, shown[i], "", !!(matchVid && shown[i][0] === matchVid));
      html += "</ul>";
    }
    html += "<p class=\"scan-credit\" id=\"scan-credit\" hidden>Card images © Bandai Namco / One Piece Card Game</p>";
    html += afterHtml();
    els.result.innerHTML = html;
    els.result.hidden = false;
    els.result.setAttribute("data-codes", code);
    els.result.setAttribute("data-scan-images", "loading");
    if (matchVid) els.result.setAttribute("data-matched-vid", matchVid);
    else els.result.removeAttribute("data-matched-vid");
    if (matchVids.length) els.result.setAttribute("data-label-vids", matchVids.join(","));
    else els.result.removeAttribute("data-label-vids");
    if (match.lang) els.result.setAttribute("data-label-lang", match.lang);
    else els.result.removeAttribute("data-label-lang");
    setPageState("result");
    var title = els.result.querySelector(".scan-card-name");
    if (title) title.focus();
    bindResult();
    IMAGE_JOB++;
    paintImages(code, IMAGE_JOB);
  }

  function missButton(id, label, cls) {
    return "<button type=\"button\" class=\"" + cls + "\" id=\"" + id + "\">" + label + "</button>";
  }

  function renderMiss(kind) {
    MISS_KIND = kind || "miss";
    var html = "";
    if (kind === "load") {
      html += "<h2 tabindex=\"-1\">The reader could not load.</h2><p>Check your connection and try again, or type the card number.</p>";
    } else if (kind === "unknown") {
      html += "<h2 tabindex=\"-1\">No card with that number was found. Check the number and try again.</h2>";
    } else {
      html += "<div class=\"scan-summary" + (previewUrl ? "" : " is-text") + "\">";
      if (previewUrl) html += "<img src=\"" + escapeHtml(previewUrl) + "\" alt=\"\">";
      html += "<h2 tabindex=\"-1\">No card number was read.</h2></div>";
      if (CARD_MODE === "psa") {
        html += "<p>Photograph the PSA label again. Include the card number and version name, and tilt the slab to reduce glare.</p>";
        html += "<div class=\"scan-miss-actions\">";
        html += missButton("scan-psa-again", "Photograph PSA label", "scan-btn scan-primary");
        html += missButton("scan-psa-choose", "Choose a photo", "scan-btn");
        html += "</div>";
      } else if (CLOSEUP_USED) {
        html += "<p>The close-up could not be read. Try again with more light, or type the card number.</p>";
        html += "<p class=\"scan-zoom-line\"><strong>Zoom in on the card number (bottom right)</strong></p>";
        html += "<p>" + HINT_BOTTOM + "</p>";
        html += "<div class=\"scan-miss-actions\">";
        html += missButton("scan-close-take", "Take a close-up photo", "scan-btn scan-primary");
        html += missButton("scan-close-choose", "Choose a close-up photo", "scan-btn");
        html += "</div>";
      } else {
        html += "<p class=\"scan-zoom-line\"><strong>Zoom in on the card number (bottom right)</strong></p>";
        html += "<p>" + HINT_BOTTOM + "</p>";
        html += "<div class=\"scan-miss-actions\">";
        html += missButton("scan-close-take", "Take a close-up photo", "scan-btn scan-primary");
        html += missButton("scan-close-choose", "Choose a close-up photo", "scan-btn");
        html += "</div>";
      }
    }
    html += afterHtml();
    els.result.innerHTML = html;
    els.result.hidden = false;
    els.result.setAttribute("data-codes", "");
    els.result.removeAttribute("data-matched-vid");
    els.result.removeAttribute("data-label-vids");
    els.result.removeAttribute("data-label-lang");
    els.result.removeAttribute("data-scan-images");
    if (kind === "unknown") {
      if (els.manualError) {
        els.manualError.hidden = false;
        els.manualError.textContent = "No card with that number was found. Check the number and try again.";
      }
      if (els.manualInput) els.manualInput.setAttribute("aria-invalid", "true");
      els.manual.hidden = false;
      if (els.retry) els.retry.hidden = false;
    } else if (kind === "load") {
      showManual(false);
      if (els.retry) els.retry.hidden = true;
    } else {
      showManual(false);
      if (els.retry) els.retry.hidden = false;
      var retryTitle = els.retry ? els.retry.querySelector("h2") : null;
      if (retryTitle) retryTitle.textContent = CARD_MODE === "psa" ? "Photograph the PSA label" : "Try another photo";
      var retryCam = $("scan-retry-camera");
      if (retryCam) retryCam.textContent = CARD_MODE === "psa" ? "Photograph PSA label" : "Retake whole card";
    }
    setPageState("miss");
    bindMissActions();
    var title = els.result.querySelector("h2");
    if (title) title.focus();
    bindResult();
  }

  function bindMissActions() {
    var closeTake = $("scan-close-take");
    var closeChoose = $("scan-close-choose");
    var psaAgain = $("scan-psa-again");
    var psaChoose = $("scan-psa-choose");
    if (closeTake) closeTake.addEventListener("click", function () { requestShot("closeup", closeTake); });
    if (closeChoose) closeChoose.addEventListener("click", function () { openAlbum("closeup"); });
    if (psaAgain) psaAgain.addEventListener("click", function () { requestShot("whole", psaAgain); });
    if (psaChoose) psaChoose.addEventListener("click", function () { openAlbum("whole"); });
  }

  function bindScanUi() {
    var take = $("scan-take");
    var choose = $("scan-choose");
    var rawBtn = $("scan-mode-raw");
    var psaBtn = $("scan-mode-psa");
    if (take) take.addEventListener("click", function () { requestShot("whole", take); });
    if (choose) choose.addEventListener("click", function () { openAlbum("whole"); });
    if (rawBtn) rawBtn.addEventListener("click", function () { setCardMode("raw"); });
    if (psaBtn) psaBtn.addEventListener("click", function () { setCardMode("psa"); });
    var camRaw = $("scan-cam-raw");
    var camPsa = $("scan-cam-psa");
    if (camRaw) camRaw.addEventListener("click", function () { setCardMode("raw"); });
    if (camPsa) camPsa.addEventListener("click", function () { setCardMode("psa"); });
    var closeBtn = $("scan-cam-close");
    var cap = $("scan-cam-capture");
    var phone = $("scan-cam-phone");
    var camChoose = $("scan-cam-choose");
    if (closeBtn) closeBtn.addEventListener("click", function () { closeCamera(true); });
    if (cap) cap.addEventListener("click", captureCamera);
    if (phone) phone.addEventListener("click", function () {
      var kind = CAM_KIND;
      closeCamera(false);
      openSystemCamera(kind);
    });
    if (camChoose) camChoose.addEventListener("click", function () {
      var kind = CAM_KIND;
      closeCamera(false);
      openAlbum(kind);
    });
    var usePhone = $("scan-use-phone");
    var fallbackChoose = $("scan-fallback-choose");
    if (usePhone) usePhone.addEventListener("click", function () { openSystemCamera(CAM_KIND === "closeup" ? "closeup" : "whole"); });
    if (fallbackChoose) fallbackChoose.addEventListener("click", function () { openAlbum(CAM_KIND === "closeup" ? "closeup" : "whole"); });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && camIsOpen()) {
        ev.preventDefault();
        closeCamera(true);
      }
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden" && camIsOpen()) closeCamera(false);
    });
    window.addEventListener("pagehide", function () { if (camIsOpen()) closeCamera(false); });
    window.addEventListener("resize", function () { if (camIsOpen()) layoutViewfinder(); });
    setCardMode("raw");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
