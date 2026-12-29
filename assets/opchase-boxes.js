(function () {
  if (window.OPC_BOXES) return;
  window.OPC_BOXES = true;

  var DISCLOSURE = "Listings from eBay · we may earn a commission";
  var MIN_LEFT_MS = 20 * 60 * 1000;
  var EPN = "mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5339217952&toolid=10001&mkevt=1";

  function slugFromPath() {
    var m = location.pathname.match(/\/sets\/([^/]+)\/?$/);
    return m ? m[1] : "";
  }

  function money(n) {
    if (n === null || n === undefined || n === "") return "";
    var v = Number(n);
    if (!isFinite(v)) return "";
    return "$" + v.toFixed(2);
  }

  function shipText(ship) {
    if (ship === null || ship === undefined) return "Shipping unknown";
    var v = Number(ship);
    if (!isFinite(v)) return "Shipping unknown";
    if (v === 0) return "Free shipping";
    return "+$" + v.toFixed(2) + " shipping";
  }

  function itemUrl(itemId, customid) {
    return "https://www.ebay.com/itm/" + encodeURIComponent(String(itemId)) + "?" + EPN + "&customid=" + encodeURIComponent(customid);
  }

  function soldUrl(soldQ, customid) {
    return "https://www.ebay.com/sch/i.html?_nkw=" + encodeURIComponent(soldQ) +
      "&_sacat=261044&LH_PrefLoc=1&LH_Sold=1&LH_Complete=1&_sop=13&" + EPN +
      "&customid=" + encodeURIComponent(customid);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function link(href, cls, text) {
    var a = el("a", cls, text);
    a.href = httpsUrl(href) ? href : "#";
    a.target = "_blank";
    a.rel = "noopener noreferrer sponsored";
    return a;
  }

  function formatEnd(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("en-US", {
      month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
    }).format(d);
  }

  function httpsUrl(u) {
    return typeof u === "string" && u.indexOf("https://") === 0;
  }

  function validBin(row) {
    return row && row.itemId && httpsUrl(row.image) && (row.total !== null && row.total !== undefined || row.price !== null);
  }

  function auctionStillOpen(row, now) {
    if (!row || !row.endDate) return false;
    var t = Date.parse(row.endDate);
    return isFinite(t) && (t - now) > MIN_LEFT_MS;
  }

  function card(opts) {
    var wrap = el("article", "op-box-card");
    wrap.appendChild(el("p", "op-box-kicker", opts.kicker));
    var media = el("div", "op-box-media");
    var img = document.createElement("img");
    if (httpsUrl(opts.row.image)) {
      var originalImage = opts.row.image;
      var largeImage = originalImage;
      if (/^https:\/\/i\.ebayimg\.com\//.test(originalImage)) {
        largeImage = originalImage.replace(/\/s-l\d+\.(jpg|jpeg|png|webp)/, function (match, ext) {
          return "/s-l500." + ext;
        });
      }
      if (largeImage !== originalImage) {
        var fellBack = false;
        img.onerror = function () {
          if (fellBack) return;
          fellBack = true;
          img.onerror = null;
          img.src = originalImage;
        };
      }
      img.src = largeImage;
    }
    img.alt = opts.row.title || "Sealed booster box";
    img.loading = "lazy";
    media.appendChild(img);
    wrap.appendChild(media);
    var body = el("div", "op-box-body");
    var shown = opts.row.total !== null && opts.row.total !== undefined ? opts.row.total : opts.row.price;
    body.appendChild(el("p", "op-box-price", money(shown)));
    body.appendChild(el("p", "op-box-ship", shipText(opts.row.shipping)));
    if (opts.meta) body.appendChild(el("p", "op-box-meta", opts.meta));
    if (opts.row.variant === "blue_bottom") body.appendChild(el("span", "op-box-tag", "Blue Bottom"));
    if (opts.row.variant === "white_bottom") body.appendChild(el("span", "op-box-tag", "White Bottom"));
    wrap.appendChild(body);
    var actions = el("div", "op-box-actions");
    actions.appendChild(link(opts.soldHref, "op-box-sold", "Sold prices"));
    actions.appendChild(link(opts.buyHref, "op-box-buy", opts.buyLabel));
    wrap.appendChild(actions);
    return wrap;
  }

  function auctionMeta(row) {
    var bids = row.bidCount;
    var meta = (bids === 0 || bids ? String(bids) + (Number(bids) === 1 ? " bid" : " bids") : "");
    var end = formatEnd(row.endDate);
    if (end) meta = meta ? (meta + " · Ends " + end) : ("Ends " + end);
    return meta;
  }

  function render(root, payload) {
    var slug = slugFromPath();
    var soldQ = root.getAttribute("data-sold-q") || "";
    var slugU = slug.replace(/-/g, "_");
    var set = payload && payload.sets && payload.sets[slug];
    if (!set) {
      root.hidden = true;
      return;
    }
    var bins = (set.bin || []).filter(validBin);
    var now = Date.now();
    var auctions = (set.auction || []).filter(function (r) { return validBin(r) && auctionStillOpen(r, now); });
    if (!bins.length && !auctions.length) {
      root.hidden = true;
      return;
    }
    root.textContent = "";
    root.appendChild(el("p", "op-boxes-paid", DISCLOSURE));
    if (!bins.length) {
      var gridA = el("div", "op-boxes-grid" + (auctions.length >= 2 ? "" : " is-single"));
      gridA.appendChild(card({
        kicker: "Ending Soonest Auction",
        row: auctions[0],
        meta: auctionMeta(auctions[0]),
        soldHref: soldUrl(soldQ, "set_box_sold__" + slugU),
        buyHref: itemUrl(auctions[0].itemId, "set_box_auc__" + slugU),
        buyLabel: "Bid"
      }));
      if (auctions.length >= 2) {
        gridA.appendChild(card({
          kicker: "Next Ending Auction",
          row: auctions[1],
          meta: auctionMeta(auctions[1]),
          soldHref: soldUrl(soldQ, "set_box_sold__" + slugU),
          buyHref: itemUrl(auctions[1].itemId, "set_box_auc__" + slugU),
          buyLabel: "Bid"
        }));
      }
      root.appendChild(gridA);
      root.hidden = false;
      return;
    }
    var left = bins[0];
    var right = null;
    var rightKind = "";
    if (auctions.length) {
      right = auctions[0];
      rightKind = "auction";
    } else if (bins.length > 1) {
      right = bins[1];
      rightKind = "bin2";
    }
    var grid = el("div", "op-boxes-grid" + (right ? "" : " is-single"));
    grid.appendChild(card({
      kicker: "Lowest Buy Now",
      row: left,
      soldHref: soldUrl(soldQ, "set_box_sold__" + slugU),
      buyHref: itemUrl(left.itemId, "set_box_bin__" + slugU),
      buyLabel: "Buy now"
    }));
    if (right) {
      var meta = "";
      var buyLabel = "Buy now";
      var cid = "set_box_bin__" + slugU;
      var kicker = "Next Lowest Buy Now";
      if (rightKind === "auction") {
        meta = auctionMeta(right);
        buyLabel = "Bid";
        cid = "set_box_auc__" + slugU;
        kicker = "Ending Soonest Auction";
      }
      grid.appendChild(card({
        kicker: kicker,
        row: right,
        meta: meta,
        soldHref: soldUrl(soldQ, "set_box_sold__" + slugU),
        buyHref: itemUrl(right.itemId, cid),
        buyLabel: buyLabel
      }));
    }
    root.appendChild(grid);
    root.hidden = false;
  }

  function boot() {
    var root = document.getElementById("sealed-boxes");
    if (!root) return;
    fetch("../../data/listings/boxes.v4.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("missing"); return r.json(); })
      .then(function (data) { render(root, data); })
      .catch(function () { root.hidden = true; });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
