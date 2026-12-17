#!/usr/bin/env python3
"""Build products.json for a newsletter spec from three sources and report every disagreement.

Order of sources (decided with the user):
  1. Merchant Center (mc.json, saved by Claude from the mc-mcp product_view query)
  2. Product feed XML (URL from the Merchant Center data source)
  3. The live product page on proteinmax.gr (final check: what the customer sees)

Usage:
  python3 fetch_data.py <spec.json> --mc mc.json --feed-url <url> [--out products.json] [--report data_check.md]
  The feed URL can also come from the environment variable PROTEINMAX_FEED_URL.
  Without Merchant Center access, pass --no-mc instead of --mc: the report then says clearly that
  Merchant Center was NOT checked (only feed + site).

Exit codes: 0 = all sources agree, 2 = disagreements found (products.json is still written,
but the newsletter must not be rendered until the user decides), 1 = error.
"""
import argparse, json, re, sys, os, time, urllib.request, html
import xml.etree.ElementTree as ET

UA = {"User-Agent": "Mozilla/5.0 (Macintosh) proteinmax-nsl-creator"}
G = "{http://base.google.com/ns/1.0}"


def ids_from_spec(spec):
    ids = []
    def add(x):
        x = x.strip()
        if x and x not in ids:
            ids.append(x)
    def walk(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k in ("id", "price_id", "img_id") and isinstance(v, str):
                    add(v)
                elif k in ("images", "save_vs") and isinstance(v, list):
                    for x in v:
                        add(x)
                elif k == "items" and isinstance(v, list):
                    for it in v:
                        add(it) if isinstance(it, str) else walk(it)
                else:
                    walk(v)
        elif isinstance(o, list):
            for x in o:
                walk(x)
        elif isinstance(o, str):
            for m in re.finditer(r"\{\{(?:price|old):([^}]+)\}\}", o):
                add(m.group(1))
            for m in re.finditer(r"\{\{save:([^}|]+)\|([^}]+)\}\}", o):
                add(m.group(1))
                for x in m.group(2).split(","):
                    add(x)
            m = re.match(r"^products?:(.+)$", o)
            if m:
                for x in m.group(1).split(","):
                    add(x)
    walk(spec)
    return ids


def money(v):
    if v is None or v == "":
        return None
    m = re.search(r"[\d.,]+", str(v))
    return round(float(m.group(0).replace(",", ".")), 2) if m else None


def avail(v):
    v = (v or "").lower().replace("_", "").replace(" ", "")
    if "instock" in v:
        return "in_stock"
    if "outofstock" in v:
        return "out_of_stock"
    if "preorder" in v or "backorder" in v:
        return "preorder"
    return v or None


def get(url, timeout=60):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def read_feed(url, ids, cache):
    data = get(url, timeout=180)
    with open(cache, "wb") as f:
        f.write(data)
    want = set(ids)
    out = {}
    for _, el in ET.iterparse(cache, events=("end",)):
        if el.tag != "item":
            continue
        pid = (el.findtext(G + "id") or "").strip()
        if pid in want:
            out[pid] = {
                "title": (el.findtext(G + "title") or "").strip(),
                "link": (el.findtext(G + "link") or "").strip(),
                "image_link": (el.findtext(G + "image_link") or "").strip(),
                "price": money(el.findtext(G + "price")),
                "sale_price": money(el.findtext(G + "sale_price")),
                "availability": avail(el.findtext(G + "availability")),
                "brand": (el.findtext(G + "brand") or "").strip(),
                "item_group_id": (el.findtext(G + "item_group_id") or "").strip(),
            }
        el.clear()
    return out


def page_text(h, block_id):
    """Plain text of a product-page tab (CS-Cart: id="content_description", id="content_features")."""
    m = re.search(r'id="%s"(.*?)(?=id="content_[a-z_]+"|<footer|$)' % block_id, h, re.S)
    if not m:
        return ""
    body = m.group(1)
    body = body[body.find(">") + 1:] if ">" in body else body  # rest of the opening tag
    t = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", body, flags=re.S)
    t = re.sub(r"<br\s*/?>|</p>|</li>|</tr>|</h\d>", "\n", t)
    t = re.sub(r"<[^>]+>", " ", t)
    t = re.sub(r"<[a-zA-Z/][^>]*$", " ", t)  # tag cut at the end of the block
    t = html.unescape(t)
    t = re.sub(r"[ \t\xa0]+", " ", t)
    t = re.sub(r"\n\s*\n+", "\n", t)
    return t.strip()


def read_site(link):
    """Return {sku: {price, availability, pid}}, page title and the page content (description + features)."""
    h = get(link).decode("utf-8", "ignore")
    offers = {}
    name = None
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', h, re.S):
        try:
            d = json.loads(m.group(1))
        except Exception:
            continue
        if "Product" not in str(d.get("@type")):
            continue
        name = d.get("name") or name
        stack = list(d.get("offers") or [])
        while stack:
            o = stack.pop()
            if isinstance(o, dict) and o.get("offers"):
                stack.extend(o["offers"])
            elif isinstance(o, dict) and o.get("sku"):
                vid = re.search(r"variation_id=(\d+)", o.get("url", ""))
                offers[o["sku"]] = {"price": money(o.get("price")), "availability": avail(o.get("availability")), "pid": vid.group(1) if vid else None}
    # simple (non-variation) products: SKU + price from the page itself
    if not offers:
        code = re.search(r'id="product_code_(\d+)"[^>]*>([^<]+)<', h)
        pr = re.search(r'id="sec_discounted_price_\d+"[^>]*>([\d.,]+)<', h)
        st = re.search(r'id="in_stock_info_\d+"[^>]*>\s*([^<]+)<', h)
        if code:
            offers[code.group(2).strip()] = {"price": money(pr.group(1)) if pr else None, "availability": "in_stock" if st and "Απόθεμα" in st.group(1) and "Εκτός" not in st.group(1) else avail(st.group(1) if st else ""), "pid": code.group(1)}
    content = {"description": page_text(h, "content_description"), "features": page_text(h, "content_features")}
    # product photo gallery, in the order the page shows it (1 = main photo, 2 = second photo, ...)
    gallery = []
    g = h.find("ty-product-img")
    if g >= 0:
        for u in re.findall(r'href="(https://www\.proteinmax\.gr/images/detailed/[^"]+\.(?:webp|jpe?g|png))"', h[g:g + 20000]):
            if u not in gallery:
                gallery.append(u)
    return {"name": html.unescape(name) if name else None, "offers": offers, "content": content, "gallery": gallery}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec")
    ap.add_argument("--mc", help="JSON with the mc-mcp product_view rows")
    ap.add_argument("--no-mc", action="store_true", help="no Merchant Center access: check feed + site only")
    ap.add_argument("--feed-url", default=os.environ.get("PROTEINMAX_FEED_URL"))
    ap.add_argument("--out")
    ap.add_argument("--report")
    a = ap.parse_args()
    ws = os.path.dirname(os.path.abspath(a.spec))
    out = a.out or os.path.join(ws, "products.json")
    rep = a.report or os.path.join(ws, "data_check.md")
    spec = json.load(open(a.spec, encoding="utf-8"))
    ids = ids_from_spec(spec)
    if not ids:
        print("Δεν βρέθηκαν κωδικοί προϊόντων στο spec", file=sys.stderr)
        return 1

    if not a.feed_url:
        print("Λείπει το URL του feed: δώσε --feed-url ή PROTEINMAX_FEED_URL (fetch_uri του data source στο Merchant Center 437007201)", file=sys.stderr)
        return 1
    if not a.mc and not a.no_mc:
        print("Λείπει το --mc (δεδομένα Merchant Center). Αν δεν υπάρχει πρόσβαση στο Merchant Center, δώσε ρητά --no-mc.", file=sys.stderr)
        return 1
    rows = []
    if a.mc:
        mc_raw = json.load(open(a.mc, encoding="utf-8"))
        rows = mc_raw.get("rows", mc_raw) if isinstance(mc_raw, dict) else mc_raw
    mc = {}
    for r in rows:
        pv = r.get("product_view", r)
        oid = pv.get("offer_id")
        if oid:
            amt = (pv.get("price") or {}).get("amount_micros")
            mc[oid] = {"price": round(int(amt) / 1e6, 2) if amt else None, "availability": avail(pv.get("availability")), "status": pv.get("aggregated_reporting_context_status"), "title": pv.get("title")}

    feed = read_feed(a.feed_url, ids, os.path.join(ws, "feed_cache.xml"))

    site_pages = {}
    products, problems, warnings = {}, [], []
    for pid in ids:
        f, m = feed.get(pid), mc.get(pid)
        if not f:
            problems.append(f"{pid}: δεν υπάρχει στο feed")
            continue
        if not m and not a.no_mc:
            problems.append(f"{pid}: δεν βρέθηκε στο Merchant Center")
        base_link = f["link"].split("?")[0]
        if base_link not in site_pages:
            try:
                site_pages[base_link] = read_site(base_link)
                time.sleep(0.5)
            except Exception as e:
                site_pages[base_link] = {"error": str(e), "offers": {}}
        sp = site_pages[base_link]
        s = sp["offers"].get(pid)
        if sp.get("error"):
            problems.append(f"{pid}: η σελίδα του site δεν άνοιξε ({sp['error']})")
        elif not s:
            problems.append(f"{pid}: ο κωδικός δεν βρέθηκε στη σελίδα {base_link}")

        feed_eff = f["sale_price"] if f["sale_price"] and f["sale_price"] < (f["price"] or 1e9) else f["price"]
        if s and s["price"] is not None and feed_eff is not None and abs(s["price"] - feed_eff) > 0.005:
            problems.append(f"{pid}: τιμή site {s['price']:.2f} ≠ feed {feed_eff:.2f}")
        if m and m["price"] is not None and feed_eff is not None and abs(m["price"] - feed_eff) > 0.005 and abs(m["price"] - (f["price"] or 0)) > 0.005:
            problems.append(f"{pid}: τιμή Merchant Center {m['price']:.2f} ≠ feed {feed_eff:.2f} (το MC μπορεί να μην έχει ενημερωθεί ακόμα)")
        for src, v in (("feed", f["availability"]), ("site", s and s["availability"]), ("Merchant Center", m and m["availability"])):
            if v and v != "in_stock":
                problems.append(f"{pid}: διαθεσιμότητα στο {src} = {v}")
        if m and m["status"] and m["status"] != "ELIGIBLE":
            warnings.append(f"{pid}: κατάσταση στο Merchant Center = {m['status']}")

        products[pid] = {
            "id": pid,
            "name": (sp.get("name") or re.sub(r"\s+-\s+Γεύση.*$", "", f["title"])).strip(),
            "feed_title": f["title"],
            "brand": f["brand"],
            "price": f["price"],
            "sale": feed_eff if feed_eff != f["price"] else None,
            "link": base_link,
            "feed_link": f["link"],
            "image": f["image_link"],
            "pid": s["pid"] if s else None,
            "sources": {"mc": m, "feed": {k: f[k] for k in ("price", "sale_price", "availability")}, "site": s},
            "content_file": None,
            "gallery": sp.get("gallery") or [],
        }
        # product content ALWAYS from the site page: saved per product for writing and checking texts
        c = sp.get("content") or {}
        if c.get("description") or c.get("features"):
            cdir = os.path.join(ws, "content"); os.makedirs(cdir, exist_ok=True)
            cf = os.path.join(cdir, pid + ".md")
            with open(cf, "w", encoding="utf-8") as fh:
                fh.write(f"# {products[pid]['name']} ({pid})\n\nΠηγή: {base_link}\nΛήψη: {time.strftime('%d/%m/%Y %H:%M')}\n\n## Περιγραφή\n\n{c.get('description','')}\n\n## Χαρακτηριστικά\n\n{c.get('features','')}\n")
            products[pid]["content_file"] = cf
        else:
            warnings.append(f"{pid}: δεν βρέθηκε περιγραφή στη σελίδα του site, τα κείμενα για αυτό δεν μπορούν να ελεγχθούν")

    # keep cutout paths from a previous prepare_images.py run
    if os.path.exists(out):
        old = json.load(open(out, encoding="utf-8"))
        for k, v in products.items():
            if old.get(k, {}).get("cutout") and old[k].get("image") == v["image"]:
                v["cutout"] = old[k]["cutout"]
    json.dump(products, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    lines = [f"# Έλεγχος δεδομένων προϊόντων ({time.strftime('%d/%m/%Y %H:%M')})", "",
             "| Κωδικός | Προϊόν | MC τιμή | Feed τιμή | Site τιμή | Διαθεσιμότητα (MC / feed / site) | MC κατάσταση |",
             "|---|---|---|---|---|---|---|"]
    for pid, p in products.items():
        src = p["sources"]
        fmt = lambda v: f"{v:.2f}" if isinstance(v, (int, float)) else "-"
        fe = src["feed"]
        feed_txt = fmt(fe["price"]) + (f" → {fmt(fe['sale_price'])}" if fe.get("sale_price") else "")
        lines.append(f"| {pid} | {p['name']} | {fmt((src['mc'] or {}).get('price'))} | {feed_txt} | {fmt((src['site'] or {}).get('price'))} | {(src['mc'] or {}).get('availability','-')} / {fe['availability']} / {(src['site'] or {}).get('availability','-')} | {(src['mc'] or {}).get('status','-')} |")
    lines += ["", "## Διαφωνίες (σταματάμε μέχρι να αποφασίσει ο χρήστης)", ""] + ([f"- {x}" for x in problems] or ["- Καμία"])
    if a.no_mc:
        warnings.insert(0, "Το Merchant Center ΔΕΝ ελέγχθηκε (χωρίς πρόσβαση): οι τιμές και η διαθεσιμότητα ελέγχθηκαν μόνο σε feed και site.")
    lines += ["", "## Προειδοποιήσεις", ""] + ([f"- {x}" for x in warnings] or ["- Καμία"])
    open(rep, "w", encoding="utf-8").write("\n".join(lines) + "\n")
    print(json.dumps({"products": len(products), "problems": len(problems), "warnings": len(warnings), "report": rep, "out": out}, ensure_ascii=False))
    return 2 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
