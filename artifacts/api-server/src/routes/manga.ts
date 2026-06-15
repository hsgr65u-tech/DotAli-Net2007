import { Router } from "express";
import { spawn } from "child_process";
import { createReadStream } from "fs";
import { unlink } from "fs/promises";
import path from "path";
import { AnalyzeMangaBody, SearchMangaBody, GetChaptersBody, VideoGenerateBody } from "@workspace/api-zod";

const router = Router();
const SCRIPTS_DIR = process.cwd();

function runPython(script: string, input: string, timeoutMs = 60000): Promise<string> {
  return new Promise((resolve, reject) => {
    const python = spawn("python3", [script], { env: { ...process.env } });
    let stdout = "", stderr = "";
    python.stdin.write(input);
    python.stdin.end();
    python.stdout.on("data", (d) => { stdout += d.toString(); });
    python.stderr.on("data", (d) => { stderr += d.toString(); });
    const timer = setTimeout(() => { python.kill(); reject(new Error("timeout")); }, timeoutMs);
    python.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0 && !stdout) reject(new Error(stderr.slice(0, 500)));
      else resolve(stdout);
    });
  });
}

router.post("/search", async (req, res) => {
  const parsed = SearchMangaBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid title" });
  try {
    const raw = await runPython(path.join(SCRIPTS_DIR, "manga_scraper_utils.py"),
      JSON.stringify({ action: "search", title: parsed.data.title }), 60000);
    res.json(JSON.parse(raw));
  } catch (e: any) {
    res.status(500).json({ error: `Search failed: ${e.message}` });
  }
});

router.post("/chapters", async (req, res) => {
  const parsed = GetChaptersBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid URL" });
  try {
    const raw = await runPython(path.join(SCRIPTS_DIR, "manga_scraper_utils.py"),
      JSON.stringify({ action: "get_chapters", url: parsed.data.url }), 90000);
    res.json(JSON.parse(raw));
  } catch (e: any) {
    res.status(500).json({ error: `Failed to get chapters: ${e.message}` });
  }
});

router.post("/download", async (req, res) => {
  const parsed = GetChaptersBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid URL" });
  try {
    const raw = await runPython(path.join(SCRIPTS_DIR, "manga_scraper_utils.py"),
      JSON.stringify({ action: "download", url: parsed.data.url }), 180000);
    res.json(JSON.parse(raw));
  } catch (e: any) {
    res.status(500).json({ error: `Download failed: ${e.message}` });
  }
});

router.get("/sources", async (_req, res) => {
  try {
    const raw = await runPython(path.join(SCRIPTS_DIR, "manga_scraper_utils.py"),
      JSON.stringify({ action: "sources" }), 10000);
    res.json(JSON.parse(raw));
  } catch (e: any) {
    res.status(500).json({ error: `Sources failed: ${e.message}` });
  }
});

router.post("/analyze", async (req, res) => {
  const parsed = AnalyzeMangaBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
  try {
    const raw = await runPython(path.join(SCRIPTS_DIR, "manga_analyzer.py"),
      JSON.stringify(parsed.data), 300000);
    res.json(JSON.parse(raw));
  } catch (e: any) {
    res.status(500).json({ error: `Analysis failed: ${e.message}` });
  }
});

router.post("/script", async (req, res) => {
  const parsed = AnalyzeMangaBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
  try {
    const raw = await runPython(path.join(SCRIPTS_DIR, "manga_script_generator.py"),
      JSON.stringify(parsed.data), 900000);
    res.json(JSON.parse(raw));
  } catch (e: any) {
    res.status(500).json({ error: `Script generation failed: ${e.message}` });
  }
});

router.post("/video-batch", async (req, res) => {
  const parsed = VideoGenerateBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
  try {
    const raw = await runPython(path.join(SCRIPTS_DIR, "manga_video_generator.py"),
      JSON.stringify(parsed.data), 1200000);
    const result = JSON.parse(raw);
    if (result.video_path) {
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("Content-Disposition", "attachment; filename=manga-video.mp4");
      const stream = createReadStream(result.video_path);
      stream.pipe(res);
      stream.on("end", () => { unlink(result.video_path).catch(() => {}); });
    } else {
      res.json(result);
    }
  } catch (e: any) {
    res.status(500).json({ error: `Video generation failed: ${e.message}` });
  }
});

// Cookie verification & parsing
router.post("/verify-cookies", async (req, res) => {
  const { psid, psidts } = req.body;
  try {
    const raw = await runPython(path.join(SCRIPTS_DIR, "verify_gemini.py"),
      JSON.stringify({ action: "verify", psid: psid || "", psidts: psidts || "" }), 30000);
    res.json(JSON.parse(raw));
  } catch (e: any) {
    res.status(500).json({ valid: false, message: `خطأ: ${e.message}`, details: {} });
  }
});

router.post("/parse-cookies", async (req, res) => {
  const { raw } = req.body;
  if (!raw) return res.status(400).json({ error: "No cookie data provided" });
  try {
    const result = await runPython(path.join(SCRIPTS_DIR, "verify_gemini.py"),
      JSON.stringify({ action: "parse", raw }), 10000);
    res.json(JSON.parse(result));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
