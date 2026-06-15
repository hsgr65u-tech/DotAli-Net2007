"""
Source Engine v2 — Multi-provider manga search & download
=========================================================
Primary  : MangaDex  (direct REST API, no key needed)
Secondary: Comick.io (free API, excellent manhwa/manhua coverage)
Backup   : Gallery-dl (supports 300+ sites, no keys needed)

Search is filtered to EXACT / near-exact title matches only.
Providers run in parallel via ThreadPoolExecutor.
"""

import base64
import concurrent.futures
import difflib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.parse

import requests

# ─── HEADERS ─────────────────────────────────────────────────────────────────

_UA = "Manga2Video/1.0 (https://github.com/manga2video)"
HEADERS_MD  = {"User-Agent": _UA, "Referer": "https://mangadex.org"}
HEADERS_CK  = {"User-Agent": _UA, "Referer": "https://comick.io",
               "Accept": "application/json"}
MANGADEX    = "https://api.mangadex.org"
COMICK_API  = "https://api.comick.fun"

# ─── SOURCES LIST ─────────────────────────────────────────────────────────────

SUPPORTED_SOURCES = [
    {"name": "MangaDex",    "url": "https://mangadex.org",
     "types": ["مانغا", "مانهوا", "مانها"], "method": "API مباشر (مجاني)"},
    {"name": "Comick.io",   "url": "https://comick.io",
     "types": ["مانغا", "مانهوا", "مانها"], "method": "API مجاني"},
    {"name": "MangaFire",   "url": "https://mangafire.to",
     "types": ["مانغا", "مانهوا", "مانها"], "method": "gallery-dl"},
    {"name": "MangaFox",    "url": "https://fanfox.net",
     "types": ["مانغا"],                    "method": "gallery-dl"},
    {"name": "MangaNelo",   "url": "https://manganelo.com",
     "types": ["مانغا", "مانهوا"],          "method": "gallery-dl"},
    {"name": "MangaPark",   "url": "https://mangapark.net",
     "types": ["مانغا", "مانهوا", "مانها"], "method": "gallery-dl"},
    {"name": "MangaReader", "url": "https://mangareader.to",
     "types": ["مانغا", "مانهوا", "مانها"], "method": "gallery-dl"},
    {"name": "Webtoon",     "url": "https://www.webtoons.com",
     "types": ["مانهوا"],                   "method": "gallery-dl"},
    {"name": "Asura Scans", "url": "https://asuracomic.net",
     "types": ["مانهوا"],                   "method": "gallery-dl"},
    {"name": "TcbScans",    "url": "https://tcbscans.me",
     "types": ["مانغا"],                    "method": "gallery-dl"},
    {"name": "RawKuma",     "url": "https://rawkuma.com",
     "types": ["مانغا RAW"],                "method": "gallery-dl"},
    {"name": "KomikCast",   "url": "https://komikcast.lol",
     "types": ["مانهوا", "مانها"],          "method": "gallery-dl"},
    {"name": "SenManga",    "url": "https://raw.senmanga.com",
     "types": ["مانغا RAW"],                "method": "gallery-dl"},
    {"name": "Hiperdex",    "url": "https://hiperdex.com",
     "types": ["مانهوا", "مانها"],          "method": "gallery-dl"},
    {"name": "DynastyScans","url": "https://dynasty-scans.com",
     "types": ["مانغا"],                    "method": "gallery-dl"},
]


# ─── SMART TITLE FILTER ───────────────────────────────────────────────────────

def _norm(s: str) -> str:
    """Normalise title: lowercase, strip punctuation/spaces."""
    return re.sub(r"[^\w\s]", "", s.lower()).strip()


def _title_score(query: str, candidate: str) -> float:
    q = _norm(query)
    c = _norm(candidate)
    if not q or not c:
        return 0.0
    if q == c:
        return 1.0
    # Starts-with match
    if c.startswith(q + " ") or c == q:
        return 0.95
    # Contains exact query word sequence
    if q in c:
        return 0.85
    # Fuzzy
    return difflib.SequenceMatcher(None, q, c).ratio()


def filter_exact_matches(query: str, results: list, threshold: float = 0.65) -> list:
    """Return only results whose title closely matches *query*."""
    scored = []
    for r in results:
        score = _title_score(query, r.get("title", ""))
        if score >= threshold:
            r = dict(r)
            r["_score"] = round(score, 3)
            scored.append(r)
    scored.sort(key=lambda x: x["_score"], reverse=True)
    return scored


def _dedup(results: list) -> list:
    """Remove duplicates by normalised title, prefer higher-scored sources."""
    seen: dict[str, bool] = {}
    out = []
    for r in results:
        key = re.sub(r"[^\w]", "", r.get("title", "").lower())
        if key not in seen:
            seen[key] = True
            out.append(r)
    return out


# ─── MANGADEX PROVIDER ────────────────────────────────────────────────────────

def _md_url(base: str, params: dict) -> str:
    parts = []
    for k, v in params.items():
        ek = urllib.parse.quote(str(k), safe="[]")
        if isinstance(v, list):
            for item in v:
                parts.append(f"{ek}={urllib.parse.quote(str(item), safe='')}")
        else:
            parts.append(f"{ek}={urllib.parse.quote(str(v), safe='')}")
    return f"{base}?{'&'.join(parts)}"


def _md_json(url: str, params: dict, retries: int = 3) -> dict:
    full = _md_url(url, params)
    for attempt in range(retries):
        try:
            r = requests.get(full, headers=HEADERS_MD, timeout=20)
            ct = r.headers.get("Content-Type", "")
            if "html" in ct or r.status_code in (429, 503):
                time.sleep(2 + attempt * 2)
                continue
            r.raise_for_status()
            return r.json()
        except Exception:
            time.sleep(1)
    return {}


def search_mangadex(title: str, limit: int = 20) -> list:
    try:
        url = _md_url(f"{MANGADEX}/manga", {
            "title": title, "limit": limit,
            "includes[]": "cover_art", "order[relevance]": "desc",
        })
        r = requests.get(url, headers=HEADERS_MD, timeout=15)
        r.raise_for_status()
        results = []
        for m in r.json().get("data", []):
            mid = m["id"]
            attrs = m["attributes"]
            t = attrs.get("title", {})
            name = (t.get("en") or t.get("ja-ro") or t.get("ja")
                    or next(iter(t.values()), "?"))
            cover = ""
            for rel in m.get("relationships", []):
                if rel["type"] == "cover_art":
                    fn = rel.get("attributes", {}).get("fileName", "")
                    if fn:
                        cover = (f"https://uploads.mangadex.org/covers"
                                 f"/{mid}/{fn}.256.jpg")
                    break
            lang = attrs.get("originalLanguage", "")
            typ = {"ja": "مانغا", "ko": "مانهوا",
                   "zh": "مانها", "zh-hk": "مانها"}.get(lang, "مانغا")
            results.append({
                "title": name,
                "url": f"https://mangadex.org/manga/{mid}",
                "manga_id": mid,
                "source": "MangaDex",
                "type": typ,
                "cover": cover,
                "status": attrs.get("status", ""),
            })
        return results
    except Exception:
        return []


def get_chapters_mangadex(manga_id: str) -> list:
    chapters, offset, seen = [], 0, set()
    while True:
        data = _md_json(f"{MANGADEX}/manga/{manga_id}/feed", {
            "limit": 100, "offset": offset,
            "order[chapter]": "asc",
            "includes[]": "scanlation_group",
        })
        if not data:
            break
        batch = data.get("data", [])
        if not batch:
            break
        for ch in batch:
            attrs = ch.get("attributes", {})
            num = attrs.get("chapter") or "?"
            if num in seen:
                continue
            seen.add(num)
            chapters.append({
                "chapter_num": num,
                "url": f"https://mangadex.org/chapter/{ch['id']}",
                "chapter_id": ch["id"],
                "title": attrs.get("title") or f"الفصل {num}",
                "lang": attrs.get("translatedLanguage", "en"),
                "pages": attrs.get("pages", 0),
            })
        offset += 100
        if offset >= data.get("total", 0):
            break
        time.sleep(0.2)
    return chapters


def download_mangadex_chapter(chapter_id: str) -> list:
    try:
        r = requests.get(f"{MANGADEX}/at-home/server/{chapter_id}",
                         headers=HEADERS_MD, timeout=15)
        r.raise_for_status()
        data = r.json()
        base_url = data["baseUrl"]
        ch = data["chapter"]
        images_b64 = []
        for page in ch.get("data", []):
            img_url = f"{base_url}/data/{ch['hash']}/{page}"
            try:
                img_r = requests.get(img_url, headers=HEADERS_MD, timeout=30)
                img_r.raise_for_status()
                images_b64.append(base64.b64encode(img_r.content).decode())
                time.sleep(0.08)
            except Exception:
                continue
        return images_b64
    except Exception:
        return []


# ─── COMICK.IO PROVIDER ────────────────────────────────────────────────────────

def search_comick(title: str, limit: int = 10) -> list:
    try:
        r = requests.get(
            f"{COMICK_API}/v1.0/search",
            params={"q": title, "limit": limit, "type": "comic"},
            headers=HEADERS_CK,
            timeout=15,
        )
        r.raise_for_status()
        results = []
        for m in r.json():
            slug = m.get("slug", "")
            hid  = m.get("hid", slug)
            name = m.get("title", "") or slug
            if not name:
                continue
            cover = m.get("cover_url", "") or ""
            if cover and not cover.startswith("http"):
                cover = f"https://meo.comick.pictures/{cover}"
            country = m.get("country", "jp")
            typ = {"jp": "مانغا", "kr": "مانهوا",
                   "cn": "مانها"}.get(country, "مانغا")
            results.append({
                "title": name,
                "url": f"https://comick.io/comic/{slug}",
                "manga_id": hid,
                "source": "Comick.io",
                "type": typ,
                "cover": cover,
                "status": str(m.get("status", "")),
                "_slug": slug,
            })
        return results
    except Exception:
        return []


def get_chapters_comick(slug: str) -> list:
    """Fetch chapters from Comick.io — resolves slug → hid first."""
    try:
        # Resolve slug to hid
        r = requests.get(f"{COMICK_API}/comic/{slug}",
                         headers=HEADERS_CK, timeout=15)
        r.raise_for_status()
        d = r.json()
        hid = (d.get("comic", {}) or {}).get("hid") or d.get("hid", slug)
    except Exception:
        hid = slug

    chapters: list = []
    page = 1
    seen: set = set()
    while True:
        try:
            r = requests.get(
                f"{COMICK_API}/comic/{hid}/chapters",
                params={"lang": "en", "limit": 300, "page": page},
                headers=HEADERS_CK,
                timeout=20,
            )
            r.raise_for_status()
            data = r.json()
            batch = data.get("chapters", [])
            if not batch:
                break
            for ch in batch:
                num = str(ch.get("chap") or "?")
                if num in seen:
                    continue
                seen.add(num)
                ch_hid = ch.get("hid", "")
                chapters.append({
                    "chapter_num": num,
                    "url": (f"https://comick.io/comic/{slug}"
                            f"/{ch_hid}-chapter-{num}-en"),
                    "chapter_id": ch_hid,
                    "title": ch.get("title") or f"الفصل {num}",
                    "lang": ch.get("lang", "en"),
                    "pages": ch.get("page_count", 0),
                })
            if len(batch) < 300:
                break
            page += 1
            time.sleep(0.1)
        except Exception:
            break

    chapters.sort(key=lambda c: (
        float(c["chapter_num"]) if re.match(r"^\d+(\.\d+)?$",
              c["chapter_num"]) else 999999
    ))
    return chapters


def download_comick_chapter(chapter_hid: str) -> list:
    try:
        r = requests.get(f"{COMICK_API}/chapter/{chapter_hid}",
                         headers=HEADERS_CK, timeout=20)
        r.raise_for_status()
        data = r.json()
        ch_data = data.get("chapter", {})
        images_b64 = []
        for img in ch_data.get("images", []):
            img_url = img.get("url", "")
            if not img_url:
                continue
            try:
                img_r = requests.get(img_url,
                                     headers=HEADERS_CK, timeout=30)
                img_r.raise_for_status()
                images_b64.append(base64.b64encode(img_r.content).decode())
                time.sleep(0.05)
            except Exception:
                continue
        return images_b64
    except Exception:
        return []


# ─── GALLERY-DL FALLBACK ───────────────────────────────────────────────────────

def get_chapters_gallerydl(url: str) -> list:
    try:
        result = subprocess.run(
            ["gallery-dl", "--get-urls", url],
            capture_output=True, text=True, timeout=30,
        )
        chapters = []
        for i, u in enumerate(result.stdout.splitlines()[:300]):
            if "chapter" in u.lower() or "/ch" in u.lower():
                chapters.append({"chapter_num": str(i + 1), "url": u})
        return chapters
    except Exception as e:
        return [{"error": str(e)}]


def download_chapter_gallerydl(url: str) -> list:
    tmp = tempfile.mkdtemp()
    try:
        subprocess.run(
            ["gallery-dl", "-D", tmp, url],
            capture_output=True, text=True, timeout=180, check=True,
        )
        images_b64 = []
        for root, _, files in os.walk(tmp):
            for f in sorted(files):
                if f.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
                    with open(os.path.join(root, f), "rb") as fh:
                        images_b64.append(
                            base64.b64encode(fh.read()).decode()
                        )
        return images_b64
    except Exception:
        return []
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ─── UNIFIED API ──────────────────────────────────────────────────────────────

def search_all(title: str) -> list:
    """Parallel multi-source search → filter to near-exact matches → dedup."""
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        fut_md = ex.submit(search_mangadex, title, 20)
        fut_ck = ex.submit(search_comick, title, 10)
        try:
            md = fut_md.result(timeout=20)
        except Exception:
            md = []
        try:
            ck = fut_ck.result(timeout=20)
        except Exception:
            ck = []

    merged = md + ck
    filtered = filter_exact_matches(title, merged, threshold=0.65)
    deduped  = _dedup(filtered)

    if not deduped:
        q = urllib.parse.quote(title)
        deduped = [
            {"title": f"{title} — MangaDex",
             "url": f"https://mangadex.org/search?q={q}",
             "source": "MangaDex", "type": "مانغا", "cover": ""},
            {"title": f"{title} — Comick.io",
             "url": f"https://comick.io/search?q={q}",
             "source": "Comick.io", "type": "مانغا", "cover": ""},
        ]
    return deduped


def get_chapters(url: str) -> list:
    """Get chapters — auto-detects source, falls back to gallery-dl."""
    # MangaDex
    md = re.search(r"mangadex\.org/(?:manga|title)/([0-9a-f-]{36})", url)
    if md:
        return get_chapters_mangadex(md.group(1))

    # Comick.io
    ck = re.search(r"comick\.io/comic/([^/?#]+)", url)
    if ck:
        return get_chapters_comick(ck.group(1))

    # gallery-dl fallback
    return get_chapters_gallerydl(url)


def download_images(url: str) -> list:
    """Download chapter images — auto-detects source, cascades on failure."""
    # MangaDex chapter
    md_ch = re.search(r"mangadex\.org/chapter/([0-9a-f-]{36})", url)
    if md_ch:
        imgs = download_mangadex_chapter(md_ch.group(1))
        if imgs:
            return imgs

    # Comick.io chapter  (URL: /comic/<slug>/<hid>-chapter-<num>-en)
    ck_ch = re.search(r"comick\.io/comic/[^/]+/([a-zA-Z0-9]+)-chapter", url)
    if ck_ch:
        imgs = download_comick_chapter(ck_ch.group(1))
        if imgs:
            return imgs

    # gallery-dl universal fallback
    return download_chapter_gallerydl(url)


# ─── CLI ENTRY POINT ──────────────────────────────────────────────────────────

if __name__ == "__main__":
    try:
        inp = json.loads(sys.stdin.read())
        action = inp.get("action")
        if action == "search":
            print(json.dumps(search_all(inp.get("title", ""))))
        elif action == "get_chapters":
            print(json.dumps(get_chapters(inp.get("url", ""))))
        elif action == "download":
            print(json.dumps(download_images(inp.get("url", ""))))
        elif action == "sources":
            print(json.dumps(SUPPORTED_SOURCES))
        else:
            print(json.dumps({"error": f"Unknown action: {action}"}))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
