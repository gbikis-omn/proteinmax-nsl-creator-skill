#!/usr/bin/env python3
"""Download product images (feed image_link) and cut them out from the white background,
and download site banners referenced in the spec (block type "banner" with "url").

Usage: python3 prepare_images.py <spec.json> [--products products.json]
Writes <workspace>/assets/cut/<ID>.png and <workspace>/assets/banners/<name>.png,
stores the cutout path in products.json and the banner "file" in the spec.
"""
import argparse, collections, io, json, os, sys, urllib.request
from PIL import Image, ImageFilter

UA = {"User-Agent": "Mozilla/5.0 (Macintosh) proteinmax-nsl-creator"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()


def cutout(im, thr=238):
    """Make near-white background transparent (flood fill from the borders), then crop."""
    im = im.convert("RGBA")
    w, h = im.size
    if im.getchannel("A").getextrema()[0] < 250:  # already transparent
        return im.crop(im.getbbox())
    px = im.load()
    seen = bytearray(w * h)
    q = collections.deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    mask = Image.new("L", (w, h), 255)
    mp = mask.load()
    while q:
        x, y = q.popleft()
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        r, g, b, _ = px[x, y]
        if not (r >= thr and g >= thr and b >= thr):
            continue
        mp[x, y] = 0
        if x > 0: q.append((x - 1, y))
        if x < w - 1: q.append((x + 1, y))
        if y > 0: q.append((x, y - 1))
        if y < h - 1: q.append((x, y + 1))
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))
    im.putalpha(mask)
    bb = mask.point(lambda v: 255 if v > 20 else 0).getbbox()
    return im.crop(bb) if bb else im


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec")
    ap.add_argument("--products")
    a = ap.parse_args()
    ws = os.path.dirname(os.path.abspath(a.spec))
    pp = a.products or os.path.join(ws, "products.json")
    products = json.load(open(pp, encoding="utf-8"))
    cut_dir = os.path.join(ws, "assets", "cut"); os.makedirs(cut_dir, exist_ok=True)
    done, failed = 0, []
    for pid, p in products.items():
        dst = os.path.join(cut_dir, pid + ".png")
        if p.get("cutout") == dst and os.path.exists(dst):
            continue
        try:
            im = Image.open(io.BytesIO(get(p["image"])))
            cutout(im).save(dst)
            p["cutout"] = dst
            done += 1
        except Exception as e:
            failed.append(f"{pid}: {e}")
    json.dump(products, open(pp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    spec = json.load(open(a.spec, encoding="utf-8"))
    # "photo": N on a card = the N-th photo of that product's gallery on the site (e.g. 2 = flavour photo)
    photos = 0
    for b in spec.get("blocks", []):
        items = b.get("items", []) if b.get("type") == "grid" else ([b] if b.get("type") == "wide_card" else [])
        for it in items:
            if not isinstance(it, dict) or not it.get("photo"):
                continue
            pid, n = it["id"], int(it["photo"])
            gal = (products.get(pid) or {}).get("gallery") or []
            if len(gal) < n:
                failed.append(f"{pid}: η σελίδα έχει {len(gal)} φωτογραφίες, ζητήθηκε η {n}η (ξανατρέξε fetch_data.py)")
                continue
            dst = os.path.join(cut_dir, f"{pid}_photo{n}.png")
            try:
                cutout(Image.open(io.BytesIO(get(gal[n - 1])))).save(dst)
                it["image"] = os.path.relpath(dst, ws)
                it["image_source"] = gal[n - 1]
                photos += 1
            except Exception as e:
                failed.append(f"{pid} photo {n}: {e}")
    ban_dir = os.path.join(ws, "assets", "banners"); os.makedirs(ban_dir, exist_ok=True)
    banners = 0
    for b in spec.get("blocks", []):
        if b.get("type") == "banner" and b.get("url"):
            name = os.path.splitext(os.path.basename(b["url"].split("?")[0]))[0] + ".png"
            dst = os.path.join(ban_dir, name)
            try:
                Image.open(io.BytesIO(get(b["url"]))).convert("RGB").save(dst)
                b["file"] = os.path.relpath(dst, ws)
                banners += 1
            except Exception as e:
                failed.append(f"banner {b['url']}: {e}")
    json.dump(spec, open(a.spec, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({"cutouts_new": done, "gallery_photos": photos, "banners": banners, "failed": failed}, ensure_ascii=False))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
