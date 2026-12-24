#!/usr/bin/env python3
"""EPIC-BOXES-PROBE-R1 read-only sealed booster-box probe.

Standard library only. Browse calls are capped at MAX_CALLS = 10 and never retried.
Filter rules follow CURRENT_EPIC/EPIC_BOXES_PROBE_R1/box_filter_reference.py.
"""
from __future__ import annotations

import argparse
import base64
import datetime
import hashlib
import json
import os
import re
import statistics
import sys
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import zoneinfo

MAX_CALLS = 10
DAY_CAP = 3450
MIN_REMAINING = 200
SET_ORDER = ("OP01", "OP05", "OP09", "EB01", "PRB01")
SETS = {
    "OP01": ("op", 1, ["romance dawn"], "one piece op01 booster box"),
    "OP05": ("op", 5, ["awakening"], "one piece op05 booster box"),
    "OP09": ("op", 9, ["emperors"], "one piece op09 booster box"),
    "EB01": ("eb", 1, ["memorial"], "one piece eb01 booster box"),
    "PRB01": ("prb", 1, ["the best", "premium booster"], "one piece prb01 booster box"),
}
TOKEN_URL = "https://api.ebay.com/identity/v1/oauth2/token"
SEARCH_URL = "https://api.ebay.com/buy/browse/v1/item_summary/search"
OAUTH_SCOPE = "https://api.ebay.com/oauth/api_scope"
MARKETPLACE = "EBAY_US"
ENDUSERCTX = "contextualLocation=country%3DUS%2Czip%3D94103"
DEFAULT_LEDGER = os.path.join("pipeline_state", "live", "ws", "ebay", "api", "ebay_day_ledger.json")
PUBLIC_ITEM_FIELDS = (
    "itemId", "legacyItemId", "title", "price", "currentBidPrice", "shippingOptions",
    "buyingOptions", "itemEndDate", "bidCount", "image", "thumbnailImages",
    "itemLocation", "condition", "itemWebUrl", "categories",
)
PT = zoneinfo.ZoneInfo("America/Los_Angeles")

NEG = [
    (r"\b(japanese|japan|jp|jpn|jap)\b", "lang_jp"),
    (r"\b(korean|korea)\b", "lang_kr"),
    (r"\b(chinese|china|simplified|traditional)\b", "lang_cn"),
    (r"[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]", "lang_cjk_chars"),
    (r"\b(french|german|spanish|italian|asia|asian)\b", "lang_other"),
    (r"\b(empty|box only|no packs|opened|open box|damaged box|resealed)\b", "empty_or_opened"),
    (r"\b(acrylic|protector|display case|hard case|magnetic)\b", "accessory"),
    (r"\bsleeved\b|\bblister\b|\bpack of\b|\bloose packs?\b|\bsingle pack\b", "pack"),
    (r"\bdouble pack\b|\bdp-?\d+\b", "double_pack"),
    (r"\bcases?\b|\bcarton\b|\b\d+\s*x?\s*boxes\b|\blot of \d+\b|\bbox lot\b", "case_or_lot"),
    (r"\b(psa|bgs|cgc|sgc|beckett|graded)\b", "graded_or_single"),
    (r"\bstarter\b|\bst-?\d{2}\b|\bdeck\b", "starter"),
    (r"\b(repack|mystery|custom|proxy|oripa)\b", "repack_custom"),
    (r"\b(pre-?order|presale|pre sale)\b", "preorder"),
    (r"\b(read description|please read)\b", "suspicious"),
]
NEG_EXTRA = [
    (r"\bstand\b|\bstorage box\b|\bbox protector\b", "accessory"),
    (r"\bwith (?:a )?(?:promo|bonus)\b|\bbonus\b|\s\+\s|\bbundle\b", "bundle"),
    (r"\b(used|damaged|torn|crushed)\b", "damaged_or_used"),
]
BOX_WORD = re.compile(r"\bbooster box\b|\bbox\b|\bbooster display\b", re.I)


def now_pt():
    return datetime.datetime.now(PT)


def pt_day():
    return now_pt().strftime("%Y-%m-%d")


def redact(text):
    s = "" if text is None else str(text)
    for key in ("EBAY_CLIENT_ID", "EBAY_CLIENT_SECRET"):
        val = os.environ.get(key) or ""
        if val:
            s = s.replace(val, "[REDACTED]")
    s = re.sub(r"(?i)(Bearer\s+)\S+", r"\1[REDACTED]", s)
    s = re.sub(r"(?i)(Basic\s+)\S+", r"\1[REDACTED]", s)
    s = re.sub(r"(?i)(Authorization:\s*)\S+", r"\1[REDACTED]", s)
    return s


def log(msg, fh=None):
    line = redact(msg)
    print(line)
    if fh is not None:
        fh.write(line + "\n")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def norm(t):
    return unicodedata.normalize("NFKC", t or "").lower()


def codes_in(t):
    out = set()
    for m in re.finditer(r"\b(op|eb|prb|st)\s*-?\s*(\d{1,2})(?!\d)", t):
        out.add((m.group(1), int(m.group(2))))
    return out


def check_title(code, title):
    t = norm(title)
    pre, num, names, _q = SETS[code]
    found = codes_in(t)
    name_hit = any(n in t for n in names)
    want = {(pre, num)}
    if not (found & want) and not (name_hit and not found):
        return False, "set_code_mismatch"
    others = {c for c in found if c not in want and c[0] != "st"}
    if others:
        return False, "multi_set"
    if code == "PRB01" and re.search(r"\bvol\.?\s*2\b", t):
        return False, "set_code_mismatch"
    is_box = bool(re.search(r"\bbox\b", t))
    if not is_box and re.search(r"\bpacks?\b", t):
        return False, "pack"
    m = re.search(r"\b(\d+)\s*x?\s*(packs?|boosters)\b(?!\s*box)", t)
    if m and int(m.group(1)) < 20 and not re.search(r"\bbooster box\b", t):
        return False, "pack"
    for rx, why in NEG:
        if re.search(rx, t):
            return False, why
    if not BOX_WORD.search(t):
        return False, "no_box_word"
    if not re.search(r"\b(one piece|optcg|opcg)\b", t):
        return False, "not_one_piece"
    for rx, why in NEG_EXTRA:
        if re.search(rx, t):
            return False, why
    return True, "ok"


def _money(x):
    try:
        return float((x or {}).get("value"))
    except (TypeError, ValueError, AttributeError):
        return None


def shipping_of(it):
    so = it.get("shippingOptions") or []
    if not so or not isinstance(so[0], dict):
        return None, False
    first = so[0]
    v = _money(first.get("shippingCost"))
    if v is None:
        return None, False
    return v, True


def price_of(it, side):
    if side == "AUCTION" and it.get("currentBidPrice"):
        return _money(it.get("currentBidPrice"))
    return _money(it.get("price"))


def has_image(it):
    if (it.get("image") or {}).get("imageUrl"):
        return True
    return any((t or {}).get("imageUrl") for t in (it.get("thumbnailImages") or []))


def op01_variant(code, title):
    if code != "OP01":
        return None
    t = norm(title)
    b = bool(re.search(r"\bblue\s*bottom\b", t))
    w = bool(re.search(r"\bwhite\s*bottom\b", t))
    if b and not w:
        return "blue_bottom"
    if w and not b:
        return "white_bottom"
    return "unspecified"


def evaluate(code, it, side):
    ok, why = check_title(code, it.get("title") or "")
    opts = it.get("buyingOptions") or []
    if ok:
        if side == "BIN" and "FIXED_PRICE" not in opts:
            ok, why = False, "not_fixed_price"
        elif side == "AUCTION" and "AUCTION" not in opts:
            ok, why = False, "not_auction"
    price = price_of(it, side)
    cur = (it.get("currentBidPrice") if side == "AUCTION" and it.get("currentBidPrice") else it.get("price")) or {}
    if ok and cur.get("currency") not in (None, "USD"):
        ok, why = False, "currency_not_usd"
    loc = (it.get("itemLocation") or {}).get("country")
    if ok and loc not in (None, "US"):
        ok, why = False, "location_not_us"
    if ok and price is None:
        ok, why = False, "no_price"
    ship, known = shipping_of(it)
    total = round(price + ship, 2) if (price is not None and known) else None
    return {
        "ok": ok, "reason": why, "price": price, "ship": ship, "ship_known": known, "total": total,
        "has_image": has_image(it), "variant": op01_variant(code, it.get("title") or ""),
        "end": it.get("itemEndDate"), "bidCount": it.get("bidCount"),
        "title": it.get("title") or "", "url": it.get("itemWebUrl") or "",
        "itemId": it.get("itemId"),
    }


def rank_bin(rows):
    known = sorted([r for r in rows if r["total"] is not None], key=lambda r: (r["total"], r["price"]))
    unknown = sorted([r for r in rows if r["total"] is None], key=lambda r: (r["price"] if r["price"] is not None else 1e18))
    return known + unknown


def rank_auction(rows):
    return sorted(rows, key=lambda r: (r.get("end") is None, r.get("end") or ""))


def query_plan():
    plan = []
    for code in SET_ORDER:
        q = SETS[code][3]
        plan.append({
            "id": "%s_BIN" % code, "set": code, "side": "BIN", "q": q,
            "filter": "itemLocationCountry:US,priceCurrency:USD,buyingOptions:{FIXED_PRICE}",
            "limit": 50, "sort": "price",
        })
        plan.append({
            "id": "%s_AUCTION" % code, "set": code, "side": "AUCTION", "q": q,
            "filter": "itemLocationCountry:US,priceCurrency:USD,buyingOptions:{AUCTION}",
            "limit": 50, "sort": "endingSoonest",
        })
    return plan


def empty_side():
    return {
        "raw_count": 0, "deduped_count": 0, "valid_count": 0,
        "valid_unknown_ship": 0, "valid_no_image": 0,
        "rejection_counts": {}, "rejection_samples": {},
        "price_min": None, "price_median": None, "price_max": None,
        "variants": {}, "top5": [], "samples": [],
    }


def empty_sets():
    return {code: {"BIN": empty_side(), "AUCTION": empty_side()} for code in SET_ORDER}


def public_item(it):
    out = {k: it.get(k) for k in PUBLIC_ITEM_FIELDS if k in it}
    seller = it.get("seller") or {}
    if isinstance(seller, dict):
        kept = {k: seller.get(k) for k in ("username", "feedbackPercentage", "feedbackScore") if k in seller}
        if kept:
            out["seller"] = kept
    return out


def top_row(row, side):
    ship = row["ship"] if row["ship_known"] else "unknown"
    base = {
        "price": row["price"], "ship": ship, "ship_known": row["ship_known"],
        "has_image": row["has_image"], "title": row["title"], "url": row["url"],
        "itemId": row["itemId"],
    }
    if side == "BIN":
        base["total"] = row["total"]
        if row.get("variant"):
            base["variant"] = row["variant"]
    else:
        base["bidCount"] = row.get("bidCount")
        base["end"] = row.get("end")
    return base


def process_side(code, side, items):
    raw_count = len(items)
    seen = set()
    deduped = []
    for it in items:
        iid = it.get("itemId") or it.get("legacyItemId") or json.dumps(it, sort_keys=True)
        if iid in seen:
            continue
        seen.add(iid)
        deduped.append(it)
    accepted = []
    rejection_counts = {}
    rejection_samples = {}
    variants = {"blue_bottom": 0, "white_bottom": 0, "unspecified": 0} if code == "OP01" else {}
    unknown_ship = 0
    no_image = 0
    for it in deduped:
        row = evaluate(code, it, side)
        if row["ok"]:
            accepted.append(row)
            if not row["ship_known"]:
                unknown_ship += 1
            if not row["has_image"]:
                no_image += 1
            if code == "OP01" and row["variant"]:
                variants[row["variant"]] = variants.get(row["variant"], 0) + 1
        else:
            rejection_counts[row["reason"]] = rejection_counts.get(row["reason"], 0) + 1
            rejection_samples.setdefault(row["reason"], [])
            if len(rejection_samples[row["reason"]]) < 3:
                rejection_samples[row["reason"]].append(row["title"])
    ranked = rank_bin(accepted) if side == "BIN" else rank_auction(accepted)
    landed = [r["total"] for r in ranked if r["total"] is not None]
    block = empty_side()
    block.update({
        "raw_count": raw_count,
        "deduped_count": len(deduped),
        "valid_count": len(accepted),
        "valid_unknown_ship": unknown_ship,
        "valid_no_image": no_image,
        "rejection_counts": rejection_counts,
        "rejection_samples": rejection_samples,
        "price_min": min(landed) if landed else None,
        "price_median": statistics.median(landed) if landed else None,
        "price_max": max(landed) if landed else None,
        "variants": variants,
        "top5": [top_row(r, side) for r in ranked[:5]],
        "samples": [top_row(r, side) for r in ranked],
    })
    return block


def read_ledger(path):
    info = {
        "ledger_path": path, "pt_day": pt_day(), "day_cap": DAY_CAP,
        "used": None, "remaining": None, "kinds": {}, "ok": False,
        "reason": "", "sha256_before": None, "sha256_after": None, "readable": False,
    }
    corrupt_flag = path + ".corrupt_active"
    if os.path.exists(corrupt_flag):
        info["reason"] = "ledger corrupt_active marker present"
        if os.path.isfile(path):
            info["sha256_before"] = sha256_file(path)
            info["sha256_after"] = info["sha256_before"]
        return info
    if not os.path.isfile(path):
        info["reason"] = "ledger missing"
        return info
    try:
        info["sha256_before"] = sha256_file(path)
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        info["sha256_after"] = sha256_file(path)
        info["readable"] = True
    except (OSError, ValueError, json.JSONDecodeError) as e:
        info["reason"] = "ledger unreadable or corrupt: %s" % type(e).__name__
        if os.path.isfile(path):
            try:
                info["sha256_before"] = info["sha256_before"] or sha256_file(path)
                info["sha256_after"] = sha256_file(path)
            except OSError:
                pass
        return info
    if not isinstance(data, dict):
        info["reason"] = "ledger root is not an object"
        return info
    day = info["pt_day"]
    kinds = data.get(day) or {}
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
    info.update({"used": used, "remaining": remaining, "kinds": clean})
    if remaining < MIN_REMAINING:
        info["reason"] = "remaining %d < %d" % (remaining, MIN_REMAINING)
        return info
    info["ok"] = True
    info["reason"] = "remaining %d >= %d" % (remaining, MIN_REMAINING)
    return info


class CallGuard:
    def __init__(self):
        self.calls = 0

    def before_send(self):
        if self.calls >= MAX_CALLS:
            raise RuntimeError("Browse call refused: already at MAX_CALLS=%d" % MAX_CALLS)
        self.calls += 1
        return self.calls


def http_json(method, url, headers, body=None, timeout=30):
    data = None if body is None else body
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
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
    try:
        parsed = json.loads(text) if text else {}
    except ValueError:
        parsed = {"_non_json": True, "text": text[:500]}
    return parsed, status, None


def fetch_token(logfh):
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
        log("oauth error: %s" % err, logfh)
        return None, err
    if status != 200 or not isinstance(parsed, dict) or not parsed.get("access_token"):
        msg = "oauth status %s" % status
        log(msg, logfh)
        return None, msg
    return parsed.get("access_token"), None


def browse_search(token, spec, guard, logfh):
    guard.before_send()
    params = {
        "q": spec["q"],
        "filter": spec["filter"],
        "limit": str(spec["limit"]),
        "sort": spec["sort"],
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
        log("browse error %s: %s" % (spec["id"], err), logfh)
        return {"status": 0, "error": err, "total": 0, "itemSummaries": []}
    items = []
    total = 0
    if isinstance(parsed, dict):
        items = parsed.get("itemSummaries") or []
        total = parsed.get("total") or len(items)
        if not isinstance(items, list):
            items = []
    if status != 200:
        log("browse status %s for %s" % (status, spec["id"]), logfh)
    return {"status": status, "error": None if status == 200 else "http_%s" % status,
            "total": total, "itemSummaries": items, "params": params}


def write_outputs(out_dir, summary_md, results, raw, log_lines=None):
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "summary.md"), "w", encoding="utf-8") as fh:
        fh.write(summary_md)
    with open(os.path.join(out_dir, "results.json"), "w", encoding="utf-8") as fh:
        json.dump(results, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    with open(os.path.join(out_dir, "raw_sanitized.json"), "w", encoding="utf-8") as fh:
        json.dump(raw, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    if log_lines is not None:
        with open(os.path.join(out_dir, "run.log"), "w", encoding="utf-8") as fh:
            fh.write("".join(redact(x) if x.endswith("\n") else redact(x) + "\n" for x in log_lines))


def render_summary(results):
    lines = []
    lines.append("# boxes-probe-ro summary")
    lines.append("")
    lines.append("- generated_at: %s" % results.get("generated_at"))
    lines.append("- mode: %s" % results.get("mode"))
    lines.append("- outcome: %s" % results.get("outcome"))
    lines.append("- skip_reason: %s" % (results.get("skip_reason") or ""))
    led = results.get("ledger") or {}
    lines.append("- ledger_ok: %s" % led.get("ok"))
    lines.append("- ledger_reason: %s" % led.get("reason"))
    lines.append("- ledger_sha256_before: %s" % led.get("sha256_before"))
    lines.append("- ledger_sha256_after: %s" % led.get("sha256_after"))
    lines.append("- api_calls: %s" % results.get("api_calls"))
    lines.append("- max_calls: %s" % results.get("max_calls"))
    lines.append("")
    lines.append("## Query plan")
    lines.append("")
    lines.append("| id | q | filter | limit | sort | status | returned |")
    lines.append("|---|---|---|---|---|---|---|")
    for p in results.get("plan") or []:
        lines.append("| %s | %s | %s | %s | %s | %s | %s |" % (
            p.get("id"), p.get("q"), p.get("filter"), p.get("limit"), p.get("sort"),
            p.get("status", ""), p.get("returned", "")))
    lines.append("")
    lines.append("## Set overview")
    lines.append("")
    lines.append("| set | BIN valid | AUCTION valid | BIN unknown ship | BIN no image |")
    lines.append("|---|---|---|---|---|")
    sets = results.get("sets") or {}
    for code in SET_ORDER:
        b = (sets.get(code) or {}).get("BIN") or {}
        a = (sets.get(code) or {}).get("AUCTION") or {}
        lines.append("| %s | %s | %s | %s | %s |" % (
            code, b.get("valid_count"), a.get("valid_count"),
            b.get("valid_unknown_ship"), b.get("valid_no_image")))
    lines.append("")
    for code in SET_ORDER:
        for side in ("BIN", "AUCTION"):
            block = ((sets.get(code) or {}).get(side) or {})
            lines.append("## %s %s" % (code, side))
            lines.append("")
            lines.append("- raw: %s  deduped: %s  valid: %s  unknown_ship: %s  no_image: %s" % (
                block.get("raw_count"), block.get("deduped_count"), block.get("valid_count"),
                block.get("valid_unknown_ship"), block.get("valid_no_image")))
            if side == "BIN":
                lines.append("- landed min/median/max: %s / %s / %s" % (
                    block.get("price_min"), block.get("price_median"), block.get("price_max")))
            if code == "OP01":
                lines.append("- OP01 variants: %s" % json.dumps(block.get("variants") or {}, ensure_ascii=False))
            lines.append("- rejection_counts: %s" % json.dumps(block.get("rejection_counts") or {}, ensure_ascii=False))
            lines.append("")
            lines.append("Top 5:")
            lines.append("")
            if side == "BIN":
                lines.append("| price | ship | total | variant | image | title | url |")
                lines.append("|---|---|---|---|---|---|---|")
                for r in block.get("top5") or []:
                    lines.append("| %s | %s | %s | %s | %s | %s | %s |" % (
                        r.get("price"), r.get("ship"), r.get("total"), r.get("variant") or "",
                        r.get("has_image"), (r.get("title") or "").replace("|", "/"), r.get("url")))
            else:
                lines.append("| bid | ship | bids | end | image | title | url |")
                lines.append("|---|---|---|---|---|---|---|")
                for r in block.get("top5") or []:
                    lines.append("| %s | %s | %s | %s | %s | %s | %s |" % (
                        r.get("price"), r.get("ship"), r.get("bidCount"), r.get("end"),
                        r.get("has_image"), (r.get("title") or "").replace("|", "/"), r.get("url")))
            lines.append("")
            samples = block.get("rejection_samples") or {}
            if samples:
                lines.append("Rejection samples:")
                for reason, titles in samples.items():
                    for t in titles[:3]:
                        lines.append("- %s: %s" % (reason, t))
                lines.append("")
    if results.get("errors"):
        lines.append("## Errors")
        lines.append("")
        for e in results["errors"]:
            lines.append("- %s" % redact(e))
        lines.append("")
    return "\n".join(lines) + "\n"


def assemble_results(mode, outcome, skip_reason, api_calls, ledger, plan, sets, errors):
    return {
        "generated_at": now_pt().isoformat(timespec="seconds"),
        "mode": mode,
        "outcome": outcome,
        "skip_reason": skip_reason or "",
        "api_calls": int(api_calls),
        "max_calls": MAX_CALLS,
        "ledger": ledger,
        "plan": plan,
        "sets": sets,
        "errors": [redact(e) for e in (errors or [])],
    }


def run_from_responses(mode, responses, plan, ledger, api_calls, outcome, skip_reason, errors):
    sets = empty_sets()
    raw = {"queries": []}
    plan_out = []
    for spec in plan:
        key = spec["id"]
        resp = responses.get(key) or {"status": None, "total": 0, "itemSummaries": [], "params": {
            "q": spec["q"], "filter": spec["filter"], "limit": spec["limit"], "sort": spec["sort"],
        }}
        items = resp.get("itemSummaries") or []
        sets[spec["set"]][spec["side"]] = process_side(spec["set"], spec["side"], items)
        row = dict(spec)
        row["status"] = resp.get("status")
        row["returned"] = len(items)
        plan_out.append(row)
        raw["queries"].append({
            "id": spec["id"],
            "params": resp.get("params") or {
                "q": spec["q"], "filter": spec["filter"], "limit": spec["limit"], "sort": spec["sort"],
            },
            "status": resp.get("status"),
            "total": resp.get("total"),
            "itemSummaries": [public_item(it) for it in items if isinstance(it, dict)],
        })
    results = assemble_results(mode, outcome, skip_reason, api_calls, ledger, plan_out, sets, errors)
    return results, raw


def load_mock(mock_dir):
    responses = {}
    for spec in query_plan():
        path = os.path.join(mock_dir, "%s_%s.json" % (spec["set"], spec["side"]))
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        items = data.get("itemSummaries") or []
        responses[spec["id"]] = {
            "status": 200, "total": data.get("total", len(items)),
            "itemSummaries": items,
            "params": {"q": spec["q"], "filter": spec["filter"], "limit": spec["limit"], "sort": spec["sort"]},
        }
    return responses


def skip_closed(out_dir, ledger, reason, logfh):
    plan = query_plan()
    sets = empty_sets()
    results = assemble_results("live", "SKIPPED", reason, 0, ledger, plan, sets, [])
    raw = {"queries": []}
    write_outputs(out_dir, render_summary(results), results, raw)
    log("SKIPPED: %s" % reason, logfh)
    return 0


def run_live(out_dir, ledger_path):
    os.makedirs(out_dir, exist_ok=True)
    log_path = os.path.join(out_dir, "run.log")
    logfh = open(log_path, "w", encoding="utf-8")
    try:
        ledger = read_ledger(ledger_path)
        if ledger.get("sha256_before") and os.path.isfile(ledger_path):
            ledger["sha256_after"] = sha256_file(ledger_path)
        if not ledger.get("ok"):
            return skip_closed(out_dir, ledger, ledger.get("reason") or "ledger check failed", logfh)
        token, err = fetch_token(logfh)
        if not token:
            plan = query_plan()
            results = assemble_results("live", "FAILED", "", 0, ledger, plan, empty_sets(), [err or "oauth failed"])
            write_outputs(out_dir, render_summary(results), results, {"queries": []})
            log("FAILED oauth", logfh)
            return 1
        guard = CallGuard()
        responses = {}
        errors = []
        for spec in query_plan():
            try:
                responses[spec["id"]] = browse_search(token, spec, guard, logfh)
            except RuntimeError as e:
                errors.append(str(e))
                log(str(e), logfh)
                break
            if responses[spec["id"]].get("error"):
                errors.append("%s: %s" % (spec["id"], responses[spec["id"]]["error"]))
        if os.path.isfile(ledger_path):
            ledger["sha256_after"] = sha256_file(ledger_path)
        outcome = "COMPLETED" if not errors else "COMPLETED_WITH_ERRORS"
        results, raw = run_from_responses("live", responses, query_plan(), ledger, guard.calls, outcome, "", errors)
        write_outputs(out_dir, render_summary(results), results, raw)
        log("api_calls=%d" % guard.calls, logfh)
        return 0
    finally:
        logfh.close()


def run_mock(mock_dir, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    responses = load_mock(mock_dir)
    ledger = {"ok": True, "reason": "mock replay, ledger not used", "sha256_before": None, "sha256_after": None}
    results, raw = run_from_responses("mock", responses, query_plan(), ledger, 0, "COMPLETED", "", [])
    write_outputs(out_dir, render_summary(results), results, raw)
    return 0


def _it(title, price="100.00", ship="5.00", opts=("FIXED_PRICE",), cur="USD", country="US", img=True,
        bid=None, end=None, ship_missing=False, ship_no_amount=False):
    it = {"itemId": "v1|1|0", "legacyItemId": "1", "title": title, "price": {"value": price, "currency": cur},
          "buyingOptions": list(opts), "itemLocation": {"country": country},
          "itemWebUrl": "https://www.ebay.com/itm/1"}
    if ship_missing:
        pass
    elif ship_no_amount:
        it["shippingOptions"] = [{"shippingCostType": "CALCULATED"}]
    else:
        it["shippingOptions"] = [{"shippingCostType": "FIXED", "shippingCost": {"value": ship, "currency": "USD"}}]
    if img:
        it["image"] = {"imageUrl": "https://i.ebayimg.com/images/g/x/s-l1600.jpg"}
    if bid is not None:
        it["currentBidPrice"] = {"value": bid, "currency": cur}
    if end:
        it["itemEndDate"] = end
    return it


CASES = [
    ("T01", "OP05", "BIN", _it("One Piece Card Game OP-05 Awakening of the New Era Booster Box English Sealed"), True, "ok", None),
    ("T02", "OP05", "BIN", _it("One Piece OP05 Booster Box Japanese"), False, "lang_jp", None),
    ("T03", "OP01", "BIN", _it("One Piece Romance Dawn OP-01 Booster Box Blue Bottom English"), True, "ok", ("variant", "blue_bottom")),
    ("T04", "OP01", "BIN", _it("One Piece OP-10 Royal Blood Booster Box English"), False, "set_code_mismatch", None),
    ("T05", "OP01", "BIN", _it("One Piece OP01 Booster Pack English"), False, "pack", None),
    ("T06", "OP01", "BIN", _it("One Piece OP-01 Romance Dawn Booster Box Empty Box No Packs"), False, "empty_or_opened", None),
    ("T07", "OP01", "BIN", _it("One Piece OP01 Booster Box Case 12 Boxes Sealed"), False, "case_or_lot", None),
    ("T08", "OP01", "BIN", _it("Acrylic Case for One Piece OP01 Booster Box"), False, "accessory", None),
    ("T09", "EB01", "BIN", _it("One Piece Card Game Extra Booster Memorial Collection EB-01 Booster Box English"), True, "ok", None),
    ("T10", "EB01", "BIN", _it("One Piece EB-01 Memorial Collection Booster Box Japanese"), False, "lang_jp", None),
    ("T11", "PRB01", "BIN", _it("One Piece Premium Booster The Best PRB-01 Booster Box English Sealed"), True, "ok", None),
    ("T12", "PRB01", "BIN", _it("One Piece Premium Booster The Best Vol.2 PRB-02 Booster Box English"), False, "set_code_mismatch", None),
    ("T13", "PRB01", "BIN", _it("One Piece Premium Booster The Best Vol. 2 Booster Box English"), False, "set_code_mismatch", None),
    ("T14", "OP09", "BIN", _it("One Piece OP09 Emperors in the New World Booster Box Sleeved"), False, "pack", None),
    ("T15", "OP09", "BIN", _it("One Piece OP-09 Booster Box English + OP-08 Booster Box"), False, "multi_set", None),
    ("T16", "OP09", "BIN", _it("One Piece OP09 Double Pack Set Vol. 4"), False, "pack", None),
    ("T17", "OP09", "BIN", _it("One Piece OP09 Emperors in the New World Booster Box 24 Packs English"), True, "ok", None),
    ("T18", "OP05", "BIN", _it("ワンピースカードゲーム OP-05 ブースターボックス"), False, "lang_cjk_chars", None),
    ("T19", "OP05", "BIN", _it("One Piece OP-05 Awakening of the New Era Booster Box Korean Ver"), False, "lang_kr", None),
    ("T20", "OP09", "BIN", _it("One Piece OP-09 Emperors in the New World Booster Box Chinese"), False, "lang_cn", None),
    ("T21", "OP05", "BIN", _it("One Piece OP05 Awakening Booster Box Blister Pack English"), False, "pack", None),
    ("T22", "OP05", "BIN", _it("One Piece OP-05 Booster Box PSA 10 English"), False, "graded_or_single", None),
    ("T23", "OP05", "BIN", _it("One Piece Card Game OP05 Starter Deck Box English"), False, "starter", None),
    ("T24", "OP09", "BIN", _it("One Piece OP09 Mystery Repack Booster Box"), False, "repack_custom", None),
    ("T25", "EB01", "BIN", _it("One Piece EB01 Memorial Collection Booster Box Sealed Case"), False, "case_or_lot", None),
    ("T26", "OP01", "BIN", _it("One Piece OP-01 Romance Dawn Booster Box White Bottom English"), True, "ok", ("variant", "white_bottom")),
    ("T27", "OP01", "BIN", _it("One Piece OP01 Romance Dawn Booster Box English"), True, "ok", ("variant", "unspecified")),
    ("T28", "OP05", "BIN", _it("One Piece OP05 Booster Box English", ship_missing=True), True, "ok", ("ship_known", False)),
    ("T29", "OP05", "BIN", _it("One Piece OP05 Booster Box English", ship_no_amount=True), True, "ok", ("ship_known", False)),
    ("T30", "OP05", "BIN", _it("One Piece OP05 Booster Box English", ship="0.00"), True, "ok", ("total", 100.0)),
    ("T31", "OP05", "BIN", _it("One Piece OP05 Booster Box English", opts=("AUCTION",)), False, "not_fixed_price", None),
    ("T32", "OP05", "AUCTION", _it("One Piece OP05 Booster Box English Sealed", opts=("AUCTION",), bid="12.50",
                                   end="2026-12-25T03:00:00.000Z"), True, "ok", ("price", 12.5)),
    ("T33", "OP05", "BIN", _it("One Piece OP05 Booster Box English", country="JP"), False, "location_not_us", None),
    ("T34", "OP05", "BIN", _it("One Piece OP05 Booster Box English Sealed", img=False), True, "ok", ("has_image", False)),
    ("T35", "OP05", "BIN", _it("One Piece OP-05 Awakening of the New Era Booster Box English", cur="CAD"), False, "currency_not_usd", None),
    ("T36", "OP05", "BIN", _it("Display Stand for One Piece OP05 Booster Box"), False, "accessory", None),
    ("T37", "OP05", "BIN", _it("Booster Box English Sealed"), False, "set_code_mismatch", None),
    ("T38", "OP 05", "BIN", _it("One Piece OP 05 Awakening of the New Era Booster Box English"), True, "ok", None),
]


def run_self_test():
    bad = 0
    total = 0
    for cid, code, side, it, exp_ok, exp_reason, extra in CASES:
        total += 1
        code = code.replace(" ", "")
        r = evaluate(code, it, side)
        good = (bool(r["ok"]) == exp_ok) and (exp_reason is None or r["reason"] == exp_reason)
        if good and extra:
            k, v = extra
            good = r.get(k) == v
        bad += not good
        print("%s %s %s ok=%s reason=%s %s" % (cid, code, side, r["ok"], r["reason"], "PASS" if good else "FAIL"))
    rows = [
        dict(id="a", price=90.0, total=None),
        dict(id="b", price=100.0, total=105.0),
        dict(id="c", price=95.0, total=110.0),
    ]
    order = [r["id"] for r in rank_bin(rows)]
    good = order == ["b", "c", "a"]
    total += 1
    bad += not good
    print("R01 rank_bin %s %s" % (order, "PASS" if good else "FAIL"))
    arows = [dict(id="x", end="2026-12-26T00:00:00Z"), dict(id="y", end=None), dict(id="z", end="2026-12-25T00:00:00Z")]
    order = [r["id"] for r in rank_auction(arows)]
    good = order == ["z", "x", "y"]
    total += 1
    bad += not good
    print("R02 rank_auction %s %s" % (order, "PASS" if good else "FAIL"))
    guard = CallGuard()
    refused = False
    try:
        for _ in range(MAX_CALLS):
            guard.before_send()
        guard.before_send()
    except RuntimeError:
        refused = True
    good = refused and guard.calls == MAX_CALLS
    total += 1
    bad += not good
    print("C11 eleventh browse call refused calls=%d %s" % (guard.calls, "PASS" if good else "FAIL"))
    passed = total - bad
    print("self-test: %d/%d pass" % (passed, total))
    return 0 if bad == 0 else 1


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--mock-dir")
    ap.add_argument("--out")
    ap.add_argument("--ledger", default=DEFAULT_LEDGER)
    args = ap.parse_args(argv)
    if args.self_test:
        return run_self_test()
    if not args.out:
        print("ERROR: --out is required unless --self-test")
        return 2
    if args.mock_dir:
        return run_mock(args.mock_dir, args.out)
    return run_live(args.out, args.ledger)


if __name__ == "__main__":
    sys.exit(main())
