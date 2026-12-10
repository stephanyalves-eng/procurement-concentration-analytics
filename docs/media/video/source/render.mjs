// Draws scene.html in headless Chrome. Modes:
//   video <payload> <frames> <fps> <captions>  JPEG frames on stdout (piped into ffmpeg)
//   stills <payload> <seconds,...>             PNG files in .cache/stills
//   thumb <payload> <out.png>
import puppeteer from "puppeteer-core";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const [mode, dataPath, a, b, c] = process.argv.slice(2);
const chrome = process.env.CHROME_PATH ?? [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find(existsSync);

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--allow-file-access-from-files", "--font-render-hinting=none"] });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
page.on("pageerror", (e) => { process.stderr.write(`page error: ${e.message}\n`); process.exit(1); });
await page.goto(pathToFileURL(join(here, "scene.html")).href, { waitUntil: "load" });
await page.evaluate((d) => window.init(d), JSON.parse(readFileSync(dataPath, "utf8")));
await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });

if (mode === "video") {
  const frames = Number(a), fps = Number(b), captions = c === "1";
  for (let k = 0; k < frames; k++) {
    await page.evaluate((t, cc) => window.render(t, cc), k / fps, captions);
    const jpg = await page.screenshot({ type: "jpeg", quality: 95, optimizeForSpeed: true });
    if (!process.stdout.write(jpg)) await new Promise((r) => process.stdout.once("drain", r));
    if (k % (fps * 10) === 0) process.stderr.write(`  ${(k / fps).toFixed(0)}s\n`);
  }
} else if (mode === "stills") {
  const dir = join(here, ".cache", "stills");
  mkdirSync(dir, { recursive: true });
  for (const [i, t] of a.split(",").entries()) {
    await page.evaluate((s) => window.render(s, true), Number(t));
    await page.screenshot({ path: join(dir, `${String(i).padStart(2, "0")}.png`) });
  }
} else {
  await page.evaluate(() => window.thumbnail());
  await page.screenshot({ path: a });
}
await browser.close();
