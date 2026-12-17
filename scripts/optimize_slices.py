#!/usr/bin/env python3
"""Compress the lossless slices from render.js and write the upload package.

For every slice it tries JPEG (progressive, several qualities, 4:2:0 and 4:4:4) and PNG with a
reduced palette, and keeps the SMALLEST file whose quality stays above the threshold
(PSNR vs the lossless original). Lossless PNG is the fallback, so quality never drops below the bar.

Usage: python3 optimize_slices.py <outDir>/<CODE>_raw [--keep-raw]
Writes next to the raw folder:
  <CODE>_slices/          slices to upload to Omnisend (header/footer left out: they already exist there)
  <CODE>_links.csv        file, link, alt, size, width in the email (600px)
  <CODE>_preview.html     the email at 600px, with subject and preheader (uses the fixed parts too)
  <CODE>_report.md        weight per slice, totals, budget warnings
"""
import argparse, csv, html, io, json, os, shutil, sys
import numpy as np
from PIL import Image

PSNR_JPEG = 37.0      # dB, photo-like content
PSNR_PNG8 = 39.0      # dB, flat graphics with text
SLICE_BUDGET = 100 * 1024
TOTAL_BUDGET = 400 * 1024


def psnr(a, b):
    a = np.asarray(a, dtype=np.float32); b = np.asarray(b, dtype=np.float32)
    mse = float(np.mean((a - b) ** 2))
    return 99.0 if mse == 0 else 10 * np.log10(255.0 ** 2 / mse)


def candidates(im):
    for q in (70, 76, 82, 88):
        for sub in (2, 0):
            b = io.BytesIO(); im.save(b, "JPEG", quality=q, optimize=True, progressive=True, subsampling=sub)
            dec = Image.open(io.BytesIO(b.getvalue())).convert("RGB")
            yield ("jpg", f"jpeg q{q} {'4:2:0' if sub == 2 else '4:4:4'}", b.getvalue(), psnr(im, dec), PSNR_JPEG)
    for n in (32, 64, 128, 256):
        p = im.quantize(colors=n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        b = io.BytesIO(); p.save(b, "PNG", optimize=True)
        yield ("png", f"png {n} χρώματα", b.getvalue(), psnr(im, p.convert("RGB")), PSNR_PNG8)
    b = io.BytesIO(); im.save(b, "PNG", optimize=True)
    yield ("png", "png lossless", b.getvalue(), 99.0, 0)


def best(im):
    ok = [c for c in candidates(im) if c[3] >= c[4]]
    return min(ok, key=lambda c: len(c[2]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("raw")
    ap.add_argument("--keep-raw", action="store_true")
    a = ap.parse_args()
    raw = os.path.abspath(a.raw)
    man = json.load(open(os.path.join(raw, "manifest.json"), encoding="utf-8"))
    code, meta = man["code"], man["meta"]
    out = os.path.dirname(raw)
    sdir = os.path.join(out, code + "_slices"); fdir = os.path.join(out, code + "_preview_files")
    for d in (sdir, fdir):
        shutil.rmtree(d, ignore_errors=True); os.makedirs(d)

    rows, report, up_total, up_raw = [], [], 0, 0
    for s in man["slices"]:
        im = Image.open(os.path.join(raw, s["file"])).convert("RGB")
        ext, how, data, q, _ = best(im)
        name = os.path.splitext(s["file"])[0] + "." + ext
        dst = os.path.join(fdir if s["fixed"] else sdir, name)
        open(dst, "wb").write(data)
        s["final"] = os.path.relpath(dst, out)
        s["bytes"] = len(data); s["format"] = how; s["psnr"] = round(q, 1)
        if not s["fixed"]:
            up_total += len(data); up_raw += os.path.getsize(os.path.join(raw, s["file"]))
            rows.append(s)
            flag = " ⚠️ πάνω από 100 KB" if len(data) > SLICE_BUDGET else ""
            report.append(f"| {name} | {s['w']}×{s['h']} | {len(data)/1024:.0f} KB | {how} | {q:.1f} dB | {'ναι' if s['link'] else 'όχι'}{flag} |")

    with open(os.path.join(out, code + "_links.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, quoting=csv.QUOTE_ALL)
        w.writerow(["σειρά", "αρχείο", "ενότητα", "πλάτος_στο_email_px", "ύψος_στο_email_px", "link", "alt", "μέγεθος_KB"])
        for i, s in enumerate(rows, 1):
            w.writerow([i, os.path.basename(s["final"]), s["section"], round(s["w"] * 0.75), round(s["h"] * 0.75), s["link"], s["alt"], round(s["bytes"] / 1024)])

    # preview html: group slices that share a row (same y and h)
    groups = {}
    for s in man["slices"]:
        groups.setdefault((s["y"], s["h"]), []).append(s)
    trs = []
    for key in sorted(groups):
        cells = []
        for s in sorted(groups[key], key=lambda x: x["x"]):
            w600 = round(s["w"] * 0.75)
            img = f'<img src="{html.escape(s["final"])}" width="{w600}" alt="{html.escape(s["alt"] or "")}" style="display:block;border:0">'
            cells.append(f'<td width="{w600}" style="padding:0">' + (f'<a href="{html.escape(s["link"])}">{img}</a>' if s["link"] else img) + "</td>")
        trs.append(f'<tr><td style="padding:0"><table cellpadding="0" cellspacing="0" border="0" width="600"><tr>{"".join(cells)}</tr></table></td></tr>')
    note = f"<br><b>Σημείωση:</b> {html.escape(meta.get('note'))}" if meta.get("note") else ""
    page = f"""<!doctype html><html lang="el"><meta charset="utf-8"><title>{html.escape(meta.get('title', code))}</title>
<body style="margin:0;background:#e9e9e9;font-family:Arial,sans-serif">
<div style="max-width:600px;margin:20px auto;background:#fff;padding:12px 16px;font-size:13px;line-height:1.5;color:#262626">
<b>Θέμα:</b> {html.escape(meta['subject'])}<br><b>Preheader:</b> {html.escape(meta['preheader'])}<br><b>Από:</b> PM | Proteinmax &lt;info@proteinmax.gr&gt;{note}<br>
<b>Για ανέβασμα:</b> {len(rows)} κομμάτια, {up_total/1024:.0f} KB (header, μενού και footer υπάρχουν ήδη στο Omnisend)</div>
<table align="center" cellpadding="0" cellspacing="0" border="0" width="600" style="background:#fff">{''.join(trs)}
<tr><td style="padding:16px;text-align:center;font-size:11px;color:#262626">[Εδώ μπαίνουν τα native blocks του Omnisend: social, στοιχεία επικοινωνίας, απεγγραφή]</td></tr></table></body></html>"""
    open(os.path.join(out, code + "_preview.html"), "w", encoding="utf-8").write(page)

    warn = []
    if up_total > TOTAL_BUDGET:
        warn.append(f"Σύνολο {up_total/1024:.0f} KB, πάνω από το όριο των {TOTAL_BUDGET//1024} KB. Λιγότερα ή μικρότερα προϊόντα/banners.")
    big = [r for r in rows if r["bytes"] > SLICE_BUDGET]
    if big:
        warn.append(f"{len(big)} κομμάτια πάνω από 100 KB: " + ", ".join(os.path.basename(r['final']) for r in big))
    md = [f"# {code}: βάρος slices", "",
          f"- Για ανέβασμα: **{len(rows)} κομμάτια, {up_total/1024:.0f} KB** (χωρίς συμπίεση θα ήταν {up_raw/1024:.0f} KB)",
          f"- Header, μενού, footer: δεν εξάγονται για ανέβασμα (υπάρχουν στο Omnisend), μόνο για την προεπισκόπηση",
          f"- Ποιότητα: κάθε κομμάτι κρατά PSNR ≥ {PSNR_JPEG:.0f} dB (JPEG) ή ≥ {PSNR_PNG8:.0f} dB (PNG με παλέτα) σε σχέση με το αρχικό", "",
          "## Προειδοποιήσεις", ""] + ([f"- {w}" for w in warn] or ["- Καμία"]) + ["",
          "| Αρχείο | Διαστάσεις (800px σχέδιο) | Μέγεθος | Μορφή | Ποιότητα | Link |", "|---|---|---|---|---|---|"] + report
    open(os.path.join(out, code + "_report.md"), "w", encoding="utf-8").write("\n".join(md) + "\n")
    if not a.keep_raw:
        shutil.rmtree(raw)
    print(json.dumps({"upload_slices": len(rows), "upload_kb": round(up_total / 1024), "uncompressed_kb": round(up_raw / 1024), "warnings": warn}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
