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
  var READ_BUDGET_MS = 8000;
  var activeDeadline = 0;
  var jobStarted = 0;
  var slowDevice = false;
  var speedProbed = false;
  var canvasCache = new WeakMap();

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

  function renderVersions(code, source, matchVid) {
    var entry = indexData.codes[code];
    if (!entry) return;
    var name = entry[0];
    var rows = entry[1].slice();
    if (matchVid) {
      rows.sort(function (a, b) {
        if (a[0] === matchVid) return -1;
        if (b[0] === matchVid) return 1;
        return 0;
      });
    }
    var html = "<div class=\"scan-summary" + (previewUrl ? "" : " is-text") + "\">";
    if (previewUrl) html += "<img src=\"" + escapeHtml(previewUrl) + "\" alt=\"\">";
    html += "<div><p class=\"scan-kicker\">" + (source === "manual" ? "Card number" : "Card number read") + "</p>";
    html += "<h2 class=\"scan-card-name\" tabindex=\"-1\">" + escapeHtml(name) + "</h2>";
    html += "<p class=\"scan-card-code\">" + escapeHtml(code) + "</p></div></div>";
    hideManual();
    var count = rows.length;
    if (count === 1) html += "<div class=\"scan-choose-head\"><h2>Your card</h2><span class=\"scan-count\">1 version</span></div>";
    else html += "<div class=\"scan-choose-head\"><h2>Choose your version</h2><span class=\"scan-count\">" + count + " versions</span></div>";
    html += "<p class=\"scan-check\">" + CHECK_NOTE + "</p>";
    html += "<ul class=\"scan-vers\">";
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var vid = row[0];
      var href = "../card/" + code.toLowerCase() + "/#p-" + vid;
      html += "<li><a class=\"scan-ver\" href=\"" + escapeHtml(href) + "\" data-version-id=\"" + escapeHtml(vid) + "\" data-scan-code=\"" + escapeHtml(code) + "\">";
      if (row[5]) {
        html += "<img src=\"../assets/cardimg/" + escapeHtml(row[5]) + "\" alt=\"\" width=\"80\" height=\"112\">";
      }
      html += "<span class=\"scan-ver-text\"><span class=\"scan-ver-name\">" + escapeHtml(row[1]) + "</span>";
      if (row[2]) html += "<span class=\"scan-ver-sub\">" + escapeHtml(row[2]) + "</span>";
      if (row[3]) html += "<span class=\"scan-ver-sub\">PSA label: " + escapeHtml(row[3]) + "</span>";
      if (versionNeedsEntry(entry[1], row) && row[4]) html += "<span class=\"scan-ver-sub\">Card page entry " + escapeHtml(row[4]) + "</span>";
      if (matchVid && vid === matchVid) html += "<span class=\"scan-ver-match\">Matches the PSA label</span>";
      html += "<span class=\"scan-ver-open\">Open card page and listings</span></span></a></li>";
    }
    html += "</ul>";
    html += afterHtml();
    els.result.innerHTML = html;
    els.result.hidden = false;
    els.result.setAttribute("data-codes", code);
    if (matchVid) els.result.setAttribute("data-matched-vid", matchVid);
    else els.result.removeAttribute("data-matched-vid");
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
    var links = els.result.querySelectorAll("a.scan-ver");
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

  function renderCodes(codes, source, matchVid) {
    if (codes.length === 1) {
      renderVersions(codes[0], source, matchVid || "");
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
    revokeUrls();
    clearPreview();
    clearResult();
    setStatus("");
    if (els.file) els.file.value = "";
    if (els.camera) els.camera.value = "";
    if (els.manualInput) els.manualInput.value = "";
    hideManual();
    setPageState("initial");
  }

  function bindPicker(input) {
    if (!input) return;
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      input.value = "";
      onFile(file);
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

  function drawScaled(src) {
    var w = src.width || src.naturalWidth;
    var h = src.height || src.naturalHeight;
    var longEdge = Math.max(w, h);
    var scale = longEdge > 1800 ? 1800 / longEdge : 1;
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
    var out = await reader.rec.run({ x: tensor });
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
    var prep = detTensor(image);
    var input = new reader.ort.Tensor("float32", prep.data, [1, 3, prep.nh, prep.nw]);
    var detOut = await reader.det.run({ x: input });
    var detKey = Object.keys(detOut)[0];
    var map = detOut[detKey];
    var mh = map.dims[2], mw = map.dims[3];
    return findBoxes(map.data, mh, mw, prep.srcW, prep.srcH);
  }

  async function readImage(image, nearest, boxes) {
    if (!boxes) boxes = await detectBoxes(image);
    var reads = [];
    var crops = [];
    for (var i = 0; i < boxes.length; i++) {
      if (pastDeadline()) return { codes: [], lines: reads.map(function (r) { return r.text; }) };
      var rec = await recognizeCrop(image, boxes[i], nearest);
      if (rec.text) {
        reads.push(rec);
        crops.push({ box: boxes[i], text: rec.text, scores: rec.scores });
      }
    }
    var codes = reliableCodes(reads);
    if (!codes.length) {
      for (var j = 0; j < crops.length; j++) {
        var sample = crops[j].text.toUpperCase().replace(/\s/g, "");
        if (!/[0-9]/.test(sample)) continue;
        var b = crops[j].box;
        var width = b[2] - b[0];
        var fracs = [0.08, 0.14, 0.20, 0.28];
        for (var f = 0; f < fracs.length; f++) {
          var trimmed = [b[0], b[1], b[2] - Math.round(width * fracs[f]), b[3]];
          if (pastDeadline()) return { codes: [], lines: reads.map(function (r) { return r.text; }) };
          var again = await recognizeCrop(image, trimmed, nearest);
          var got = reliableCodes([again]);
          if (got.length) {
            for (var g = 0; g < got.length; g++) {
              if (codes.indexOf(got[g]) < 0) codes.push(got[g]);
            }
            break;
          }
        }
      }
    }
    return { codes: codes, lines: reads.map(function (r) { return r.text; }) };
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

  async function readStable(image, job, deadline, holdBudget) {
    if (job !== jobSeq || pastDeadline()) return { codes: [], lines: [], passes: [] };
    var t0 = Date.now();
    var boxes = await detectBoxes(image);
    var base = await readImage(image, false, boxes);
    var passMs = Date.now() - t0;
    if (!holdBudget && jobStarted) activeDeadline = Math.min(activeDeadline, jobStarted + (slowDevice ? 7600 : 3600));
    await yieldUi();
    if (job !== jobSeq || pastDeadline()) return { codes: [], lines: base.lines, passes: [base.lines] };
    var gray = await readImage(toGray(image), false, boxes);
    await yieldUi();
    if (job !== jobSeq || pastDeadline()) return { codes: [], lines: base.lines.concat(gray.lines), groups: [base.codes, gray.codes], passes: [base.lines, gray.lines] };
    var nearest = await readImage(image, true, boxes);
    var lines = base.lines.concat(gray.lines, nearest.lines);
    return {
      codes: confirmCodes([base.codes, gray.codes, nearest.codes], lines),
      lines: lines,
      groups: [base.codes, gray.codes, nearest.codes],
      passes: [base.lines, gray.lines, nearest.lines]
    };
  }

  async function readTiles(image, job, deadline) {
    var lines = [];
    var boxes = tileBoxes(image);
    for (var i = 0; i < boxes.length; i++) {
      if (job !== jobSeq || pastDeadline()) break;
      var tile = scaleImage(cropImage(image, boxes[i]), 960);
      var views = i === 2 ? [tile, rotateImage(tile, 1)] : [tile];
      for (var v = 0; v < views.length; v++) {
        if (job !== jobSeq || pastDeadline()) break;
        var base = await readImage(views[v], false);
        lines = lines.concat(base.lines || []);
        await yieldUi();
        if (!base.codes || !base.codes.length) continue;
        var got = await readStable(views[v], job, deadline, false);
        lines = lines.concat(got.lines || []);
        if (got.codes && got.codes.length) return { codes: got.codes, lines: lines, passes: got.passes };
      }
    }
    return { codes: [], lines: lines, passes: [] };
  }

  function normLabel(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  }

  function buildLabelIndex() {
    if (labelIndex) return labelIndex;
    labelIndex = [];
    var codes = indexData.codes;
    for (var code in codes) {
      if (!Object.prototype.hasOwnProperty.call(codes, code)) continue;
      var rows = codes[code][1];
      for (var i = 0; i < rows.length; i++) {
        var label = rows[i][3];
        if (!label) continue;
        var year = (label.match(/\b(20\d{2})\b/) || [])[1] || "";
        var num = (label.match(/#\s*(\d{3})\b/) || [])[1] || "";
        var series = (label.match(/\b(OP|ST|EB|PRB)\s*-?\s*(\d{2})\b/i) || []);
        var seriesKey = series.length ? (series[1].toUpperCase() + series[2]) : "";
        var version = label.split("·").pop() || "";
        labelIndex.push({
          code: code,
          vid: rows[i][0],
          name: codes[code][0],
          year: year,
          num: num,
          series: seriesKey,
          version: normLabel(version),
          label: label
        });
      }
    }
    return labelIndex;
  }

  function parseLabel(lines) {
    var blob = lines.join(" ");
    var up = blob.toUpperCase();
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
    return { year: year, num: num, lang: lang, series: series, blob: normLabel(blob), text: blob };
  }

  function matchLabel(parsed, lines) {
    if (!parsed) return null;
    if (parsed.lang && parsed.lang !== "EN" && parsed.lang !== "JP") return null;
    var rows = buildLabelIndex();
    var hits = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.year && row.year !== parsed.year) continue;
      if (row.num && row.num !== parsed.num) continue;
      if (parsed.series && row.series && row.series !== parsed.series) continue;
      if (!nameMatchesLines(row.code, lines)) continue;
      if (row.version && parsed.blob.indexOf(row.version) < 0) continue;
      hits.push(row);
    }
    if (!hits.length) return null;
    var codes = [];
    for (var h = 0; h < hits.length; h++) if (codes.indexOf(hits[h].code) < 0) codes.push(hits[h].code);
    if (codes.length !== 1) return null;
    var vids = [];
    for (var v = 0; v < hits.length; v++) if (vids.indexOf(hits[v].vid) < 0) vids.push(hits[v].vid);
    return { code: codes[0], vid: vids.length === 1 ? vids[0] : "", lang: parsed.lang || "" };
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
    return found[0];
  }

  async function onFile(file) {
    if (!file) return;
    var job = ++jobSeq;
    jobStarted = Date.now();
    activeDeadline = jobStarted + READ_BUDGET_MS;
    clearResult();
    hideManual();
    revokeUrls();
    showPreview(file);
    setPageState("reading");
    if (els.readingTitle) els.readingTitle.textContent = "Reading the card number…";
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
    setStatus("Reading the card number…");
    var deadline = activeDeadline;
    try {
      var decoded = await decodeFile(file);
      var image = drawScaled(decoded);
      var listing = listingCardBox(image);
      var first;
      if (listing) {
        if (!slowDevice && jobStarted) activeDeadline = Math.min(activeDeadline, jobStarted + 4000);
        var band = scaleImage(cropImage(image, nameBandBox(listing)), 960);
        first = await readStable(band, job, deadline, true);
      } else {
        first = await readStable(image, job, deadline, false);
      }
      if (job !== jobSeq) return;
      if (jobStarted) activeDeadline = Math.min(activeDeadline, jobStarted + (slowDevice ? 7600 : 3600));
      var codes = first.codes || [];
      var lines = first.lines || [];
      var labelHit = null;
      var second = null;
      if (!codes.length && Date.now() + 400 <= activeDeadline && !pastDeadline()) {
        second = await readTiles(image, job, deadline);
        if (job !== jobSeq) return;
        lines = lines.concat(second.lines || []);
        if (second.codes && second.codes.length) {
          if (first.groups) {
            var conflict = false;
            for (var g = 0; g < first.groups.length; g++) {
              for (var c = 0; c < first.groups[g].length; c++) {
                if (second.codes.indexOf(first.groups[g][c]) < 0 && first.groups[g][c]) conflict = true;
              }
            }
            codes = conflict ? [] : second.codes;
          } else codes = second.codes;
        }
      }
      var passLines = (first.passes || []).slice();
      if (second && second.passes && second.passes.length) passLines = passLines.concat(second.passes);
      labelHit = labelFromReads(passLines);
      if (labelHit && labelHit.lang !== "EN") labelHit.vid = "";
      if (labelHit && codes.length === 1 && codes[0] !== labelHit.code) codes = [];
      else if (!codes.length && labelHit) codes = [labelHit.code];
      if (pastDeadline() && !codes.length) codes = [];
      revokeUrls();
      setStatus("");
      if (job !== jobSeq) return;
      if (codes.length) {
        track("scan_ok");
        var matchVid = "";
        if (labelHit && labelHit.lang === "EN" && labelHit.code === codes[0] && labelHit.vid) matchVid = labelHit.vid;
        renderCodes(codes, "ocr", matchVid);
      } else {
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
    if (retryCam) retryCam.addEventListener("click", function () { if (els.camera) els.camera.click(); });
    if (retryFile) retryFile.addEventListener("click", function () { if (els.file) els.file.click(); });
    bindPicker(els.file);
    bindPicker(els.camera);
    els.form.addEventListener("submit", onManual);
    track("scan_open");
    var res = await fetch("../assets/scan-index.json");
    indexData = await res.json();
    window.OPChaseScan = {
      showCode: showCode,
      normalizeManual: normalizeManual,
      extractCodes: extractCodes
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
