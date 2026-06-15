"""
Manga Scraper Utils
Supports: MangaDex (API مباشر), MangaFire, MangaNelo, MangaFox, MangaHere,
          MangaPark, MangaReader, Webtoon/Naver, Asura Scans, TcbScans,
          KomikCast, SenManga, Hiperdex, RawKuma, KaliScan + أي موقع يدعمه gallery-dl.
"""
import subprocess, json, os, base64, sys, tempfile, shutil, time, re
import requests
from bs4 import BeautifulSoup

HEADERS = {"User-Agent": "Manga2Video/1.0 (https://github.com/manga2video)", "Referer": "https://mangadex.org"}
MANGADEX = "https://api.mangadex.org"

SUPPORTED_SOURCES = [
    {"name": "MangaDex",   "url": "https://mangadex.org",       "types": ["مانغا","مانهوا","مانها"], "method": "API مباشر"},
    {"name": "MangaFire",  "url": "https://mangafire.to",       "types": ["مانغا","مانهوا","مانها"], "method": "gallery-dl"},
    {"name": "MangaFox",   "url": "https://fanfox.net",         "types": ["مانغا"],                  "method": "gallery-dl"},
    {"name": "MangaHere",  "url": "https://www.mangahere.cc",   "types": ["مانغا"],                  "method": "gallery-dl"},
    {"name": "MangaNelo",  "url": "https://manganelo.com",      "types": ["مانغا","مانهوا"],          "method": "gallery-dl"},
    {"name": "MangaPark",  "url": "https://mangapark.net",      "types": ["مانغا","مانهوا","مانها"], "method": "gallery-dl"},
    {"name": "MangaReader","url": "https://mangareader.to",     "types": ["مانغا","مانهوا","مانها"], "method": "gallery-dl"},
    {"name": "MangaTown",  "url": "https://www.mangatown.com",  "types": ["مانغا"],                  "method": "gallery-dl"},
    {"name": "Webtoon",    "url": "https://www.webtoons.com",   "types": ["مانهوا"],                  "method": "gallery-dl"},
    {"name": "Asura Scans","url": "https://asuracomic.net",     "types": ["مانهوا"],                  "method": "gallery-dl"},
    {"name": "TcbScans",   "url": "https://tcbscans.me",        "types": ["مانغا"],                  "method": "gallery-dl"},
    {"name": "RawKuma",    "url": "https://rawkuma.com",        "types": ["مانغا RAW"],               "method": "gallery-dl"},
    {"name": "KaliScan",   "url": "https://kaliscan.org",       "types": ["مانغا"],                  "method": "gallery-dl"},
    {"name": "KomikCast",  "url": "https://komikcast.lol",      "types": ["مانهوا","مانها"],          "method": "gallery-dl"},
    {"name": "SenManga",   "url": "https://raw.senmanga.com",   "types": ["مانغا RAW"],               "method": "gallery-dl"},
    {"name": "Hiperdex",   "url": "https://hiperdex.com",       "types": ["مانهوا","مانها"],          "method": "gallery-dl"},
    {"name": "DynastyScans","url":"https://dynasty-scans.com",  "types": ["مانغا"],                  "method": "gallery-dl"},
    {"name": "MangaTaro",  "url": "https://mangataro.jp",       "types": ["مانغا RAW"],               "method": "gallery-dl"},
    {"name": "Dandadan",   "url": "https://dandadan.net",       "types": ["مانغا"],                  "method": "gallery-dl"},
    {"name": "MadoKami",   "url": "https://read.ya-libread.cc", "types": ["مانغا"],                  "method": "gallery-dl"},
]

# ─── SEARCH ──────────────────────────────────────────────────────────────────

def search_mangadex(title: str, limit: int = 20) -> list:
    try:
        # No language filter — show all manga types (JP, KR, CN) regardless of translation
        url = _mangadex_url(f"{MANGADEX}/manga", {
            "title": title, "limit": limit,
            "includes[]": "cover_art", "order[relevance]": "desc",
        })
        r = requests.get(url, headers=HEADERS, timeout=15)
        r.raise_for_status()
        results = []
        for m in r.json().get("data", []):
            mid = m["id"]
            attrs = m["attributes"]
            t = attrs.get("title", {})
            name = t.get("en") or t.get("ja-ro") or t.get("ja") or next(iter(t.values()), "?")
            cover = ""
            for rel in m.get("relationships", []):
                if rel["type"] == "cover_art":
                    fn = rel.get("attributes", {}).get("fileName", "")
                    if fn: cover = f"https://uploads.mangadex.org/covers/{mid}/{fn}.256.jpg"
                    break
            lang = attrs.get("originalLanguage", "")
            typ = {"ja":"مانغا","ko":"مانهوا","zh":"مانها","zh-hk":"مانها"}.get(lang,"مانغا")
            results.append({
                "title": name, "url": f"https://mangadex.org/manga/{mid}",
                "manga_id": mid, "source": "MangaDex", "type": typ,
                "cover": cover, "status": attrs.get("status",""),
            })
        return results
    except Exception as e:
        return []


def search_mangafire(title: str) -> list:
    try:
        r = requests.get(
            f"https://mangafire.to/filter?keyword={requests.utils.quote(title)}",
            headers=HEADERS, timeout=15)
        soup = BeautifulSoup(r.text, "html.parser")
        results = []
        for card in soup.select(".original.card-lg .unit, .card-manga")[:8]:
            a = card.select_one("a[href]")
            img = card.select_one("img")
            title_el = card.select_one(".title, h6, h5, .name")
            if a:
                results.append({
                    "title": (title_el.get_text(strip=True) if title_el else a.get_text(strip=True)),
                    "url": ("https://mangafire.to" + a["href"]) if a["href"].startswith("/") else a["href"],
                    "source": "MangaFire", "type": "مانغا/مانهوا",
                    "cover": img.get("src","") if img else "",
                })
        return results
    except Exception:
        return []


def search_manga_title(title: str) -> list:
    results = search_mangadex(title, limit=18)
    if len(results) < 6:
        results += search_mangafire(title)
    if not results:
        results = [
            {"title": f"{title} — MangaDex", "url": f"https://mangadex.org/search?q={requests.utils.quote(title)}", "source":"MangaDex","type":"مانغا","cover":""},
            {"title": f"{title} — MangaFire", "url": f"https://mangafire.to/filter?keyword={requests.utils.quote(title)}", "source":"MangaFire","type":"مانغا","cover":""},
            {"title": f"{title} — MangaNelo", "url": f"https://manganato.com/search/story/{title.replace(' ','_')}", "source":"MangaNelo","type":"مانغا","cover":""},
            {"title": f"{title} — Asura Scans", "url": f"https://asuracomic.net/?s={requests.utils.quote(title)}", "source":"Asura","type":"مانهوا","cover":""},
        ]
    return results


# ─── CHAPTERS ────────────────────────────────────────────────────────────────

def _mangadex_url(base: str, params: dict) -> str:
    """Build a MangaDex URL with bracket-style params (requests would encode them)."""
    import urllib.parse
    parts = []
    for k, v in params.items():
        if isinstance(v, list):
            for item in v:
                parts.append(f"{urllib.parse.quote(str(k), safe='[]')}={urllib.parse.quote(str(item), safe='')}")
        else:
            parts.append(f"{urllib.parse.quote(str(k), safe='[]')}={urllib.parse.quote(str(v), safe='')}")
    return f"{base}?{'&'.join(parts)}"


def _mangadex_json(base_url: str, params: dict, retries: int = 3) -> dict:
    """Fetch JSON from MangaDex with retry; keeps bracket params un-encoded."""
    url = _mangadex_url(base_url, params)
    for attempt in range(retries):
        try:
            r = requests.get(url, headers=HEADERS, timeout=20)
            ct = r.headers.get("Content-Type", "")
            if "html" in ct or r.status_code in (429, 503):
                time.sleep(2 + attempt * 2)
                continue
            r.raise_for_status()
            return r.json()
        except Exception:
            time.sleep(1)
    return {}


def get_chapters_mangadex(manga_id: str) -> list:
    chapters, offset, seen = [], 0, set()
    while True:
        data = _mangadex_json(f"{MANGADEX}/manga/{manga_id}/feed", {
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
        time.sleep(0.2)  # be polite to MangaDex
    return chapters


def get_chapters_gallerydl(url: str) -> list:
    try:
        result = subprocess.run(["gallery-dl","--get-urls", url],
            capture_output=True, text=True, timeout=30)
        chapters = []
        for i, u in enumerate(result.stdout.splitlines()[:300]):
            if "chapter" in u.lower() or "/ch" in u.lower():
                chapters.append({"chapter_num": i+1, "url": u})
        return chapters
    except Exception as e:
        return [{"error": str(e)}]


def get_chapters(url: str) -> list:
    md = re.search(r"mangadex\.org/(?:manga|title)/([0-9a-f-]{36})", url)
    if md:
        return get_chapters_mangadex(md.group(1))
    return get_chapters_gallerydl(url)


# ─── DOWNLOAD ────────────────────────────────────────────────────────────────

def download_mangadex_chapter(chapter_id: str) -> list:
    try:
        r = requests.get(f"{MANGADEX}/at-home/server/{chapter_id}",
            headers=HEADERS, timeout=15)
        r.raise_for_status()
        data = r.json()
        base_url = data["baseUrl"]
        ch = data["chapter"]
        images_b64 = []
        for page in ch.get("data", []):
            url = f"{base_url}/data/{ch['hash']}/{page}"
            try:
                img_r = requests.get(url, headers=HEADERS, timeout=30)
                img_r.raise_for_status()
                images_b64.append(base64.b64encode(img_r.content).decode())
                time.sleep(0.08)
            except Exception:
                continue
        return images_b64
    except Exception:
        return []


def download_chapter_gallerydl(url: str) -> list:
    tmp = tempfile.mkdtemp()
    try:
        subprocess.run(["gallery-dl","-D", tmp, url],
            capture_output=True, text=True, timeout=120, check=True)
        images_b64 = []
        for root, _, files in os.walk(tmp):
            for f in sorted(files):
                if f.lower().endswith((".png",".jpg",".jpeg",".webp")):
                    with open(os.path.join(root, f), "rb") as fh:
                        images_b64.append(base64.b64encode(fh.read()).decode())
        return images_b64
    except Exception:
        return []
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def download_chapter_images(url: str) -> list:
    md_ch = re.search(r"mangadex\.org/chapter/([0-9a-f-]{36})", url)
    if md_ch:
        imgs = download_mangadex_chapter(md_ch.group(1))
        if imgs: return imgs
    return download_chapter_gallerydl(url)


# ─── ENTRY POINT ─────────────────────────────────────────────────────────────

if __name__ == "__main__":
    try:
        inp = json.loads(sys.stdin.read())
        action = inp.get("action")
        if action == "search":
            print(json.dumps(search_manga_title(inp.get("title",""))))
        elif action == "get_chapters":
            print(json.dumps(get_chapters(inp.get("url",""))))
        elif action == "download":
            print(json.dumps(download_chapter_images(inp.get("url",""))))
        elif action == "sources":
            print(json.dumps(SUPPORTED_SOURCES))
        else:
            print(json.dumps({"error": f"Unknown action: {action}"}))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
