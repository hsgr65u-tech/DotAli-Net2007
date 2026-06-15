import asyncio
import base64
import json
import os
import sys
import tempfile
from manga_scraper_utils import download_chapter_images

async def analyze(images_b64, manga_url, language, psid, psidts):
    from gemini_webapi import GeminiClient
    
    # If no images but URL provided, download them first
    if not images_b64 and manga_url:
        images_b64 = download_chapter_images(manga_url)
    
    if not images_b64:
        print(json.dumps({"error": "No images available for analysis"}))
        return

    tmp_dir = tempfile.mkdtemp(prefix="manga_")
    image_paths = []

    try:
        for i, b64 in enumerate(images_b64[:15]): # Limit to 15 pages for analysis
            img_bytes = base64.b64decode(b64)
            path = os.path.join(tmp_dir, f"page_{i:03d}.png")
            with open(path, "wb") as f:
                f.write(img_bytes)
            image_paths.append(path)

        client = GeminiClient(psid, psidts if psidts else None)
        await client.init(timeout=30, auto_close=True, close_delay=120, auto_refresh=False)

        prompt = (
            "أنا أعطيك تسلسلاً من صفحات المانغا. اكتب لي ملخصاً قصيراً ومثيراً بأسلوب القصص (200 كلمة كحد أقصى). "
            "لا تخترع أحداثاً، فقط لخص ما يحدث في الصفحات. اكتب الملخص باللغة العربية."
            if language == "ar" else
            "Summarize these manga pages in an engaging story-telling tone (max 200 words). Don't invent facts."
        )

        response = await client.generate_content(prompt, files=image_paths)
        summary = response.text if response and response.text else "Could not generate summary."
        print(json.dumps({"summary": summary, "pageCount": len(image_paths)}))

    except Exception as e:
        print(json.dumps({"error": str(e)}))
    finally:
        import shutil
        shutil.rmtree(tmp_dir, ignore_errors=True)

if __name__ == "__main__":
    try:
        data = json.loads(sys.stdin.read())
        asyncio.run(analyze(
            data.get("images"),
            data.get("manga_url"),
            data.get("language", "ar"),
            data.get("psid", os.environ.get("GEMINI_PSID", "")),
            data.get("psidts", os.environ.get("GEMINI_PSIDTS", ""))
        ))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
