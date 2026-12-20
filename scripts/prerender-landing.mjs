// Runs after both `vite build` (client) and `vite build --ssr
// src/entry-server.tsx --outDir dist-ssr` (server) have produced dist/ and
// dist-ssr/. Splits the single built shell into two files:
//
//   dist/index.html      → real static LandingPage markup inside #root,
//                           served ONLY for "/" (see nginx.conf's
//                           `location = /`). React still mounts on top via
//                           the normal createRoot().render() in main.tsx —
//                           that's a full client re-render, not hydration,
//                           so nothing here has to match it exactly.
//   dist/app-shell.html   → byte-identical copy of the original empty
//                           shell, used as nginx's SPA fallback for every
//                           other route (/crear, /pedido/*, ...).
//
// Run: bun run prerender:landing (chained into `bun run build`).
//
// Also adds the per-route resource hints that a single shared shell can't
// carry: the hero image preload only in index.html ("/"), and modulepreload
// for the lazily loaded editor (EditorRoute + MapLibre) only in
// app-shell.html, so /crear starts fetching it in parallel with the entry
// chunk instead of after it. Chunk names come from Vite's build manifest.
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { exampleAvifSrcSet, HERO_IMAGE_SIZES } from "../src/shared/utils/exampleImage.ts";
import { TILE_ORIGIN } from "../src/features/map/infrastructure/tileOrigin.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const indexPath = join(DIST, "index.html");
const shellPath = join(DIST, "app-shell.html");
const manifestDir = join(DIST, ".vite");
const manifestPath = join(manifestDir, "manifest.json");

const EDITOR_ENTRY = "src/EditorRoute.tsx";
const EDITOR_CHUNK_NAME = "EditorRoute";
// Default hero theme (DEFAULT_HERO_THEME in HeroPreview.tsx), named by styleImage() in src/data/styles.ts.
const HERO_IMAGE = "/assets/examples/estilo-midnight-blue";
// Placeholder comment in index.html, early in <head>, swapped per file.
const ROUTE_PRELOADS_MARKER = /<!-- route-preloads:[\s\S]*?-->/;

// Every JS file and CSS file EDITOR_ENTRY needs, minus what the entry
// chunk (index.html) already loads.
function editorPreloadTags() {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const entryKey = Object.keys(manifest).find((key) => manifest[key].isEntry);
  if (!entryKey) throw new Error("Vite manifest has no entry chunk");
  // Rollup keys a dynamic entry by its source path, unless other chunks
  // import from it (shared modules hoisted into it): then the key is
  // "_EditorRoute-<hash>.js" and only the chunk name identifies it.
  const editorKey = Object.keys(manifest).find(
    (key) => key === EDITOR_ENTRY || manifest[key].name === EDITOR_CHUNK_NAME,
  );
  if (!editorKey) {
    throw new Error(`Vite manifest has no ${EDITOR_ENTRY} chunk — was it renamed?`);
  }
  // With manualChunks, Vite 5 lists a vendor chunk's CSS under a separate
  // CSS-only key instead of in that chunk's "css" field; match it by name.
  const cssFiles = Object.values(manifest)
    .map((chunk) => chunk.file)
    .filter((file) => file.endsWith(".css"));
  const cssByChunkName = (jsFile) => {
    const name = jsFile.replace(/^assets\//, "").replace(/-[A-Za-z0-9_-]{8}\.js$/, "");
    return cssFiles.filter((file) => file.startsWith(`assets/${name}-`));
  };

  const inEntry = new Set();
  const markEntry = (key) => {
    if (inEntry.has(key)) return;
    inEntry.add(key);
    for (const dep of manifest[key].imports ?? []) markEntry(dep);
  };
  markEntry(entryKey);

  const js = new Set();
  const css = new Set();
  const seen = new Set();
  const walk = (key) => {
    if (seen.has(key) || inEntry.has(key)) return;
    seen.add(key);
    const chunk = manifest[key];
    js.add(chunk.file);
    for (const file of [...(chunk.css ?? []), ...cssByChunkName(chunk.file)]) css.add(file);
    for (const dep of chunk.imports ?? []) walk(dep);
  };
  walk(editorKey);

  return [
    // The map's first request goes to the tile server once MapLibre has
    // run; the preconnect opens that connection while the JS downloads.
    // crossorigin: MapLibre fetches tiles in CORS mode, without credentials.
    `    <link rel="preconnect" href="${TILE_ORIGIN}" crossorigin>`,
    ...[...js].map((file) => `    <link rel="modulepreload" crossorigin href="/${file}">`),
    // CSS as preload (not stylesheet): fetched early but not render-blocking;
    // Vite's loader inserts the real <link rel=stylesheet> when the chunk runs.
    ...[...css].map((file) => `    <link rel="preload" as="style" crossorigin href="/${file}">`),
  ].join("\n");
}

const builtHtml = readFileSync(indexPath, "utf8");
if (!builtHtml.includes('<div id="root"></div>')) {
  throw new Error('dist/index.html does not contain the expected \'<div id="root"></div>\' — check main.tsx\'s mount point.');
}
if (!ROUTE_PRELOADS_MARKER.test(builtHtml)) {
  throw new Error("dist/index.html has no <!-- route-preloads: … --> marker — see index.html.");
}

const editorTags = editorPreloadTags();
writeFileSync(shellPath, builtHtml.replace(ROUTE_PRELOADS_MARKER, editorTags.trimStart()));
console.log(
  `Wrote dist/app-shell.html (empty-shell SPA fallback, ${editorTags.split("\n").length} editor preload hints)`,
);
// The manifest is a build artefact only; don't ship it in the image.
rmSync(manifestDir, { recursive: true, force: true });

const { render } = await import(join(ROOT, "dist-ssr", "entry-server.js"));
const landingHtml = render();

// LCP image of the landing hero: preloaded so the browser fetches it
// before the CSS and the entry chunk are parsed. Do not preload the
// heading font (Newsreader, 132 KB) here as well: on a slow 4G phone it
// competes with the hero image and pushed LCP back by ~0.6 s.
// Same srcset and sizes as the hero's AVIF <source>, or the browser would
// fetch the image twice. Browsers without AVIF skip it (type) and still
// get the WebP from the <picture>, unpreloaded.
const heroPreload = `<link rel="preload" as="image" type="image/avif" imagesrcset="${exampleAvifSrcSet(HERO_IMAGE)}" imagesizes="${HERO_IMAGE_SIZES}" fetchpriority="high">`;
const landingDoc = builtHtml
  .replace(ROUTE_PRELOADS_MARKER, heroPreload)
  .replace('<div id="root"></div>', `<div id="root">${landingHtml}</div>`);
writeFileSync(indexPath, landingDoc);
console.log(`Injected pre-rendered landing markup into dist/index.html (${landingHtml.length} chars)`);
