// Web-sized copies of the example posters in public/assets/examples/:
//
// - From the full 300dpi renders in assets-src/examples/*.png (see
//   render-city-posters.mjs): <slug>.jpg (q85) and <slug>.webp (q82), 900px
//   wide, the fallback and Open Graph images.
// - AVIF at 300, 600 and 900px (<slug>-300.avif, <slug>-600.avif,
//   <slug>.avif) for <picture srcset>: the hero shows a poster at 290 CSS px
//   at most, so a phone at DPR 2 needs 600px, not 900. AVIF q50 is 35-50%
//   lighter than the WebP and looks the same on these maps (checked on
//   thin-line and dark themes).
// - The same AVIF set for the room mockups (mockups/<slug>.jpg, made by
//   hand), from the published .jpg itself: assets-src/examples/mockups/
//   holds older, different photos.
// - src/data/exampleImages.json: width and height of every 900px .jpg, for
//   the width/height attributes of the pre-rendered SEO pages.
//
// Only missing files are written; --force rewrites them all.
// assets-src/ is not in git: run this where it lives (the NAS checkout).
//
// Run: bun run process:examples [--force]
import sharp from "sharp";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { EXAMPLE_AVIF_WIDTHS, exampleAvifFile } from "../src/shared/utils/exampleImage.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = join(ROOT, "assets-src", "examples");
const OUT_DIR = join(ROOT, "public", "assets", "examples");
const MOCKUP_OUT_DIR = join(OUT_DIR, "mockups");
const MANIFEST = join(ROOT, "src", "data", "exampleImages.json");
const TARGET_WIDTH = 900;
const AVIF = { quality: 50, effort: 6 };
const force = process.argv.includes("--force");

let written = 0;
async function write(outPath, make) {
  if (!force && existsSync(outPath)) return;
  await make().toFile(outPath);
  written++;
  console.log(`  ${outPath.slice(ROOT.length + 1)}`);
}

async function avifSet(inPath, outDir, slug) {
  for (const width of EXAMPLE_AVIF_WIDTHS) {
    await write(join(outDir, exampleAvifFile(slug, width)), () =>
      sharp(inPath).resize({ width }).avif(AVIF),
    );
  }
}

for (const file of readdirSync(SRC_DIR)) {
  if (!file.endsWith(".png")) continue;
  const slug = file.replace(/\.png$/, "");
  const inPath = join(SRC_DIR, file);
  await write(join(OUT_DIR, `${slug}.jpg`), () =>
    sharp(inPath).resize({ width: TARGET_WIDTH }).jpeg({ quality: 85 }),
  );
  await write(join(OUT_DIR, `${slug}.webp`), () =>
    sharp(inPath).resize({ width: TARGET_WIDTH }).webp({ quality: 82 }),
  );
  await avifSet(inPath, OUT_DIR, slug);
}

for (const file of readdirSync(MOCKUP_OUT_DIR)) {
  if (!file.endsWith(".jpg")) continue;
  const slug = file.replace(/\.jpg$/, "");
  await avifSet(join(MOCKUP_OUT_DIR, file), MOCKUP_OUT_DIR, slug);
}

const sizes = {};
for (const [dir, prefix] of [[OUT_DIR, ""], [MOCKUP_OUT_DIR, "mockups/"]]) {
  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith(".jpg")) continue;
    const { width, height } = await sharp(join(dir, file)).metadata();
    sizes[`${prefix}${file.replace(/\.jpg$/, "")}`] = [width, height];
  }
}
const entries = Object.entries(sizes).map(([name, [w, h]]) => `  ${JSON.stringify(name)}: [${w}, ${h}]`);
writeFileSync(MANIFEST, `{\n${entries.join(",\n")}\n}\n`);

console.log(`\nWrote ${written} files and src/data/exampleImages.json (${Object.keys(sizes).length} images).`);
