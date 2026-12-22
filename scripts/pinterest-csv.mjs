// Writes the CSV for Pinterest's bulk upload (Settings > Import content,
// 200 pins at most) from the images in assets-src/pinterest-final/, each one
// linked to its /mapa/<slug>/ page. The images must already be public at
// IMAGE_BASE. Dates are UTC; Pinterest publishes a pin at once without one.
//
// Run: bun run pinterest:csv -- "<board name>" <first day, YYYY-MM-DD>
import { readdirSync, writeFileSync } from "node:fs";
import { CITIES } from "../src/data/cities.ts";
import { STYLES } from "../src/data/styles.ts";

const IMAGE_BASE = "https://designs.mapagrama.com/pinterest/";
const HOURS = ["08:00", "12:00", "17:00", "20:00"]; // four pins a day
const DIR = new URL("../assets-src/pinterest-final/", import.meta.url);
const OUT = new URL("../assets-src/pinterest.csv", import.meta.url);

const [board, firstDay] = process.argv.slice(2);
if (!board || !/^\d{4}-\d{2}-\d{2}$/.test(firstDay ?? "")) {
  throw new Error('Usage: bun run pinterest:csv -- "<board name>" YYYY-MM-DD');
}

const files = new Set(readdirSync(DIR));
const cell = (value) => `"${value.replaceAll('"', '""')}"`;
const rows = [["Title", "Media URL", "Pinterest board", "Thumbnail", "Description", "Link", "Publish date", "Keywords"]];

for (const city of CITIES) {
  const matches = STYLES.flatMap((style) =>
    ["circle", "full", "frame"].map((shape) => ({ style, file: `${city.slug}-${style.slug}-${shape}.jpg` })),
  ).filter(({ file }) => files.has(file));
  if (matches.length !== 1) throw new Error(`${city.slug}: ${matches.length} images, expected 1`);
  const [{ style, file }] = matches;

  const i = rows.length - 1;
  const day = new Date(`${firstDay}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + Math.floor(i / HOURS.length));
  const title = `Mapa de ${city.name} en póster, estilo ${style.name}`;
  const description = `Póster de mapa de ${city.name} en estilo ${style.name}. Cambia la zona, los colores, la forma y el texto en mapagrama.com, y te lo enviamos impreso a casa.`;
  if (title.length > 100 || description.length > 500) throw new Error(`${city.slug}: text too long`);
  rows.push([
    title,
    IMAGE_BASE + file,
    board,
    "",
    description,
    `https://mapagrama.com/mapa/${city.slug}/`,
    `${day.toISOString().slice(0, 10)}T${HOURS[i % HOURS.length]}:00`,
    `mapa de ${city.name}, póster de mapa, mapa personalizado, decoración pared, regalo personalizado`,
  ]);
}

writeFileSync(OUT, rows.map((row) => row.map(cell).join(",")).join("\n") + "\n");
console.log(`${rows.length - 1} pins, last on ${rows.at(-1)[6]}`);
