---
name: MangaDex User-Agent requirement
description: MangaDex API returns HTTP 400 with HTML for Mozilla/5.0 UA; requires custom or curl-style UA.
---

MangaDex API (api.mangadex.org) performs User-Agent filtering at the Cloudflare level.

**The rule:** `Mozilla/5.0` → HTTP 400 + HTML body. `Manga2Video/1.0` or `curl/7.68.0` → HTTP 200 + JSON.

**Why:** Cloudflare WAF blocks browser-spoofing UAs for API endpoints to prevent scraping abuse.

**How to apply:** Always set `HEADERS = {"User-Agent": "Manga2Video/1.0 (https://github.com/manga2video)", "Referer": "https://mangadex.org"}` in any Python script calling the MangaDex API.
