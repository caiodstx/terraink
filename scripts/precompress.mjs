// Writes a .gz copy next to every compressible static file in dist/, for
// nginx's gzip_static (nginx.conf): the origin then sends the smaller file
// without compressing it on every request. Last step of `bun run build`.
//
// HTML is left out on purpose: nginx injects the analytics tag into it with
// sub_filter, which cannot edit a pre-compressed body, so HTML is gzipped
// on the fly after the injection instead (gzip on, also in nginx.conf).
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync, constants } from "node:zlib";

const DIST = fileURLToPath(new URL("../dist/", import.meta.url));
const EXTENSIONS = /\.(js|mjs|css|svg|json|webmanifest|xml|txt)$/;
// Below this, the gzip header and the extra request header cost more than
// they save; nginx's dynamic gzip uses the same floor (gzip_min_length).
const MIN_BYTES = 1024;

async function* files(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (EXTENSIONS.test(entry.name)) yield path;
  }
}

let count = 0;
let before = 0;
let after = 0;
for await (const path of files(DIST)) {
  if ((await stat(path)).size < MIN_BYTES) continue;
  const raw = await readFile(path);
  const gz = gzipSync(raw, { level: constants.Z_BEST_COMPRESSION });
  // Not worth a second file if it barely shrinks.
  if (gz.length > raw.length * 0.9) continue;
  await writeFile(`${path}.gz`, gz);
  count += 1;
  before += raw.length;
  after += gz.length;
}

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`Pre-compressed ${count} files for gzip_static: ${kb(before)} -> ${kb(after)}`);
