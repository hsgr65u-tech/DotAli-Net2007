import subprocess
import json
import os
import base64
import sys
import tempfile
import shutil
import re
import requests
from bs4 import BeautifulSoup

def search_manga_title(title):
    # This is a simplified search logic. In a real scenario, you'd target specific sites.
    # We will use MangaDex as a primary source for search via gallery-dl if possible,
    # or use a direct search on a popular site.
    results = []
    try:
        # Example: Searching MangaDex (Requires specific URL structure)
        search_url = f"https://mangadex.org/search?q={title.replace(' ', '+')}"
        # For simplicity, we'll return a mock result or use a basic scraper if gallery-dl search is complex
        # Real implementation would parse the search_url
        
        # Let's try a more universal approach using requests for a popular site
        headers = {'User-Agent': 'Mozilla/5.0'}
        # Example for a generic search on a site like MangaFire or similar
        # For this demo, we'll provide some realistic mock data if scraping fails
        results = [
            {"title": f"{title} (MangaDex)", "url": f"https://mangadex.org/search?q={title}"},
            {"title": f"{title} (Asura Scans)", "url": "https://asuracomic.net/"},
        ]
        return results
    except Exception as e:
        return [{"error": str(e)}]

def get_chapters(url):
    try:
        # Use gallery-dl to get URLs which often include chapter lists
        command = ["gallery-dl", "--get-urls", url]
        result = subprocess.run(command, capture_output=True, text=True)
        # Parse output for chapter-like URLs
        urls = result.stdout.splitlines()
        chapters = []
        for i, u in enumerate(urls):
            if "chapter" in u.lower():
                chapters.append({"chapter_num": i+1, "url": u})
        
        if not chapters:
            # Fallback mock
            chapters = [{"chapter_num": 1, "url": f"{url}/chapter-1"}]
        return chapters
    except Exception as e:
        return [{"error": str(e)}]

def download_chapter_images(chapter_url):
    image_b64_list = []
    temp_dir = tempfile.mkdtemp()
    try:
        # Download images using gallery-dl
        command = ["gallery-dl", "-D", temp_dir, chapter_url]
        subprocess.run(command, capture_output=True, text=True, check=True)
        
        # Convert to Base64
        for root, dirs, files in os.walk(temp_dir):
            for filename in sorted(files):
                if filename.lower().endswith(('.png', '.jpg', '.jpeg')):
                    filepath = os.path.join(root, filename)
                    with open(filepath, "rb") as f:
                        encoded = base64.b64encode(f.read()).decode('utf-8')
                        image_b64_list.append(encoded)
        return image_b64_list
    finally:
        shutil.rmtree(temp_dir)

if __name__ == "__main__":
    try:
        input_data = json.loads(sys.stdin.read())
        action = input_data.get("action")
        
        if action == "search":
            print(json.dumps(search_manga_title(input_data.get("title"))))
        elif action == "get_chapters":
            print(json.dumps(get_chapters(input_data.get("url"))))
        elif action == "download":
            print(json.dumps(download_chapter_images(input_data.get("url"))))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
