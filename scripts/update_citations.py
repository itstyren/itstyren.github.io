#!/usr/bin/env python3
"""Update src/data/citations.json from the public Google Scholar profile.

Reads the Scholar user id from src/data/profile.yaml (`scholar_id`) and matches
Scholar's paper titles to the entries in src/data/papers.bib. An entry can name
its Scholar paper explicitly with `scholar_id = {<the part after the colon in
citation_for_view>}` if its title differs too much to match.

Google Scholar blocks requests from cloud servers (GitHub Actions gets 403), so
this runs weekly on Tianyu's own machine via scripts/update_citations_local.sh and
a systemd user timer (see README). If Scholar cannot be read, the previous numbers
are kept and the script exits 0, so the site never loses data.

Standard library only:  python3 scripts/update_citations.py
"""
from __future__ import annotations

import datetime as dt
import html
import json
import re
import sys
import unicodedata
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROFILE = ROOT / "src/data/profile.yaml"
BIB = ROOT / "src/data/papers.bib"
OUT = ROOT / "src/data/citations.json"

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")


def warn(msg: str) -> None:
    print(f"warning: {msg}", file=sys.stderr)


def scholar_user() -> str:
    m = re.search(r"^scholar_id:\s*[\"']?([\w-]+)", PROFILE.read_text(encoding="utf-8"), re.M)
    if not m:
        sys.exit("profile.yaml has no scholar_id")
    return m.group(1)


def bib_entries() -> list[tuple[str, str, str | None]]:
    """(key, title, scholar_id) for every entry in papers.bib."""
    text = BIB.read_text(encoding="utf-8")
    out = []
    for m in re.finditer(r"^@\w+\s*\{\s*([^,\s]+)\s*,", text, re.M):
        key, start = m.group(1), m.end()
        nxt = re.search(r"^@\w+\s*\{", text[start:], re.M)
        body = text[start: start + nxt.start()] if nxt else text[start:]
        t = re.search(r"^\s*title\s*=\s*\{(.*)\},?\s*$", body, re.M)
        s = re.search(r"^\s*scholar_id\s*=\s*\{([^}]*)\}", body, re.M)
        if t:
            out.append((key, t.group(1), s.group(1).strip() if s else None))
    return out


def norm(title: str) -> str:
    t = unicodedata.normalize("NFKD", html.unescape(title))
    t = "".join(c for c in t if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]", "", t.lower())


def fetch_profile(user: str) -> str:
    url = f"https://scholar.google.com/citations?user={user}&hl=en&cstart=0&pagesize=100&sortby=pubdate"
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en"})
    with urllib.request.urlopen(req, timeout=30) as r:
        page = r.read().decode("utf-8", "replace")
    if "gsc_rsb_std" not in page:
        raise RuntimeError("Scholar returned a page without citation data (probably a CAPTCHA)")
    return page


def parse_profile(page: str) -> dict:
    stats = [int(x) for x in re.findall(r'class="gsc_rsb_std">(\d+)<', page)]
    if len(stats) < 3:
        raise RuntimeError("could not read the citation table")
    papers = []
    for row in re.findall(r'<tr class="gsc_a_tr">(.*?)</tr>', page, re.S):
        t = re.search(r'citation_for_view=[\w-]+:([\w-]+)"[^>]*class="gsc_a_at">(.*?)</a>', row, re.S)
        c = re.search(r'class="gsc_a_ac[^"]*">(\d*)</a>', row)
        if t:
            papers.append({"id": t.group(1), "title": html.unescape(re.sub(r"<[^>]+>", "", t.group(2))),
                           "cites": int(c.group(1)) if c and c.group(1) else 0})
    return {"total": stats[0], "h_index": stats[2], "papers": papers}


def main() -> int:
    user = scholar_user()
    try:
        prof = parse_profile(fetch_profile(user))
    except Exception as e:  # network error, CAPTCHA, layout change
        warn(f"Google Scholar could not be read, keeping the previous citation counts ({e})")
        return 0

    by_id = {p["id"]: p for p in prof["papers"]}
    by_title = {norm(p["title"]): p for p in prof["papers"]}
    counts: dict[str, int] = {}
    for key, title, sid in bib_entries():
        p = by_id.get(sid) if sid else None
        n = norm(title)
        if p is None:
            p = by_title.get(n)
        if p is None:  # small differences (subtitle, punctuation): compare the first 60 characters
            p = next((q for t, q in by_title.items() if t[:60] == n[:60]), None)
        if p is None:
            warn(f"no Google Scholar match for {key}; add scholar_id = {{...}} to it in papers.bib")
            continue
        counts[key] = p["cites"]

    new = {"total": prof["total"], "h_index": prof["h_index"], "papers": dict(sorted(counts.items()))}
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    if all(old.get(k) == v for k, v in new.items()):
        print("Citation counts unchanged.")
        return 0
    OUT.write_text(json.dumps({"updated": dt.date.today().isoformat(), **new}, indent=2) + "\n", encoding="utf-8")
    print(f"Updated: {new['total']} citations, h-index {new['h_index']}, {len(counts)} papers matched.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
