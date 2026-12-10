// Captures real states of the built dashboard (dist/index.html) at 2x, with the position of every
// element the video zooms into. Output: shots/*.png and shots/rects.json
import puppeteer from "puppeteer-core";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "shots");
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH ?? ["C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find(existsSync);
const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(resolve(here, "../../../../dist/index.html")).href, { waitUntil: "networkidle0" });
await page.evaluate(() => document.fonts.ready);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rects = {};

async function shot(name) {
  await wait(900);
  rects[name] = await page.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; };
    const find = (sel, text) => [...document.querySelectorAll(sel)].find((x) => x.textContent.replace("\u2713", "").trim().startsWith(text));
    return { y2025: box(find(".chip", "2025")), category: box(find(".fbtn", "Category")), modality: box(find(".fbtn", "Modality")),
      year: box(find(".chip", "2023")), headline: box(document.querySelector("h1,h2")) };
  });
  await page.screenshot({ path: join(out, `${name}.png`) });
}
async function click(sel, text) {
  const ok = await page.evaluate((s, t) => {
    const b = [...document.querySelectorAll(s)].find((x) => x.textContent.replace("\u2713", "").trim().startsWith(t));
    b?.click();
    return !!b;
  }, sel, text);
  if (!ok) throw new Error(`missing control: ${text}`);
  await wait(400);
}

await shot("full");
await click(".chip", "2025");
await shot("year");
await click(".chip", "2025");
await click(".fbtn", "Category");
await shot("category");
await page.keyboard.press("Escape");
await click(".fbtn", "Modality");
await shot("modality");
writeFileSync(join(out, "rects.json"), JSON.stringify(rects, null, 1));
await browser.close();
console.log("captured", Object.keys(rects).join(", "));
