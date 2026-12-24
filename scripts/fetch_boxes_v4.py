#!/usr/bin/env python3
"""EPIC-SET-BOXES-R1: refresh data/listings/boxes.v4.json for 24 English sets.

Standard library only. Filter rules follow box_filter_calibrated_ref.py,
including the 5 probe rules from boxes-probe-ro run #51618409976:
  1. Reject titles containing a 3-digit card number (e.g. OP05-007).
  2. Reject pack-from-box phrasing (pack ... from box, fresh booster box, pack 1x).
  3. Reject torn/unsealed/damaged shrink (teared, torn, unsealed, no shrink).
  4. Reject multi-box/mixed lots (lot of, (2), 2x, x2, bundle, 2 cards).
  5. Allow real sealed boxes that include an acrylic case when booster box
     precedes with/w/ and FIXED_PRICE >= $90.
"""
from __future__ import annotations

import argparse
import base64
import datetime
import json
import os
import re
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
import zoneinfo

MAX_CALLS = 48
DAY_CAP = 3450
MIN_REMAINING = 150
KEEP_PER_SIDE = 3
CATEGORY_ID = "261044"
MARKETPLACE = "EBAY_US"
ENDUSERCTX = "contextualLocation=country=US,zip=94107"
TOKEN_URL = "https://api.ebay.com/identity/v1/oauth2/token"
SEARCH_URL = "https://api.ebay.com/buy/browse/v1/item_summary/search"
OAUTH_SCOPE = "https://api.ebay.com/oauth/api_scope"
LEDGER_NAME = "ebay_day_ledger.json"
PT = zoneinfo.ZoneInfo("America/Los_Angeles")
BIN_FILTER = "itemLocationCountry:US,priceCurrency:USD,buyingOptions:{FIXED_PRICE},price:[90..]"
BIN_FILTER_OP01 = "itemLocationCountry:US,priceCurrency:USD,buyingOptions:{FIXED_PRICE},price:[900..]"
AUCTION_FILTER = "itemLocationCountry:US,priceCurrency:USD,buyingOptions:{AUCTION}"

SETS = [
    ("op01", "OP01", "OP01 Romance Dawn", "One Piece OP01 Booster Box English", "One Piece OP01 Romance Dawn Booster Box English"),
    ("op02", "OP02", "OP02 Paramount War", "One Piece OP02 Booster Box English", "One Piece OP02 Paramount War Booster Box English"),
    ("op03", "OP03", "OP03 Pillars of Strength", "One Piece OP03 Booster Box English", "One Piece OP03 Pillars of Strength Booster Box English"),
    ("op04", "OP04", "OP04 Kingdoms of Intrigue", "One Piece OP04 Booster Box English", "One Piece OP04 Kingdoms of Intrigue Booster Box English"),
    ("op05", "OP05", "OP05 Awakening of the New Era", "One Piece OP05 Booster Box English", "One Piece OP05 Awakening of the New Era Booster Box English"),
    ("op06", "OP06", "OP06 Wings of the Captain", "One Piece OP06 Booster Box English", "One Piece OP06 Wings of the Captain Booster Box English"),
    ("op07", "OP07", "OP07 500 Years in the Future", "One Piece OP07 Booster Box English", "One Piece OP07 500 Years in the Future Booster Box English"),
    ("op08", "OP08", "OP08 Two Legends", "One Piece OP08 Booster Box English", "One Piece OP08 Two Legends Booster Box English"),
    ("op09", "OP09", "OP09 Emperors in the New World", "One Piece OP09 Booster Box English", "One Piece OP09 Emperors in the New World Booster Box English"),
    ("op10", "OP10", "OP10 Royal Blood", "One Piece OP10 Booster Box English", "One Piece OP10 Royal Blood Booster Box English"),
    ("op11", "OP11", "OP11 A Fist of Divine Speed", "One Piece OP11 Booster Box English", "One Piece OP11 A Fist of Divine Speed Booster Box English"),
    ("op12", "OP12", "OP12 Legacy of the Master", "One Piece OP12 Booster Box English", "One Piece OP12 Legacy of the Master Booster Box English"),
    ("op13", "OP13", "OP13 Carrying On His Will", "One Piece OP13 Booster Box English", "One Piece OP13 Carrying On His Will Booster Box English"),
    ("op14", "OP14", "OP14 The Azure Sea's Seven", "One Piece OP14 Booster Box English", "One Piece OP14 The Azure Sea's Seven Booster Box English"),
    ("op15-eb04", "OP15-EB04", "OP15-EB04 Adventure on Kami's Island", "One Piece OP15 Booster Box English", "One Piece OP15-EB04 Adventure on Kami's Island Booster Box English"),
    ("op16", "OP16", "OP16 The Time of Battle", "One Piece OP16 Booster Box English", "One Piece OP16 The Time of Battle Booster Box English"),
    ("op17", "OP17", "OP17 The World's Strongest Warriors", "One Piece OP17 Booster Box English", "One Piece OP17 The World's Strongest Warriors Booster Box English"),
    ("op18", "OP18", "OP18 The Dominance of God", "One Piece OP18 Booster Box English", "One Piece OP18 The Dominance of God Booster Box English"),
    ("eb01", "EB01", "EB01 Extra Booster: Memorial Collection", "One Piece EB01 Booster Box English", "One Piece EB01 Memorial Collection Booster Box English"),
    ("eb02", "EB02", "EB02 Extra Booster: Anime 25th Collection", "One Piece EB02 Booster Box English", "One Piece EB02 Anime 25th Collection Booster Box English"),
    ("eb03", "EB03", "EB03 Extra Booster: One Piece Heroines Edition", "One Piece EB03 Booster Box English", "One Piece EB03 One Piece Heroines Edition Booster Box English"),
    ("eb05", "EB05", "EB05 Extra Booster: One Piece Heroine's Edition Vol. 2", "One Piece EB05 Booster Box English", "One Piece EB05 One Piece Heroines Edition Vol 2 Booster Box English"),
    ("prb01", "PRB01", "PRB01 Premium Booster -The Best-", "One Piece PRB01 Booster Box English", "One Piece PRB01 Premium Booster The Best Booster Box English"),
    ("prb02", "PRB02", "PRB02 Premium Booster -The Best- Vol. 2", "One Piece PRB02 Booster Box English", "One Piece PRB02 Premium Booster The Best Vol 2 Booster Box English"),
]
SET_BY_SLUG = {row[0]: row for row in SETS}

RE_BOX_POSITIVE = re.compile(
    r"\b(booster\s+box|booster\s+display|box\s+display|display\s+box)\b",
    re.I,
)
RE_NON_ENGLISH = re.compile(
    r"\b(japanese|japan|jpn|jp|korean|kor|kr|chinese|chn|cn|french|german|italian|spanish|thai|indonesian|asia|asian|simplified\s+chinese|traditional\s+chinese)\b|[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]",
    re.I,
)
RE_CARD_NUMBER = re.compile(r"\b(?:OP|EB|PRB|ST)\d{2}-\d{3}\b", re.I)
RE_GRADED_OR_SINGLE = re.compile(
    r"\b(psa\s*\d*|bgs\s*\d*|cgc\s*\d*|sgc\s*\d*|graded|slab|single\s+card|manga\s+rare|alt\s+art|alternate\s+art|parallel\s+rare|leader\s+card|promo\s+card|winner\s+card)\b",
    re.I,
)
RE_STARTER_DECK = re.compile(r"\b(starter\s+deck|ultra\s+deck|st-?\d{2})\b", re.I)
RE_REPACK = re.compile(
    r"\b(repack|mystery\s+box|mystery\s+pack|custom\s+box|proxy|fan\s+art|orica|diy|unofficial|knockoff)\b",
    re.I,
)
RE_OPENED_OR_TORN = re.compile(
    r"\b(empty\s+box|box\s+only|empty\s+display|opened|open\s+box|unsealed|no\s+shrink|shrink\s+removed|without\s+shrink|teared|torn\s+shrink|torn\s+wrap|torn\s+seal|ripped\s+shrink|ripped\s+seal|damaged\s+seal|cut\s+seal|no\s+packs|without\s+packs|packs\s+removed|code\s+only)\b",
    re.I,
)
RE_RIP_SHIP = re.compile(r"\brip\s*(?:&|and|n|\/|\+)?\s*ship\b", re.I)
RE_RIP_START = re.compile(r"^\s*rip\b", re.I)
RE_BOX_BREAK = re.compile(r"\b(?:live|box|personal)\s*break\b|\bbreak\s*live\b", re.I)
RE_OPEN_WORD = re.compile(r"\bopen\b", re.I)
RE_SIGNED = re.compile(r"\bsigned\b", re.I)
RE_BULK = re.compile(r"\bbulk\b", re.I)
RE_RESEALED = re.compile(r"\bresealed\b", re.I)
RE_CASE = re.compile(
    r"\b(sealed\s+case|master\s+case|booster\s+case|factory\s+case|case\s+of\s+\d+|12\s+box(?:es)?|12x\s+box(?:es)?|6\s+box(?:es)?|case\s+fresh\s+case)\b|\bcase\b(?!\s*(?:protector|guard|included|free|bonus))",
    re.I,
)
RE_MULTI_OR_LOT = re.compile(
    r"\b(lot\s+of|\d+\s*x\s*booster|x\s*[2-9]\b|[2-9]\s*x\b|bundle|2\s+boxes|3\s+boxes|4\s+boxes|2\s+cards|set\s+of\s+[2-9]|pair\s+of)\b|\(\s*[2-9]\s*\)",
    re.I,
)
RE_LOOSE_PACK = re.compile(
    r"\b(sleeved\s+booster|blister\s+pack|double\s+pack|single\s+pack|loose\s+pack|1\s+pack|one\s+pack|pack\s+1x|1x\s+pack|packs?\s+from\s+(?:a\s+)?(?:fresh\s+)?(?:booster\s+)?box|from\s+fresh\s+booster\s+box|fresh\s+booster\s+box\s+pack|booster\s+pack\s+lot|pack\s+only|foil\s+pack)\b",
    re.I,
)
RE_ACRYLIC_MENTION = re.compile(r"\b(acrylic|protector|display\s+case|magnetic\s+case|protective\s+case|uv\s+case)\b", re.I)
RE_BOX_WITH_ACRYLIC = re.compile(
    r"\bbooster\s+box\b.{0,40}(?:\bwith\b|\bw/|\+|\bincludes?\b|\bincluding\b|\band\b|\bplus\b)\s+(?:free\s+|bonus\s+|clear\s+|magnetic\s+)?(?:acrylic|protector|display\s+case|protective\s+case)\b",
    re.I,
)
RE_ANY_SET_CODE = re.compile(r"\b(OP|EB|PRB)-?(\d{2})\b", re.I)
RE_BLUE_BOTTOM = re.compile(r"\b(blue\s+bottom|1st\s+print|first\s+print|wave\s*1|original\s+print)\b", re.I)
RE_WHITE_BOTTOM = re.compile(r"\b(white\s+bottom|reprint|wave\s*2|2nd\s+print|second\s+print)\b", re.I)
RE_ITEM_V1 = re.compile(r"v1\|(\d+)\|")
RE_DIGITS = re.compile(r"(\d{6,})")

PUBLIC_FIELDS = (
    "itemId", "title", "price", "shipping", "total", "bidCount",
    "endDate", "image", "url", "variant", "buyingOption",
)


def detect_op01_variant(title: str) -> str:
    if RE_BLUE_BOTTOM.search(title or ""):
        return "blue_bottom"
    if RE_WHITE_BOTTOM.search(title or ""):
        return "white_bottom"
    return "unspecified"


def extract_set_codes(title: str) -> set:
    found = set()
    for prefix, num in RE_ANY_SET_CODE.findall(title or ""):
        found.add("%s%s" % (prefix.upper(), num))
    return found


def matches_target_set(title: str, target_code: str):
    codes = extract_set_codes(title)
    if target_code == "OP15-EB04":
        if not codes:
            return False, "set_code_missing"
        if "OP15" not in codes:
            return False, "set_code_mismatch"
        allowed = {"OP15", "EB04"}
        if not codes.issubset(allowed):
            return False, "multi_set_mismatch"
        return True, "ok"
    if not codes:
        return False, "set_code_missing"
    if target_code not in codes:
        return False, "set_code_mismatch"
    if len(codes) > 1:
        return False, "multi_set_mismatch"
    return True, "ok"


def evaluate_box_title(title, target_code, price=None, buying_option="FIXED_PRICE"):
    t = (title or "").strip()
    if not t:
        return False, "empty_title"
    if RE_NON_ENGLISH.search(t):
        return False, "non_english"
    if RE_CARD_NUMBER.search(t):
        return False, "card_number_single"
    if RE_GRADED_OR_SINGLE.search(t):
        return False, "graded_or_single"
    if RE_STARTER_DECK.search(t):
        return False, "starter_deck"
    if RE_REPACK.search(t):
        return False, "repack_or_custom"
    if RE_OPENED_OR_TORN.search(t):
        return False, "opened_or_torn"
    if RE_RIP_SHIP.search(t) or RE_RIP_START.search(t) or RE_BOX_BREAK.search(t):
        return False, "rip_or_break"
    if RE_OPEN_WORD.search(t) or RE_SIGNED.search(t) or RE_BULK.search(t) or RE_RESEALED.search(t):
        return False, "open_signed_bulk_resealed"
    if RE_LOOSE_PACK.search(t):
        return False, "loose_pack"
    if RE_MULTI_OR_LOT.search(t):
        return False, "multi_or_lot"
    if not RE_BOX_POSITIVE.search(t):
        return False, "no_booster_box_signal"
    if RE_ACRYLIC_MENTION.search(t):
        if RE_BOX_WITH_ACRYLIC.search(t):
            if buying_option == "FIXED_PRICE" and price is not None and price < 90.0:
                return False, "acrylic_price_too_low"
        else:
            return False, "acrylic_only"
    else:
        if RE_CASE.search(t):
            return False, "sealed_case"
    if re.search(r"\b(sealed\s+case|master\s+case|12\s+box(?:es)?|case\s+of\s+\d+)\b", t, re.I):
        return False, "sealed_case"
    ok_set, set_reason = matches_target_set(t, target_code)
    if not ok_set:
        return False, set_reason
    if buying_option == "FIXED_PRICE" and price is not None and price < 90.0:
        return False, "bin_price_below_floor"
    return True, "ok"


def money(obj):
    if obj is None:
        return None
    if isinstance(obj, (int, float)):
        return float(obj)
    if isinstance(obj, dict):
        try:
            return float(obj.get("value"))
        except (TypeError, ValueError):
            return None
    try:
        return float(obj)
    except (TypeError, ValueError):
        return None


def shipping_of(item):
    opts = item.get("shippingOptions") or []
    if not opts or not isinstance(opts[0], dict):
        if item.get("shipping") is not None:
            return money(item.get("shipping"))
        return None
    return money(opts[0].get("shippingCost"))


def image_of(item):
    img = item.get("image")
    if isinstance(img, dict) and img.get("imageUrl"):
        return img.get("imageUrl")
    if isinstance(img, str) and img:
        return img
    for thumb in item.get("thumbnailImages") or []:
        if isinstance(thumb, dict) and thumb.get("imageUrl"):
            return thumb.get("imageUrl")
    return None


def extract_item_id(item):
    for key in ("legacyItemId", "itemId"):
        raw = item.get(key)
        if raw is None:
            continue
        s = str(raw).strip()
        if s.isdigit():
            return s
        m = RE_ITEM_V1.search(s)
        if m:
            return m.group(1)
        m = RE_DIGITS.search(s)
        if m:
            return m.group(1)
    return None


def variant_for(code, title):
    if code == "OP01":
        return detect_op01_variant(title)
    return "unspecified"


def _parse_pct(value):
    if value is None or value == "":
        return None
    try:
        return float(str(value).replace("%", "").strip())
    except (TypeError, ValueError):
        return None


def _parse_score(value):
    if value is None or value == "":
        return None
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None


def condition_ok(item):
    raw = item.get("condition")
    if raw is None:
        return False
    text = str(raw).strip().lower()
    return text in ("new/factory sealed", "new")


def seller_reject_reason(item):
    seller = item.get("seller") or {}
    if not isinstance(seller, dict):
        return "seller_missing"
    pct = _parse_pct(seller.get("feedbackPercentage"))
    score = _parse_score(seller.get("feedbackScore"))
    if pct is None and score is None:
        return "seller_missing"
    if score is not None and score <= 0:
        return "seller_zero_score"
    if pct is not None and pct < 98.0:
        return "seller_low_pct"
    if score is None or score < 1:
        return "seller_missing"
    if pct is None or pct >= 98.0:
        return None
    return "seller_low_pct"


def public_row(item, code, side):
    title = item.get("title") or ""
    item_id = extract_item_id(item)
    if not item_id:
        return None
    if side == "AUCTION":
        price = money(item.get("currentBidPrice"))
        if price is None:
            price = money(item.get("price"))
        buying = "AUCTION"
    else:
        price = money(item.get("price"))
        buying = "FIXED_PRICE"
    if price is None:
        return None
    ok, _reason = evaluate_box_title(title, code, price, buying)
    if not ok:
        return None
    if not condition_ok(item):
        return None
    if seller_reject_reason(item):
        return None
    if item.get("itemGroupType") == "SELLER_DEFINED_VARIATIONS":
        return None
    opts = item.get("buyingOptions") or []
    if opts:
        if side == "BIN" and "FIXED_PRICE" not in opts:
            return None
        if side == "AUCTION" and "AUCTION" not in opts:
            return None
    cur = item.get("currentBidPrice") if side == "AUCTION" and item.get("currentBidPrice") else item.get("price")
    if isinstance(cur, dict) and cur.get("currency") not in (None, "USD"):
        return None
    loc = (item.get("itemLocation") or {}).get("country")
    if loc not in (None, "US"):
        return None
    image = image_of(item)
    if not image:
        return None
    ship = shipping_of(item)
    total = round(price + ship, 2) if ship is not None else None
    url = item.get("itemWebUrl") or item.get("url") or ("https://www.ebay.com/itm/%s" % item_id)
    bid = item.get("bidCount")
    try:
        bid = int(bid) if bid is not None else (0 if side == "AUCTION" else None)
    except (TypeError, ValueError):
        bid = 0 if side == "AUCTION" else None
    end = item.get("itemEndDate") or item.get("endDate")
    row = {
        "itemId": item_id,
        "title": title,
        "price": round(price, 2),
        "shipping": None if ship is None else round(ship, 2),
        "total": total,
        "bidCount": bid if side == "AUCTION" else None,
        "endDate": end if side == "AUCTION" else None,
        "image": image,
        "url": url,
        "variant": variant_for(code, title),
        "buyingOption": buying,
    }
    return row


def rank_bin(rows):
    known = [r for r in rows if r.get("total") is not None]
    unknown = [r for r in rows if r.get("total") is None]
    known.sort(key=lambda r: (r["total"], r["price"], r["itemId"]))
    unknown.sort(key=lambda r: (r["price"], r["itemId"]))
    if known:
        return known[:KEEP_PER_SIDE]
    return unknown[:KEEP_PER_SIDE]


def rank_auction(rows):
    rows = list(rows)
    rows.sort(key=lambda r: (r.get("endDate") is None, r.get("endDate") or "", r.get("itemId") or ""))
    return rows[:KEEP_PER_SIDE]


def process_side(items, code, side):
    seen = set()
    accepted = []
    for item in items or []:
        row = public_row(item, code, side)
        if not row:
            continue
        if row["itemId"] in seen:
            continue
        seen.add(row["itemId"])
        accepted.append(row)
    if side == "BIN":
        return rank_bin(accepted)
    return rank_auction(accepted)


def empty_payload():
    sets = {}
    for slug, code, name, _q, _sold in SETS:
        sets[slug] = {"code": code, "name": name, "bin": [], "auction": []}
    return {
        "schema": 4,
        "generated_at": datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "sets": sets,
    }


def build_payload(raw_by_slug):
    payload = empty_payload()
    for slug, code, name, _q, _sold in SETS:
        block = raw_by_slug.get(slug) or {}
        bins = process_side(block.get("BIN") or block.get("bin") or [], code, "BIN")
        auctions = process_side(block.get("AUCTION") or block.get("auction") or [], code, "AUCTION")
        if len(bins) >= 2:
            t0 = bins[0].get("total")
            t1 = bins[1].get("total")
            if isinstance(t0, (int, float)) and isinstance(t1, (int, float)) and t0 < 0.70 * t1:
                log("[OUTLIER_WARN] %s lowest BIN total %.2f < 0.70 * next %.2f" % (slug, t0, t1))
        payload["sets"][slug] = {
            "code": code,
            "name": name,
            "bin": bins,
            "auction": auctions,
        }
    return payload


def atomic_write_json(path, data):
    directory = os.path.dirname(os.path.abspath(path)) or "."
    os.makedirs(directory, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".boxes.", suffix=".tmp", dir=directory)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False, indent=2)
            fh.write("\n")
        os.replace(tmp, path)
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def pt_day(now=None):
    now = now or datetime.datetime.now(PT)
    if now.tzinfo is None:
        now = now.replace(tzinfo=PT)
    return now.astimezone(PT).strftime("%Y-%m-%d")


def ledger_gate(path):
    info = {"ok": False, "reason": "", "used": 0, "remaining": None, "data": None, "day": pt_day()}
    if not path:
        info["reason"] = "ledger path missing"
        return info
    flag = path + ".corrupt_active"
    if os.path.exists(flag):
        info["reason"] = "ledger .corrupt_active present"
        return info
    if not os.path.isfile(path):
        info["reason"] = "ledger missing"
        return info
    try:
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
    except (OSError, ValueError, json.JSONDecodeError):
        info["reason"] = "ledger unreadable or corrupt"
        return info
    if not isinstance(data, dict):
        info["reason"] = "ledger root is not an object"
        return info
    kinds = data.get(info["day"]) or {}
    if kinds is None:
        kinds = {}
    if not isinstance(kinds, dict):
        info["reason"] = "ledger day entry is not an object"
        return info
    used = 0
    clean = {}
    for k, v in kinds.items():
        try:
            n = int(v)
        except (TypeError, ValueError):
            info["reason"] = "ledger kind value is not an integer"
            return info
        clean[str(k)] = n
        used += n
    remaining = DAY_CAP - used
    info.update({"used": used, "remaining": remaining, "data": data, "kinds": clean})
    if remaining < MIN_REMAINING:
        info["reason"] = "remaining %d < %d" % (remaining, MIN_REMAINING)
        return info
    info["ok"] = True
    info["reason"] = "remaining %d >= %d" % (remaining, MIN_REMAINING)
    return info


def write_ledger_boxes_search(path, data, day, add_calls):
    day_obj = dict(data.get(day) or {})
    prev = int(day_obj.get("boxes_search") or 0)
    day_obj["boxes_search"] = prev + int(add_calls)
    data = dict(data)
    data[day] = day_obj
    atomic_write_json(path, data)
    return data


def redact(text):
    s = "" if text is None else str(text)
    for key in ("EBAY_CLIENT_ID", "EBAY_CLIENT_SECRET"):
        val = os.environ.get(key) or ""
        if val:
            s = s.replace(val, "[REDACTED]")
    s = re.sub(r"(?i)(Bearer\s+)\S+", r"\1[REDACTED]", s)
    s = re.sub(r"(?i)(Basic\s+)\S+", r"\1[REDACTED]", s)
    return s


def log(msg):
    print(redact(msg))


class CallGuard:
    def __init__(self):
        self.calls = 0

    def before_send(self):
        if self.calls >= MAX_CALLS:
            raise RuntimeError("Browse call refused: already at MAX_CALLS=%d" % MAX_CALLS)
        self.calls += 1
        return self.calls


def http_json(method, url, headers, body=None, timeout=30):
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read()
            status = resp.getcode()
    except urllib.error.HTTPError as e:
        raw = e.read() if e.fp else b""
        status = e.code
    except Exception as e:
        return None, 0, redact("%s: %s" % (type(e).__name__, e))
    text = raw.decode("utf-8", "replace")
    if not text:
        return None, status, "empty_body"
    try:
        parsed = json.loads(text)
    except ValueError:
        return None, status, "invalid_json"
    return parsed, status, None


def fetch_token():
    cid = os.environ.get("EBAY_CLIENT_ID") or ""
    secret = os.environ.get("EBAY_CLIENT_SECRET") or ""
    if not cid or not secret:
        return None, "missing EBAY_CLIENT_ID or EBAY_CLIENT_SECRET"
    basic = base64.b64encode(("%s:%s" % (cid, secret)).encode("utf-8")).decode("ascii")
    body = urllib.parse.urlencode({"grant_type": "client_credentials", "scope": OAUTH_SCOPE}).encode("ascii")
    headers = {
        "Content-Type": "application/x-www-form-urlencoded",
        "Authorization": "Basic " + basic,
    }
    parsed, status, err = http_json("POST", TOKEN_URL, headers, body)
    if err:
        return None, err
    if status != 200 or not isinstance(parsed, dict) or not parsed.get("access_token"):
        return None, "oauth status %s" % status
    return parsed.get("access_token"), None


def browse_search(token, q, filt, sort, guard):
    """Return (items, ok). ok is True only for HTTP 200 + valid JSON object."""
    guard.before_send()
    params = {
        "q": q,
        "category_ids": CATEGORY_ID,
        "filter": filt,
        "limit": "50",
        "sort": sort,
    }
    url = SEARCH_URL + "?" + urllib.parse.urlencode(params)
    headers = {
        "Authorization": "Bearer " + token,
        "X-EBAY-C-MARKETPLACE-ID": MARKETPLACE,
        "X-EBAY-C-ENDUSERCTX": ENDUSERCTX,
        "Accept": "application/json",
    }
    parsed, status, err = http_json("GET", url, headers)
    if err:
        log("browse error: %s" % err)
        return [], False
    if status != 200:
        log("browse status %s" % status)
        return [], False
    if not isinstance(parsed, dict):
        log("browse response is not a JSON object")
        return [], False
    items = parsed.get("itemSummaries") or []
    if not isinstance(items, list):
        items = []
    return items, True


def load_mock_side(mock_dir, slug, side):
    names = [
        "%s_%s.json" % (slug, side),
        "%s.%s.json" % (slug, side.lower()),
        "%s-%s.json" % (slug, side),
        os.path.join(slug, "%s.json" % side),
        os.path.join(slug, "%s.json" % side.lower()),
    ]
    for name in names:
        path = os.path.join(mock_dir, name)
        if not os.path.isfile(path):
            continue
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        if isinstance(data, list):
            return data
        if isinstance(data, dict):
            items = data.get("itemSummaries") or data.get("items") or []
            return items if isinstance(items, list) else []
    return []


def load_mock_dir(mock_dir):
    combined = os.path.join(mock_dir, "responses.json")
    raw = {}
    if os.path.isfile(combined):
        with open(combined, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        if isinstance(data, dict):
            for slug, _code, _name, _q, _sold in SETS:
                block = data.get(slug) or {}
                raw[slug] = {
                    "BIN": block.get("BIN") or block.get("bin") or [],
                    "AUCTION": block.get("AUCTION") or block.get("auction") or [],
                }
            return raw
    for slug, _code, _name, _q, _sold in SETS:
        raw[slug] = {
            "BIN": load_mock_side(mock_dir, slug, "BIN"),
            "AUCTION": load_mock_side(mock_dir, slug, "AUCTION"),
        }
    return raw


def bin_filter_for(slug):
    if slug == "op01":
        return BIN_FILTER_OP01
    return BIN_FILTER


def run_live(ledger_path, out_path, token_fn=None, browse_fn=None):
    gate = ledger_gate(ledger_path)
    if not gate["ok"]:
        log("fail-closed: %s; 0 Browse calls; boxes.v4.json unchanged" % gate["reason"])
        return 0
    token_fn = token_fn or fetch_token
    browse_fn = browse_fn or browse_search
    token, err = token_fn()
    if not token:
        log("oauth failed: %s; 0 Browse calls" % err)
        return 1
    guard = CallGuard()
    raw = {}
    fail_count = 0
    for slug, code, _name, q, _sold in SETS:
        if guard.calls >= MAX_CALLS:
            break
        bins, bin_ok = browse_fn(token, q, bin_filter_for(slug), "price", guard) if guard.calls < MAX_CALLS else ([], False)
        if not bin_ok:
            fail_count += 1
        auctions, auc_ok = browse_fn(token, q, AUCTION_FILTER, "endingSoonest", guard) if guard.calls < MAX_CALLS else ([], False)
        if not auc_ok:
            fail_count += 1
        raw[slug] = {"BIN": bins, "AUCTION": auctions}
        log("%s BIN=%d AUCTION=%d calls=%d fail=%d" % (slug, len(bins), len(auctions), guard.calls, fail_count))
    if guard.calls:
        write_ledger_boxes_search(ledger_path, gate["data"], gate["day"], guard.calls)
        log("ledger boxes_search += %d" % guard.calls)
    if fail_count or guard.calls != MAX_CALLS:
        log("browse incomplete: fails=%d calls=%d/%d; boxes.v4.json unchanged" % (fail_count, guard.calls, MAX_CALLS))
        return 1
    payload = build_payload(raw)
    atomic_write_json(out_path, payload)
    log("wrote %s; Browse calls=%d" % (out_path, guard.calls))
    return 0


def run_mock(mock_dir, out_path):
    raw = load_mock_dir(mock_dir)
    payload = build_payload(raw)
    atomic_write_json(out_path, payload)
    nbin = sum(len(payload["sets"][s]["bin"]) for s, *_ in SETS)
    nauc = sum(len(payload["sets"][s]["auction"]) for s, *_ in SETS)
    log("mock replay wrote %s; bin_rows=%d auction_rows=%d; network=0" % (out_path, nbin, nauc))
    return 0


SELF_TITLE_TESTS = [
    ("One Piece TCG OP01 Romance Dawn Booster Box Factory Sealed English Blue Bottom", "OP01", 1200.0, "FIXED_PRICE", True),
    ("One Piece Card Game OP-01 Romance Dawn Booster Box White Bottom English", "OP01", 480.0, "FIXED_PRICE", True),
    ("One Piece TCG OP05 Awakening of the New Era Booster Box 24 Packs English Sealed", "OP05", 610.0, "AUCTION", True),
    ("One Piece Card Game OP-09 Emperors in the New World Booster Display English", "OP09", 420.0, "AUCTION", True),
    ("One Piece TCG EB01 Memorial Collection Extra Booster Box English Sealed", "EB01", 815.0, "FIXED_PRICE", True),
    ("One Piece TCG PRB-01 The Best Premium Booster Box English Factory Sealed", "PRB01", 800.0, "AUCTION", True),
    ("One Piece TCG OP15-EB04 Adventure on Kami's Island Booster Box English Sealed", "OP15-EB04", 180.0, "FIXED_PRICE", True),
    ("One Piece Card Game OP-15 Booster Box English Sealed", "OP15-EB04", 175.0, "FIXED_PRICE", True),
    ("One Piece TCG OP05 Booster Box with Acrylic Case English Factory Sealed", "OP05", 650.0, "FIXED_PRICE", True),
    ("One Piece TCG OP01 Booster Box w/ Magnetic Acrylic Protector English", "OP01", 1250.0, "FIXED_PRICE", True),
    ("One Piece TCG OP09 Booster Box + Acrylic Display Case English", "OP09", 1.0, "AUCTION", True),
    ("One Piece TCG EB05 Booster Box English Sealed", "EB05", 135.0, "FIXED_PRICE", True),
    ("One Piece TCG PRB02 Premium Booster Box 24 Packs English", "PRB02", 145.0, "FIXED_PRICE", True),
    ("One Piece OP05-007 Sabo Booster Box Pull English", "OP05", 120.0, "FIXED_PRICE", False),
    ("One Piece OP01-120 Shanks Manga Booster Box Hit", "OP01", 500.0, "AUCTION", False),
    ("One Piece EB01-061 Mr.2 Bon Clay from Booster Box", "EB01", 95.0, "FIXED_PRICE", False),
    ("One Piece OP05 1 Pack from Fresh Booster Box English", "OP05", 9.99, "AUCTION", False),
    ("One Piece OP09 Booster Pack 1x from Booster Box English", "OP09", 12.0, "AUCTION", False),
    ("One Piece OP05 Sleeved Booster Pack English", "OP05", 11.0, "FIXED_PRICE", False),
    ("One Piece OP01 Double Pack Set Vol 1 Booster Box", "OP01", 95.0, "FIXED_PRICE", False),
    ("One Piece OP05 Blister Pack English", "OP05", 15.0, "FIXED_PRICE", False),
    ("One Piece OP05 Booster Box Teared Shrink Wrap English", "OP05", 350.0, "FIXED_PRICE", False),
    ("One Piece OP01 Booster Box Torn Seal English", "OP01", 400.0, "AUCTION", False),
    ("One Piece OP09 Booster Box Unsealed English", "OP09", 200.0, "FIXED_PRICE", False),
    ("One Piece OP05 Booster Box No Shrink English", "OP05", 250.0, "FIXED_PRICE", False),
    ("One Piece OP01 Romance Dawn Empty Booster Box Only", "OP01", 100.0, "FIXED_PRICE", False),
    ("One Piece OP05 Opened Booster Box No Packs", "OP05", 95.0, "FIXED_PRICE", False),
    ("One Piece OP05 Booster Box Lot of 2 English Sealed", "OP05", 1200.0, "FIXED_PRICE", False),
    ("One Piece OP09 Booster Box (2) Factory Sealed English", "OP09", 800.0, "FIXED_PRICE", False),
    ("One Piece OP05 2x Booster Box English Sealed", "OP05", 1200.0, "FIXED_PRICE", False),
    ("One Piece OP05 Booster Box x2 English", "OP05", 1200.0, "AUCTION", False),
    ("One Piece OP05 Booster Box Bundle English", "OP05", 700.0, "FIXED_PRICE", False),
    ("One Piece OP05 Booster Box 2 Cards Included", "OP05", 600.0, "FIXED_PRICE", False),
    ("Acrylic Display Case for One Piece OP05 Booster Box", "OP05", 29.99, "FIXED_PRICE", False),
    ("UV Magnetic Protector for OP01 Booster Box", "OP01", 35.0, "FIXED_PRICE", False),
    ("One Piece OP05 Booster Box with Acrylic Case", "OP05", 45.0, "FIXED_PRICE", False),
    ("One Piece TCG OP05 Booster Box Japanese Sealed", "OP05", 120.0, "FIXED_PRICE", False),
    ("One Piece OP01 Booster Box JPN Factory Sealed", "OP01", 150.0, "FIXED_PRICE", False),
    ("One Piece OP09 Booster Box Korean Sealed", "OP09", 100.0, "FIXED_PRICE", False),
    ("One Piece OP05 Booster Box Chinese Sealed", "OP05", 110.0, "FIXED_PRICE", False),
    ("ワンピース OP05 Booster Box", "OP05", 120.0, "FIXED_PRICE", False),
    ("One Piece OP05 Sealed Case 12 Boxes English", "OP05", 6000.0, "FIXED_PRICE", False),
    ("One Piece OP05 Master Case Booster Box English", "OP05", 6000.0, "FIXED_PRICE", False),
    ("One Piece OP01 Starter Deck ST01 Booster Box", "OP01", 120.0, "FIXED_PRICE", False),
    ("One Piece OP05 PSA 10 Luffy Booster Box", "OP05", 500.0, "FIXED_PRICE", False),
    ("One Piece OP05 Mystery Box Repack Booster Box", "OP05", 120.0, "FIXED_PRICE", False),
    ("One Piece OP06 Booster Box English Sealed", "OP05", 180.0, "FIXED_PRICE", False),
    ("One Piece OP05 OP09 Booster Box English", "OP05", 500.0, "FIXED_PRICE", False),
    ("One Piece EB04 Booster Box English Sealed", "OP15-EB04", 180.0, "FIXED_PRICE", False),
    ("One Piece OP05 Booster Box English Sealed", "OP05", 79.99, "FIXED_PRICE", False),
    ("Rip A Fist of Divine Speed Booster Box One Piece OP-11 English Factory Sealed", "OP11", 220.0, "FIXED_PRICE", False),
    ("RIP & SHIP World's Strongest Warriors Booster Box English One Piece OP-17", "OP17", 180.0, "FIXED_PRICE", False),
    ("RIP & SHIP One Piece English TCG Heroines Edition Vol.2 Booster Box EB05 Sealed", "EB05", 140.0, "FIXED_PRICE", False),
    ("RIP & SHIP One Piece Card Game PRB-02 English Booster Box Sealed New", "PRB02", 160.0, "FIXED_PRICE", False),
]


def _item(item_id, title, price, ship, image="https://i.ebayimg.com/box.jpg", buying="FIXED_PRICE", bid=None, end=None, current=None):
    row = {
        "itemId": "v1|%s|0" % item_id,
        "legacyItemId": str(item_id),
        "title": title,
        "price": {"value": str(price), "currency": "USD"},
        "buyingOptions": [buying],
        "itemLocation": {"country": "US"},
        "image": {"imageUrl": image},
        "itemWebUrl": "https://www.ebay.com/itm/%s" % item_id,
        "condition": "New/Factory Sealed",
        "seller": {"feedbackPercentage": "100.0", "feedbackScore": 25},
    }
    if ship is None:
        row["shippingOptions"] = []
    else:
        row["shippingOptions"] = [{"shippingCost": {"value": str(ship), "currency": "USD"}}]
    if bid is not None:
        row["bidCount"] = bid
    if end is not None:
        row["itemEndDate"] = end
    if current is not None:
        row["currentBidPrice"] = {"value": str(current), "currency": "USD"}
    return row


def run_self_test():
    passed = 0
    failed = []

    def check(name, cond, detail=""):
        nonlocal passed
        if cond:
            passed += 1
        else:
            failed.append((name, detail))

    for idx, (title, code, price, opt, expected) in enumerate(SELF_TITLE_TESTS, 1):
        got, reason = evaluate_box_title(title, code, price, opt)
        check("title_%d" % idx, got == expected, "%s got=%s reason=%s" % (title, got, reason))

    for title, exp in [
        ("OP01 Romance Dawn Booster Box Blue Bottom", "blue_bottom"),
        ("OP01 Romance Dawn Booster Box 1st Print", "blue_bottom"),
        ("OP01 Romance Dawn Booster Box White Bottom", "white_bottom"),
        ("OP01 Romance Dawn Booster Box Wave 2 Reprint", "white_bottom"),
        ("OP01 Romance Dawn Booster Box Sealed English", "unspecified"),
    ]:
        check("variant_%s" % exp, detect_op01_variant(title) == exp, title)

    check("normal_box_not_killed", evaluate_box_title("One Piece TCG OP05 Awakening of the New Era Booster Box 24 Packs English Sealed", "OP05", 610.0, "FIXED_PRICE")[0] is True, "")
    check("no_false_strip", evaluate_box_title("One Piece OP05 Booster Box English Sealed strip wrap", "OP05", 200.0, "FIXED_PRICE")[0] is True, "")
    check("no_false_trip", evaluate_box_title("One Piece OP05 Booster Box English Sealed trip pack included", "OP05", 200.0, "FIXED_PRICE")[0] is True, "")
    check("no_false_script", evaluate_box_title("One Piece OP05 Booster Box English Sealed script logo", "OP05", 200.0, "FIXED_PRICE")[0] is True, "")
    check("query_op01_bin_900", "price:[900..]" in bin_filter_for("op01"), bin_filter_for("op01"))
    check("query_op05_bin_90", "price:[90..]" in bin_filter_for("op05"), bin_filter_for("op05"))
    check("query_op01_auction_no_price", "price:[" not in AUCTION_FILTER, AUCTION_FILTER)

    def _with(base, **kwargs):
        row = dict(base)
        row.update(kwargs)
        return row

    good = _item("888888888888", "One Piece OP05 Booster Box English Sealed", 200, 0)
    check("cond_factory_sealed", public_row(_with(good, condition="New/Factory Sealed"), "OP05", "BIN") is not None, "")
    check("cond_new", public_row(_with(good, condition="New"), "OP05", "BIN") is not None, "")
    check("cond_new_case", public_row(_with(good, condition="  new  "), "OP05", "BIN") is not None, "")
    check("cond_open_box_used", public_row(_with(good, condition="Open Box/Used"), "OP05", "BIN") is None, "")
    check("cond_used", public_row(_with(good, condition="Used"), "OP05", "BIN") is None, "")
    check("cond_unspecified", public_row(_with(good, condition="Unspecified"), "OP05", "BIN") is None, "")
    check("cond_empty", public_row(_with(good, condition=""), "OP05", "BIN") is None, "")
    miss = dict(good)
    miss.pop("condition", None)
    check("cond_missing", public_row(miss, "OP05", "BIN") is None, "")

    check("seller_pct_97_9", public_row(_with(good, seller={"feedbackPercentage": "97.9", "feedbackScore": 50}), "OP05", "BIN") is None, "")
    check("seller_pct_94_3", public_row(_with(good, seller={"feedbackPercentage": "94.3", "feedbackScore": 50}), "OP05", "BIN") is None, "")
    check("seller_pct_88_9", public_row(_with(good, seller={"feedbackPercentage": "88.9", "feedbackScore": 50}), "OP05", "BIN") is None, "")
    check("seller_pct_0_0", public_row(_with(good, seller={"feedbackPercentage": "0.0", "feedbackScore": 50}), "OP05", "BIN") is None, "")
    check("seller_score_0", public_row(_with(good, seller={"feedbackPercentage": "100.0", "feedbackScore": 0}), "OP05", "BIN") is None, "")
    check("seller_small_ok_1", public_row(_with(good, seller={"feedbackPercentage": "100.0", "feedbackScore": 1}), "OP05", "BIN") is not None, "")
    check("seller_small_ok_3", public_row(_with(good, seller={"feedbackPercentage": "100.0", "feedbackScore": 3}), "OP05", "BIN") is not None, "")
    check("seller_both_missing", public_row(_with(good, seller={}), "OP05", "BIN") is None, "")
    noseller = dict(good)
    noseller.pop("seller", None)
    check("seller_field_missing", public_row(noseller, "OP05", "BIN") is None, "")

    check("multi_variation", public_row(_with(good, itemGroupType="SELLER_DEFINED_VARIATIONS"), "OP05", "BIN") is None, "")

    check("title_in_open", evaluate_box_title("One Piece OP05 In Open Booster Box English Sealed", "OP05", 200.0, "FIXED_PRICE")[0] is False, "")
    check("title_signed", evaluate_box_title("One Piece OP05 Booster Box SIGNED By VA English", "OP05", 200.0, "FIXED_PRICE")[0] is False, "")
    check("title_bulk", evaluate_box_title("One Piece OP05 Booster Box bulk English Sealed", "OP05", 200.0, "FIXED_PRICE")[0] is False, "")
    check("title_resealed", evaluate_box_title("One Piece OP05 Booster Box resealed English", "OP05", 200.0, "FIXED_PRICE")[0] is False, "")
    check("title_unopened_ok", evaluate_box_title("One Piece OP05 Booster Box unopened English Sealed", "OP05", 200.0, "FIXED_PRICE")[0] is True, "")
    check("sets_24", len(SETS) == 24, str(len(SETS)))
    check("no_standalone_eb04_slug", all(s != "eb04" for s, *_ in SETS), "eb04 slug")
    check("max_calls_48", MAX_CALLS == 48, str(MAX_CALLS))
    check("day_cap", DAY_CAP == 3450, str(DAY_CAP))
    check("min_remaining", MIN_REMAINING == 150, str(MIN_REMAINING))
    check("item_id_legacy", extract_item_id({"legacyItemId": "123456789012", "itemId": "v1|999|0"}) == "123456789012", "")
    check("item_id_v1", extract_item_id({"itemId": "v1|387654321098|0"}) == "387654321098", "")
    check("op01_variant_other_set", variant_for("OP05", "OP05 Booster Box Blue Bottom") == "unspecified", "")

    bins = [
        _item("111111111111", "One Piece OP05 Booster Box English Sealed", 200, None),
        _item("222222222222", "One Piece OP05 Booster Box English Sealed", 210, 10),
        _item("333333333333", "One Piece OP05 Booster Box English Sealed", 190, 0),
        _item("444444444444", "One Piece OP05-007 Sabo Booster Box Pull English", 120, 0),
    ]
    ranked = process_side(bins, "OP05", "BIN")
    check("bin_known_ship_first", ranked and ranked[0]["itemId"] == "333333333333", str(ranked[:1]))
    check("bin_unknown_ship_dropped_when_known_exists", all(r["shipping"] is not None for r in ranked), str(ranked))
    check("bin_rejects_card_number", all("OP05-007" not in r["title"] for r in ranked), "")

    unknown_only = process_side(
        [_item("555555555555", "One Piece OP05 Booster Box English Sealed", 200, None)],
        "OP05",
        "BIN",
    )
    check("bin_unknown_ship_fallback", len(unknown_only) == 1 and unknown_only[0]["shipping"] is None, str(unknown_only))

    auctions = [
        _item("666666666666", "One Piece OP05 Booster Box English Sealed", 150, 5, buying="AUCTION", bid=3, end="2026-12-25T12:00:00.000Z", current=155),
        _item("777777777777", "One Piece OP05 Booster Box English Sealed", 140, 5, buying="AUCTION", bid=1, end="2026-12-24T18:00:00.000Z", current=142),
    ]
    ar = process_side(auctions, "OP05", "AUCTION")
    check("auction_ending_soonest", ar and ar[0]["itemId"] == "777777777777", str(ar[:1]))
    check("auction_uses_current_bid", ar and ar[0]["price"] == 142.0, str(ar[:1]))

    public = ranked[0] if ranked else {}
    check("public_fields", set(public.keys()) == set(PUBLIC_FIELDS), str(sorted(public.keys())))
    check("no_seller_field", "seller" not in public, "")

    with tempfile.TemporaryDirectory() as td:
        missing = os.path.join(td, LEDGER_NAME)
        g = ledger_gate(missing)
        check("ledger_missing_fail_closed", g["ok"] is False, g["reason"])
        path = os.path.join(td, LEDGER_NAME)
        day = pt_day()
        atomic_write_json(path, {day: {"search": 100, "boxes_search": 0}})
        g = ledger_gate(path)
        check("ledger_ok", g["ok"] is True and g["remaining"] == DAY_CAP - 100, str(g))
        open(path + ".corrupt_active", "w").write("1")
        g = ledger_gate(path)
        check("ledger_corrupt_active", g["ok"] is False, g["reason"])
        os.unlink(path + ".corrupt_active")
        atomic_write_json(path, {day: {"search": 3400}})
        g = ledger_gate(path)
        check("ledger_min_remaining", g["ok"] is False, g["reason"])
        atomic_write_json(path, {day: {"search": 10, "boxes_search": 4}})
        data = json.load(open(path, encoding="utf-8"))
        write_ledger_boxes_search(path, data, day, 48)
        after = json.load(open(path, encoding="utf-8"))
        check("ledger_boxes_search_increment", after[day]["boxes_search"] == 52, str(after[day]))
        check("pt_tz_name", "America/Los_Angeles" in str(PT), str(PT))

        mock = os.path.join(td, "mock")
        os.makedirs(mock)
        with open(os.path.join(mock, "op05_BIN.json"), "w", encoding="utf-8") as fh:
            json.dump({"itemSummaries": bins}, fh)
        with open(os.path.join(mock, "op05_AUCTION.json"), "w", encoding="utf-8") as fh:
            json.dump({"itemSummaries": auctions}, fh)
        outp = os.path.join(td, "boxes.v4.json")
        rc = run_mock(mock, outp)
        built = json.load(open(outp, encoding="utf-8"))
        check("mock_schema", rc == 0 and built.get("schema") == 4, str(built.get("schema")))
        check("mock_op05_bin", len(built["sets"]["op05"]["bin"]) == 2, str(built["sets"]["op05"]["bin"]))
        check("mock_24_sets", len(built["sets"]) == 24, str(len(built["sets"])))

        sentinel = b'{"schema":4,"keep":"original-boxes-v4"}\n'
        live_out = os.path.join(td, "live_boxes.v4.json")
        live_ledger = os.path.join(td, "live_" + LEDGER_NAME)
        atomic_write_json(live_ledger, {day: {"search": 20, "boxes_search": 3}})
        with open(live_out, "wb") as fh:
            fh.write(sentinel)
        before = open(live_out, "rb").read()

        def token_ok():
            return "offline-token", None

        def browse_all_500(token, q, filt, sort, guard):
            guard.before_send()
            return [], False

        rc_all = run_live(live_ledger, live_out, token_fn=token_ok, browse_fn=browse_all_500)
        after_all = open(live_out, "rb").read()
        led_all = json.load(open(live_ledger, encoding="utf-8"))
        check("d1_all_fail_nonzero", rc_all != 0, "rc=%s" % rc_all)
        check("d1_all_fail_boxes_unchanged", after_all == before == sentinel, "bytes changed")
        check("d1_all_fail_ledger_48", led_all[day]["boxes_search"] == 51, str(led_all[day]))

        atomic_write_json(live_ledger, {day: {"search": 20, "boxes_search": 3}})
        with open(live_out, "wb") as fh:
            fh.write(sentinel)
        before = open(live_out, "rb").read()
        state = {"n": 0}

        def browse_47_ok_1_fail(token, q, filt, sort, guard):
            guard.before_send()
            state["n"] += 1
            if state["n"] == 48:
                return [], False
            return [], True

        rc_part = run_live(live_ledger, live_out, token_fn=token_ok, browse_fn=browse_47_ok_1_fail)
        after_part = open(live_out, "rb").read()
        led_part = json.load(open(live_ledger, encoding="utf-8"))
        check("d1_partial_fail_nonzero", rc_part != 0, "rc=%s" % rc_part)
        check("d1_partial_fail_boxes_unchanged", after_part == before == sentinel, "bytes changed")
        check("d1_partial_fail_ledger_48", led_part[day]["boxes_search"] == 51, str(led_part[day]))
        check("d1_partial_fail_47_plus_1", state["n"] == 48, str(state["n"]))

        atomic_write_json(live_ledger, {day: {"search": 20, "boxes_search": 3}})
        with open(live_out, "wb") as fh:
            fh.write(sentinel)

        def browse_all_ok(token, q, filt, sort, guard):
            guard.before_send()
            return [], True

        rc_ok = run_live(live_ledger, live_out, token_fn=token_ok, browse_fn=browse_all_ok)
        built_live = json.load(open(live_out, encoding="utf-8"))
        led_ok = json.load(open(live_ledger, encoding="utf-8"))
        check("d1_all_ok_zero", rc_ok == 0, "rc=%s" % rc_ok)
        check("d1_all_ok_wrote_schema", built_live.get("schema") == 4, str(built_live.get("schema")))
        check("d1_all_ok_ledger_48", led_ok[day]["boxes_search"] == 51, str(led_ok[day]))

    total = passed + len(failed)
    print("%d/%d pass" % (passed, total))
    for name, detail in failed:
        print("FAIL:", name, detail)
    return 0 if not failed else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--mock-dir", default="")
    ap.add_argument("--ledger", default="")
    ap.add_argument("--out", default="")
    args = ap.parse_args()
    if args.self_test:
        return run_self_test()
    if args.mock_dir:
        if not args.out:
            log("--mock-dir requires --out")
            return 2
        return run_mock(args.mock_dir, args.out)
    if args.ledger:
        if not args.out:
            log("--ledger requires --out")
            return 2
        return run_live(args.ledger, args.out)
    log("use --self-test | --mock-dir DIR --out PATH | --ledger PATH --out PATH")
    return 2


if __name__ == "__main__":
    sys.exit(main())
