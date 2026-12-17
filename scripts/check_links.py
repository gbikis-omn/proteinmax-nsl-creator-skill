#!/usr/bin/env python3
"""Open every link of the newsletter and check the UTM tags.

Usage: python3 check_links.py <outDir>/<CODE>_links.csv
Checks: HTTP 200 after redirects, utm_source=newsletter, utm_medium=email, utm_campaign present,
no chatgpt.com anywhere, the page is not the 404 / "not found" page.
"""
import csv, json, sys, time, urllib.request
from urllib.parse import urlparse, parse_qs

UA = {"User-Agent": "Mozilla/5.0 (Macintosh) proteinmax-nsl-creator"}


def main():
    path = sys.argv[1]
    rows = list(csv.DictReader(open(path, encoding="utf-8-sig")))
    seen, bad, ok = {}, [], 0
    for r in rows:
        url = r["link"]
        if not url:
            continue
        if url in seen:
            continue
        q = parse_qs(urlparse(url).query)
        probs = []
        if q.get("utm_source") != ["newsletter"]: probs.append("utm_source δεν είναι newsletter")
        if q.get("utm_medium") != ["email"]: probs.append("utm_medium δεν είναι email")
        if not q.get("utm_campaign"): probs.append("λείπει utm_campaign")
        if "chatgpt" in url.lower(): probs.append("περιέχει chatgpt")
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as resp:
                body = resp.read(400000).decode("utf-8", "ignore")
                if resp.status != 200: probs.append(f"HTTP {resp.status}")
                if "Η σελίδα δεν βρέθηκε" in body or "page not found" in body.lower(): probs.append("σελίδα 404")
        except Exception as e:
            probs.append(f"δεν άνοιξε: {e}")
        seen[url] = probs
        if probs: bad.append({"link": url, "file": r["αρχείο"], "problems": probs})
        else: ok += 1
        time.sleep(0.3)
    print(json.dumps({"links_checked": len(seen), "ok": ok, "problems": bad}, ensure_ascii=False, indent=1))
    return 2 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
