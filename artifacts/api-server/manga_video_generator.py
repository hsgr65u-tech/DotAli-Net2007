import asyncio
import base64
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import uuid
from PIL import Image, ImageDraw, ImageFont
from manga_scraper_utils import download_chapter_images

try:
    import arabic_reshaper
    from bidi.algorithm import get_display
    HAS_ARABIC = True
except ImportError:
    HAS_ARABIC = False

VOICE = "ar-EG-ShakirNeural"
VIDEO_W, VIDEO_H = 1280, 720

def get_font(size: int):
    _FONT_PATHS = ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/freefont/FreeSans.ttf"]
    for p in _FONT_PATHS:
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def wrap_text(draw, text, font, max_width):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        test = (cur + " " + w).strip()
        if draw.textlength(test, font=font) > max_width and cur:
            lines.append(cur)
            cur = w
        else: cur = test
    if cur: lines.append(cur)
    return lines

def create_frame(img_bytes, narration, page_num, total, language):
    frame = Image.new("RGB", (VIDEO_W, VIDEO_H), (10, 10, 10))
    if img_bytes:
        img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
        ratio = min(VIDEO_W / img.width, VIDEO_H / img.height)
        img = img.resize((int(img.width * ratio), int(img.height * ratio)), Image.LANCZOS)
        frame.paste(img, ((VIDEO_W - img.width) // 2, (VIDEO_H - img.height) // 2))
    
    draw = ImageDraw.Draw(frame)
    font_tx = get_font(24)
    text = narration
    if HAS_ARABIC and language == "ar":
        text = get_display(arabic_reshaper.reshape(narration))
    
    lines = wrap_text(draw, text, font_tx, VIDEO_W - 80)
    for i, line in enumerate(lines):
        draw.text((40, VIDEO_H - 100 + i*30), line, fill=(255, 255, 255), font=font_tx)
    
    buf = io.BytesIO()
    frame.save(buf, "JPEG")
    return buf.getvalue()

async def tts(text, path):
    import edge_tts
    comm = edge_tts.Communicate(text, VOICE)
    await comm.save(path)

async def main():
    data = json.loads(sys.stdin.read())
    script = data.get("script", [])
    images = data.get("images", [])
    manga_url = data.get("manga_url")
    
    if not images and manga_url:
        images = download_chapter_images(manga_url)
    
    tmp = tempfile.mkdtemp()
    clips = []
    try:
        for i, item in enumerate(script):
            img_b64 = images[i] if i < len(images) else None
            img_bytes = base64.b64decode(img_b64) if img_b64 else None
            frame_bytes = create_frame(img_bytes, item['narration'], i+1, len(script), "ar")
            
            f_path = os.path.join(tmp, f"f_{i}.jpg")
            a_path = os.path.join(tmp, f"a_{i}.mp3")
            c_path = os.path.join(tmp, f"c_{i}.mp4")
            
            with open(f_path, "wb") as f: f.write(frame_bytes)
            await tts(item['narration'], a_path)
            
            subprocess.run(["ffmpeg", "-y", "-loop", "1", "-i", f_path, "-i", a_path, "-c:v", "libx264", "-t", str(item['duration']), "-pix_fmt", "yuv420p", "-shortest", c_path], capture_output=True)
            clips.append(c_path)
        
        out_path = f"/tmp/final_{uuid.uuid4().hex}.mp4"
        with open(os.path.join(tmp, "list.txt"), "w") as f:
            for c in clips: f.write(f"file '{c}'\n")
        subprocess.run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", os.path.join(tmp, "list.txt"), "-c", "copy", out_path], capture_output=True)
        print(json.dumps({"video_path": out_path}))
    finally:
        shutil.rmtree(tmp)

if __name__ == "__main__":
    asyncio.run(main())
