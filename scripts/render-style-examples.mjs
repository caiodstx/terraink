// Renders each curated style from src/data/styles.ts on its own city and
// shape (StyleIntent.city / .shape) — used both by the landing's style grid
// and hero and by each /estilo/<slug> SEO page's preview image
// (generate-city-pages.mjs). Same real render pipeline as
// render-city-posters.mjs, through the editor's city deep link plus `theme`
// and `shape` (see cityDeepLink.ts / useGeolocation.ts).
//
// Requires `bun run dev` running locally first, same as render-city-posters.
// Run: bun run render:styles
//
// Output: assets-src/examples/estilo-<slug>.png — same flat directory
// process-examples.mjs already reads, so `bun run process:examples`
// picks these up with no changes needed there. Existing files are kept.
import puppeteer from "puppeteer-core";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { STYLES, styleImage } from "../src/data/styles.ts";

const CHROME_PATH =
  process.env.CHROME_PATH ?? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const OUT_DIR = new URL("../assets-src/examples/", import.meta.url).pathname.replace(/^\/([A-Za-z]):/, "$1:");
const DEV_SERVER = process.env.DEV_SERVER_URL ?? "http://localhost:5173";
// Renders at the same time, each in its own browser: a page in a background
// tab of a shared browser stops updating and exported the starting design.
const PARALLEL = 3;

mkdirSync(OUT_DIR, { recursive: true });

console.log(`Rendering ${STYLES.length} styles from ${DEV_SERVER}...`);

let done = 0;
let failed = 0;

async function render(browser, style) {
  const name = styleImage(style);
  const outPath = `${OUT_DIR}${name}.png`;
  if (existsSync(outPath)) {
    done++;
    return;
  }

  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 1000 });
  try {
    const url = `${DEV_SERVER}/crear?${new URLSearchParams({
      lat: String(style.city.lat),
      lon: String(style.city.lon),
      city: style.city.name,
      country: "España",
      theme: style.themeId,
      shape: style.shape,
    })}`;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    // The export helper appears before the link's city and style reach the
    // poster text; exporting then printed the starting design (Madrid).
    await page.waitForFunction(
      (city) =>
        typeof window.mapagramaExportFullAsync === "function" &&
        document.querySelector("input")?.value === `${city}, España`,
      { timeout: 50000 },
      style.city.name,
    );
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const dataUrl = await page.evaluate(async () => window.mapagramaExportFullAsync("png"));
    if (!dataUrl) throw new Error("no data returned");

    const buffer = Buffer.from(dataUrl.split(",")[1], "base64");
    writeFileSync(outPath, buffer);
    done++;
    console.log(`[ok ${done}/${STYLES.length}] ${name} (${(buffer.length / 1024).toFixed(0)}KB)`);
  } catch (err) {
    failed++;
    console.log(`[FAIL] ${name}: ${err.message}`);
  } finally {
    await page.close();
  }
}

const queue = [...STYLES];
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

console.log(`\nDone. ok=${done} failed=${failed} total=${STYLES.length}`);
