#!/usr/bin/env python3
"""Check that product facts written in the spec come from the product's own page on proteinmax.gr.

Content for a product is ALWAYS taken from its site page (saved by fetch_data.py in
<workspace>/content/<ID>.md). This script finds every figure with a unit in the texts tied to a
product (card short/sub/tag/kicker/bullets/body, hero subtitle/badge) and checks that the same
figure appears on that product's page. Words without figures ("χωρίς ζάχαρη") cannot be checked
automatically: they are listed so Claude reads the content file and confirms them.

Usage: python3 check_content.py <spec.json> [--products products.json]
Exit 2 when a figure is not found on the page.
"""
import argparse, json, os, re, sys, unicodedata

UNIT = r"(?:kg|gr|g|mg|mcg|μg|ml|lt|l|iu|IU|kcal|%|μερίδες|μερίδα|κάψουλες|caps|softgels|ταμπλέτες|tabs|servings)"
FIG = re.compile(r"(\d+(?:[.,]\d+)?)\s*(" + UNIT + r")\b", re.I)
SKIP_KEYS = {"id", "type", "name", "link", "alt", "save_vs", "save_as", "images", "image", "price_id", "img_id", "bg", "accent", "icon", "height", "card_height", "btn", "cta"}


def norm(t):
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return t.replace(",", ".").replace("γρ", "gr")


def figures(text):
    out = []
    for n, u in FIG.findall(text or ""):
        u = u.lower()
        u = {"gr": "g", "μg": "mcg", "servings": "μεριδ", "μερίδες": "μεριδ", "μερίδα": "μεριδ", "caps": "καψουλ", "κάψουλες": "καψουλ"}.get(u, u)
        out.append((n.replace(",", "."), u))
    return out


def on_page(fig, page):
    n, u = fig
    # same quantity in another unit: 2kg = 2000gr, 500gr = 0.5kg
    if u == "kg" and _on_page((str(int(round(float(n) * 1000))), "g"), page):
        return True
    if u == "g" and float(n) >= 100 and _on_page((("%g" % (float(n) / 1000)), "kg"), page):
        return True
    return _on_page(fig, page)


def _on_page(fig, page):
    n, u = fig
    num = re.escape(n).replace(r"\.", r"[.,]")
    if u == "g":
        pat = num + r"\s*(?:g|gr|γρ|γραμμ)"
    elif u == "μεριδ":
        pat = num + r"\s*(?:μεριδ|servings|δοσ)"
    elif u == "καψουλ":
        pat = num + r"\s*(?:καψουλ|caps|softgel)"
    else:
        pat = num + r"\s*" + re.escape(u)
    return re.search(pat, page, re.I) is not None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec")
    ap.add_argument("--products")
    a = ap.parse_args()
    ws = os.path.dirname(os.path.abspath(a.spec))
    spec = json.load(open(a.spec, encoding="utf-8"))
    products = json.load(open(a.products or os.path.join(ws, "products.json"), encoding="utf-8"))

    def page(pid):
        p = products.get(pid) or {}
        f = p.get("content_file")
        txt = open(f, encoding="utf-8").read() if f and os.path.exists(f) else ""
        return norm(txt + "\n" + (p.get("name") or "") + "\n" + (p.get("feed_title") or ""))

    missing, to_read = [], []

    def check(pid, where, text):
        if not isinstance(text, str) or not text.strip():
            return
        text = re.sub(r"\{\{[^}]+\}\}", "", text)
        pg = page(pid)
        if not pg.strip():
            missing.append(f"{pid} ({where}): δεν υπάρχει περιεχόμενο site για έλεγχο: «{text}»")
            return
        for fig in figures(text):
            if not on_page(fig, pg):
                missing.append(f"{pid} ({where}): το «{fig[0]} {fig[1]}» δεν βρέθηκε στη σελίδα του προϊόντος. Κείμενο: «{text}»")
        if not figures(text) and where not in ("short", "tag", "badge", "kicker"):
            to_read.append(f"{pid} ({where}): «{text}»")

    def item_texts(pid, o):
        for k, v in o.items():
            if k in SKIP_KEYS:
                continue
            if isinstance(v, list):
                for x in v:
                    check(pid, k, x)
            else:
                check(pid, k, v)

    for b in spec.get("blocks", []):
        t = b.get("type")
        if t == "wide_card":
            item_texts(b["id"], b)
        elif t == "grid":
            for it in b.get("items", []):
                if isinstance(it, dict):
                    item_texts(it["id"], it)
        elif t == "hero_product" and b.get("images"):
            for k in ("subtitle", "badge", "price_note"):
                check(b["images"][0], k, b.get(k))

    print(json.dumps({"figures_not_on_site": missing, "claims_to_confirm_by_reading": to_read}, ensure_ascii=False, indent=1))
    return 2 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
