// Render script for the lesson 7, 8 and 9 medal closure prototype.
// DO NOT RUN until Cath explicitly says "render".
// When approved, from this folder:
//   node render-later.mjs
// It captures deterministic frames through window.seekClosure(ms) and writes
// MP4 and GIF files into ./renders/. It writes nothing unless it is run.

import http from "node:http";
import path from "node:path";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire("/workspace/audit-nga-app/package.json");
const { chromium } = require("@playwright/test");

const FPS = 60;
const HOLD_MS = 1200;
// r22: render lesson 8 only. Lesson 7 awaits Cath's review of l7-loop-sketch.jpg.
const LESSONS = [7];
const outDir = path.join(here, "renders");

const types = {
  ".html": "text/html",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
  ".jpg": "image/jpeg",
  ".js": "application/javascript",
  ".mjs": "application/javascript"
};

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://localhost");
  const file = path.join(here, decodeURIComponent(u.pathname));
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
});

await new Promise((r) => server.listen(0, "127.0.0.1", r));
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"]
});

for (const lesson of LESSONS) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await page.goto("http://127.0.0.1:" + server.address().port + "/medal-closure-prototype.html?lesson=" + lesson + "&capture=1");
  await page.evaluate(() => window.medalClosureReady);
  const info = await page.evaluate(() => window.closureInfo());
  const framesDir = path.join(outDir, "frames-l" + lesson);
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const step = 1000 / FPS;
  const end = info.total + HOLD_MS;
  let n = 0;
  for (let t = 0; t <= end + 0.01; ) {
    await page.evaluate((ms) => window.seekClosure(Math.min(ms, window.closureInfo().total)), t);
    const name = "f" + String(n).padStart(4, "0") + ".png";
    await page.screenshot({ path: path.join(framesDir, name) });
    n++;
    t = n * step;
  }
  await page.close();

  const mp4 = path.join(outDir, "lesson-" + lesson + "-medal-closure.mp4");
  const gif = path.join(outDir, "lesson-" + lesson + "-medal-closure.gif");
  const input = path.join(framesDir, "f%04d.png");
  const mp4Run = spawnSync("ffmpeg", ["-y", "-framerate", String(FPS), "-i", input, "-vf", "scale=780:1688:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-r", String(FPS), "-movflags", "+faststart", mp4], { stdio: "inherit" });
  if (mp4Run.status !== 0) throw new Error("ffmpeg mp4 failed for lesson " + lesson);
  if (process.argv.includes("--gif")) {
    const gifRun = spawnSync("ffmpeg", ["-y", "-framerate", String(FPS), "-i", input, "-vf", "scale=390:844:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer", gif], { stdio: "inherit" });
    if (gifRun.status !== 0) throw new Error("ffmpeg gif failed for lesson " + lesson);
    console.log("wrote", mp4, gif, n, "frames");
  } else {
    console.log("wrote", mp4, n, "frames");
  }
}

await browser.close();
server.close();
