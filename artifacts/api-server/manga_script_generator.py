import asyncio
import base64
import json
import os
import re
import sys
import tempfile
from manga_scraper_utils import download_chapter_images

async def generate_script(images_b64, manga_url, language, psid, psidts):
    from gemini_webapi import GeminiClient
    
    if not images_b64 and manga_url:
        images_b64 = download_chapter_images(manga_url)
    
    if not images_b64:
        print(json.dumps({"error": "No images available"}))
        return

    tmp_dir = tempfile.mkdtemp(prefix="manga_script_")
    image_paths = []
    try:
        for i, b64 in enumerate(images_b64[:20]): # Limit to 20 pages for demo
            img_bytes = base64.b64decode(b64)
            path = os.path.join(tmp_dir, f"page_{i:04d}.jpg")
            with open(path, "wb") as f:
                f.write(img_bytes)
            image_paths.append(path)

        client = GeminiClient(psid, psidts if psidts else None)
        await client.init(timeout=30, auto_close=True, close_delay=300, auto_refresh=False)

        prompt = """Analyze these manga pages and create a dramatic narration script for a video.
        Return ONLY JSON format:
        {
          "title": "Dramatic Title",
          "script": [
            {"page": 1, "narration": "Arabic narration text...", "duration": 10},
            ...
          ]
        }
        Use Arabic language for narration."""

        response = await client.generate_content(prompt, files=image_paths)
        # Extract JSON from response
        match = re.search(r'\{.*\}', response.text, re.DOTALL)
        if match:
            print(match.group(0))
        else:
            print(json.dumps({"error": "Failed to parse script JSON"}))

    except Exception as e:
        print(json.dumps({"error": str(e)}))
    finally:
        import shutil
        shutil.rmtree(tmp_dir, ignore_errors=True)

if __name__ == "__main__":
    data = json.loads(sys.stdin.read())
    asyncio.run(generate_script(
        data.get("images"),
        data.get("manga_url"),
        data.get("language", "ar"),
        data.get("psid", os.environ.get("GEMINI_PSID", "")),
        data.get("psidts", os.environ.get("GEMINI_PSIDTS", ""))
    ))
