# Manga2Video

تطبيق لتحويل فصول المانغا إلى فيديو احترافي بتعليق صوتي عربي باستخدام Gemini AI.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/manga-app run dev` — run the frontend (port 18605)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pip install -r requirements.txt` — install Python dependencies

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- Frontend: React + Vite + Tailwind CSS (dark Arabic RTL theme)
- Python: gemini-webapi, edge-tts, Pillow, gallery-dl, BeautifulSoup4
- Validation: Zod, drizzle-zod
- API codegen: Orval (from OpenAPI spec)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract source of truth
- `artifacts/api-server/src/routes/manga.ts` — Manga API routes
- `artifacts/api-server/manga_scraper_utils.py` — Manga search & download
- `artifacts/api-server/manga_analyzer.py` — Gemini AI analysis
- `artifacts/api-server/manga_script_generator.py` — Script generation
- `artifacts/api-server/manga_video_generator.py` — Video generation with Arabic TTS
- `artifacts/manga-app/src/pages/home.tsx` — Main UI (5-step workflow)

## Architecture decisions

- Python scripts are spawned by Express as child processes (stdin/stdout JSON protocol)
- Base64 is used for image transfer between frontend, Node.js, and Python
- No database needed — stateless request/response flow
- Gemini credentials are server-side env vars (GEMINI_PSID, GEMINI_PSIDTS)

## Product

- Search manga by title or paste chapter URL directly
- Download chapter images automatically via gallery-dl
- AI analysis using Gemini (Arabic summary)
- Generate dramatic Arabic narration script
- Produce MP4 video with Arabic voice (edge-tts)

## User preferences

- Arabic RTL UI
- Dark cinematic theme (deep purples + blacks)

## Gotchas

- `aio-webtoon-downloader` package doesn't exist on PyPI — removed from requirements.txt
- Video generation can take 15-20 minutes — long timeouts are set on the routes
- Images are passed as base64 in request body — limit set to 150mb
- GEMINI_PSID and GEMINI_PSIDTS must be set as secrets for AI features to work

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
