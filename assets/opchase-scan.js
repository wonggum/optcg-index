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
  var CHECK_NOTE = "Check this matches the number printed on your card. Not right? Type it below.";

  var indexData = null;
  var reader = null;
  var readerPromise = null;
  var objectUrls = [];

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
    if (focus) els.manualInput.focus();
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

  function renderVersions(code, source) {
    var entry = indexData.codes[code];
    if (!entry) return;
    var name = entry[0];
    var rows = entry[1];
    var html = "";
    if (source === "ocr") html += "<h2>Card number read: " + escapeHtml(code) + "</h2>";
    else html += "<h2>Card number: " + escapeHtml(code) + "</h2>";
    html += "<p class=\"scan-check\">" + CHECK_NOTE + "</p>";
    html += "<p>Choose the version you have.</p>";
    showManual(false);
    html += "<p class=\"scan-ver-sub\">" + escapeHtml(name) + "</p>";
    html += "<ul class=\"scan-vers\">";
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var vid = row[0];
      var href = "../card/" + code.toLowerCase() + "/#p-" + vid;
      html += "<li><a class=\"scan-ver\" href=\"" + escapeHtml(href) + "\" data-version-id=\"" + escapeHtml(vid) + "\" data-scan-code=\"" + escapeHtml(code) + "\">";
      if (row[5]) {
        html += "<img src=\"../assets/cardimg/" + escapeHtml(row[5]) + "\" alt=\"\" width=\"72\">";
      }
      html += "<span class=\"scan-ver-text\"><span class=\"scan-ver-name\">" + escapeHtml(row[1]) + "</span>";
      if (row[2]) html += "<span class=\"scan-ver-sub\">" + escapeHtml(row[2]) + "</span>";
      if (row[3]) html += "<span class=\"scan-ver-sub\">PSA label: " + escapeHtml(row[3]) + "</span>";
      if (versionNeedsEntry(rows, row) && row[4]) html += "<span class=\"scan-ver-sub\">Card page entry " + escapeHtml(row[4]) + "</span>";
      html += "<span class=\"scan-ver-open\">Open card page</span></span></a></li>";
    }
    html += "</ul>";
    html += afterHtml();
    els.result.innerHTML = html;
    els.result.hidden = false;
    els.result.setAttribute("data-codes", code);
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

  function renderCodes(codes, source) {
    if (codes.length === 1) {
      renderVersions(codes[0], source);
      return;
    }
    var html = "<h2>More than one card number was read. Choose the one on your card.</h2>";
    html += "<p class=\"scan-check\">" + CHECK_NOTE + "</p><div class=\"scan-codes\">";
    showManual(false);
    for (var i = 0; i < codes.length; i++) {
      html += "<button type=\"button\" class=\"scan-btn\" data-pick-code=\"" + escapeHtml(codes[i]) + "\" data-scan-code=\"" + escapeHtml(codes[i]) + "\">" + escapeHtml(codes[i]) + "</button>";
    }
    html += "</div>" + afterHtml();
    els.result.innerHTML = html;
    els.result.hidden = false;
    els.result.setAttribute("data-codes", codes.join(","));
    bindResult();
  }

  function renderMiss(kind) {
    var html = "";
    if (kind === "load") {
      html += "<p>The reader could not load. Check your connection and try again, or type the card number.</p>";
    } else if (kind === "unknown") {
      html += "<p>No card with that number was found. Check the number and try again.</p>";
    } else {
      html += "<p>No card number was read.</p><p>Try again with more light, less glare and the corner in focus, or type the card number below.</p>";
    }
    html += afterHtml();
    els.result.innerHTML = html;
    els.result.hidden = false;
    els.result.setAttribute("data-codes", "");
    showManual(false);
    bindResult();
  }

  function resetScan() {
    revokeUrls();
    clearResult();
    setStatus("");
    if (els.file) els.file.value = "";
    if (els.camera) els.camera.value = "";
    els.manualInput.value = "";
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
    var src = document.createElement("canvas");
    src.width = w;
    src.height = h;
    src.getContext("2d").putImageData(image, 0, 0);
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
    var src = document.createElement("canvas");
    src.width = image.width;
    src.height = image.height;
    src.getContext("2d").putImageData(image, 0, 0);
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

  async function readImage(image, nearest) {
    var prep = detTensor(image);
    var input = new reader.ort.Tensor("float32", prep.data, [1, 3, prep.nh, prep.nw]);
    var detOut = await reader.det.run({ x: input });
    var detKey = Object.keys(detOut)[0];
    var map = detOut[detKey];
    var mh = map.dims[2], mw = map.dims[3];
    var boxes = findBoxes(map.data, mh, mw, prep.srcW, prep.srcH);
    var reads = [];
    var crops = [];
    for (var i = 0; i < boxes.length; i++) {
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

  async function readStable(image) {
    var base = await readImage(image, false);
    var gray = await readImage(toGray(image), false);
    var nearest = await readImage(image, true);
    var lines = base.lines.concat(gray.lines, nearest.lines);
    return confirmCodes([base.codes, gray.codes, nearest.codes], lines);
  }

  async function onFile(file) {
    if (!file) return;
    clearResult();
    revokeUrls();
    try {
      await loadReader();
    } catch (err) {
      track("scan_fail");
      renderMiss("load");
      setStatus("");
      return;
    }
    setStatus("Reading the card number…");
    try {
      var decoded = await decodeFile(file);
      var image = drawScaled(decoded);
      var codes = await readStable(image);
      revokeUrls();
      setStatus("");
      if (codes.length) {
        track("scan_ok");
        renderCodes(codes, "ocr");
      } else {
        track("scan_fail");
        renderMiss("miss");
      }
    } catch (err) {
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
      renderVersions(code, "manual");
    } else {
      renderMiss("unknown");
    }
  }

  function showCode(code) {
    if (!indexData || !indexData.codes[code]) return false;
    renderVersions(code, "manual");
    return true;
  }

  async function boot() {
    els.status = $("scan-status");
    els.result = $("scan-result");
    els.manual = $("scan-manual");
    els.manualInput = $("scan-code");
    els.file = $("scan-file");
    els.camera = $("scan-camera");
    els.form = $("scan-manual");
    $("scan-enter").addEventListener("click", function () { showManual(true); });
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
