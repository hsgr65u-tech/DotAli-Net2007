---
name: MangaDex bracket params encoding
description: requests.get with params dict works (encodes [] as %5B%5D); manual URL with literal [] brackets causes 400.
---

MangaDex API accepts bracket-style params like `order[chapter]=asc` and `includes[]=cover_art`.

**Encoding:** `requests.get(url, params={"order[chapter]": "asc"})` sends `order%5Bchapter%5D=asc` → **works** (200).
Manual URL like `?order[chapter]=asc` (literal brackets) → **fails** (400 HTML from Cloudflare).

**How to apply:** Always use `requests.get(url, params=dict)` for MangaDex calls, never build the URL string manually with bracket keys.
