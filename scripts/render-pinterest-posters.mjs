// Batch-renders one poster per city in src/data/cities.ts for Pinterest,
// through the real editor and export pipeline (window.mapagramaExportFullAsync
// via DevExportBridge.tsx, dev-only), not a mockup. Cities rotate through every
// style in src/data/styles.ts and every map shape, so the board shows all the
// style + shape pairs. The site address goes in the poster text, on the
// country line, so it cannot be cropped away.
//
// Requires `bun run dev` running locally first.
// Run: bun run render:pinterest          (all cities)
//      bun run render:pinterest -- 3     (only the first 3, to check)
//
// Output: assets-src/pinterest/<slug>-<style>-<shape>.png (gitignored, print
// size). Existing files are kept. Never upload these: run
// `bun run process:pinterest` for the small, watermarked copies.
import puppeteer from "puppeteer-core";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { CITIES } from "../src/data/cities.ts";
import { STYLES } from "../src/data/styles.ts";

const CHROME_PATH =
  process.env.CHROME_PATH ?? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const OUT_DIR = new URL("../assets-src/pinterest/", import.meta.url).pathname.replace(/^\/([A-Za-z]):/, "$1:");
const DEV_SERVER = process.env.DEV_SERVER_URL ?? "http://localhost:5173";
// Each in its own browser: a page in a background tab stops updating (see
// render-style-examples.mjs).
const PARALLEL = 3;
const SHAPES = ["circle", "full", "frame"];
const COUNTRY_LINE = "España · mapagrama.com";

const LIMIT = Number(process.argv[2]) || CITIES.length;
// The shape shifts by one on every pass through the styles: 9 styles and 3
// shapes would otherwise always pair up the same way.
const TARGETS = CITIES.slice(0, LIMIT).map((city, i) => ({
  city,
  style: STYLES[i % STYLES.length],
  shape: SHAPES[(i + Math.floor(i / STYLES.length)) % SHAPES.length],
}));

mkdirSync(OUT_DIR, { recursive: true });
console.log(`Rendering ${TARGETS.length} cities (of ${CITIES.length}) from ${DEV_SERVER}...`);

let done = 0;
let failed = 0;

async function render(browser, { city, style, shape }) {
  const name = `${city.slug}-${style.slug}-${shape}`;
  const outPath = `${OUT_DIR}${name}.png`;
  if (existsSync(outPath)) {
    done++;
    return;
  }

  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 1000 });
  try {
    const url = `${DEV_SERVER}/crear?${new URLSearchParams({
      lat: String(city.lat),
      lon: String(city.lon),
      city: city.name,
      country: COUNTRY_LINE,
      theme: style.themeId,
      shape,
    })}`;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    // The export helper appears before the link's city reaches the poster
    // text; then the map needs a moment to settle.
    const textReady = (name, country) =>
      typeof window.mapagramaExportFullAsync === "function" &&
      document.querySelector('input[name="displayCity"]')?.value === name &&
      document.querySelector('input[name="displayCountry"]')?.value === country;
    await page.waitForFunction(textReady, { timeout: 50000 }, city.name, COUNTRY_LINE);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    if (!(await page.evaluate(textReady, city.name, COUNTRY_LINE))) {
      throw new Error("the poster text changed after loading");
    }

    const dataUrl = await page.evaluate(async () => window.mapagramaExportFullAsync("png"));
    if (!dataUrl) throw new Error("no data returned");

    const buffer = Buffer.from(dataUrl.split(",")[1], "base64");
    writeFileSync(outPath, buffer);
    done++;
    console.log(`[ok ${done}/${TARGETS.length}] ${name} (${(buffer.length / 1024).toFixed(0)}KB)`);
  } catch (err) {
    failed++;
    console.log(`[FAIL] ${name}: ${err.message}`);
  } finally {
    await page.close();
  }
}

const queue = [...TARGETS];
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    const browser = await puppeteer.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ["--no-sandbox"],
    });
    while (queue.length) await render(browser, queue.shift());
    await browser.close();
  }),
);

console.log(`\nDone. ok=${done} failed=${failed} total=${TARGETS.length}`);
