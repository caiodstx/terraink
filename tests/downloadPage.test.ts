import { beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { CITIES } from "../src/data/cities";

const PAGE = "/mapa/para-imprimir/";
const read = (path: string) => readFileSync(`public${path}index.html`, "utf8");

beforeAll(() => {
  const run = Bun.spawnSync(["bun", "run", "scripts/generate-city-pages.mjs"]);
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
});

/** Parsed JSON-LD blocks of a page: a broken one would throw here. */
const jsonLd = (html: string): any[] =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test("the download page has its prices, real sizes and structured data", () => {
  const html = read(PAGE);
  expect(html).toContain(`<link rel="canonical" href="https://mapagrama.com${PAGE}" />`);
  expect(html.match(/<h1>/g)).toHaveLength(1);
  for (const text of ["12 €", "15 €", "3543 × 4724 px", "5906 × 8268 px"]) expect(html).toContain(text);
  expect(html).toContain("/crear?formato=digital");
  // Search results cut longer ones.
  expect(html.match(/<title>(.*?)<\/title>/)![1].length).toBeLessThanOrEqual(60);
  expect(html.match(/name="description" content="(.*?)"/)![1].length).toBeLessThanOrEqual(160);

  const product = jsonLd(html).find((d) => d["@type"] === "Product");
  expect(product.offers).toMatchObject({ lowPrice: "12.00", highPrice: "15.00", offerCount: 2 });
  // A file isn't shipped.
  expect(product.offers.shippingDetails).toBeUndefined();
});

test("every city page offers the file, links to the download page and is in the sitemap", () => {
  for (const city of CITIES) {
    const html = read(`/mapa/${city.slug}/`);
    expect(html).toContain(`href="${PAGE}"`);
    expect(html).toContain(`descargar el mapa de ${city.name}`);
    jsonLd(html);
  }
  expect(readFileSync("public/sitemap.xml", "utf8")).toContain(`<loc>https://mapagrama.com${PAGE}</loc>`);
});

test("the Christmas page offers the file to whoever is out of time", () => {
  const html = read("/regalo-navidad/");
  expect(html).toContain(`href="${PAGE}"`);
  expect(html).toContain("Reyes");
  expect(read("/regalo-boda/")).not.toContain("Reyes");
});
