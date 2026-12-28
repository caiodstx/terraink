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
    expect(html).not.toMatch(/Producción en\s+España/);
    jsonLd(html);
  }
  expect(readFileSync("public/sitemap.xml", "utf8")).toContain(`<loc>https://mapagrama.com${PAGE}</loc>`);
});

test("no page in the sitemap has a description that search results cut", () => {
  const paths = [...readFileSync("public/sitemap.xml", "utf8").matchAll(/<loc>https:\/\/mapagrama\.com(\/.+?)<\/loc>/g)].map((m) => m[1]);
  expect(paths.length).toBeGreaterThan(CITIES.length);
  const tooLong = paths.filter((path) => read(path).match(/name="description" content="(.*?)"/)![1].length > 160);
  expect(tooLong).toEqual([]);
});

test("the landing describes the product once, in index.html", () => {
  expect(readFileSync("index.html", "utf8").match(/"@type": "Product"/g)).toHaveLength(1);
  expect(readFileSync("src/features/landing/ui/LandingPage.tsx", "utf8")).not.toMatch(/"@type": "Product"/);
});

test("the Christmas page offers the file to whoever is out of time", () => {
  const html = read("/regalo-navidad/");
  expect(html).toContain(`href="${PAGE}"`);
  expect(html).toContain("¿Y si ya no llega para Navidad?");
  expect(html).toContain('href="/regalo-reyes/"');
  expect(read("/regalo-boda/")).not.toContain("¿Y si ya no llega para Navidad?");
});

test("the Reyes page gives the ways to make the 6th and is in the sitemap", () => {
  const html = read("/regalo-reyes/");
  expect(html).toContain("¿Llega para el 6 de enero?");
  expect(html).toContain(`href="${PAGE}"`);
  expect(html).toContain('href="/regalo-en-camino/"');
  jsonLd(html);
  expect(read("/regalo-boda/")).not.toContain("¿Llega para el 6 de enero?");
  expect(readFileSync("public/sitemap.xml", "utf8")).toContain("<loc>https://mapagrama.com/regalo-reyes/</loc>");
});

test("the San Valentín page says how to make the 14th and is in the sitemap", () => {
  const html = read("/regalo-san-valentin/");
  expect(html).toContain("¿Llega para el 14 de febrero?");
  expect(html).toContain(`href="${PAGE}"`);
  expect(html.match(/<title>(.*?)<\/title>/)![1].length).toBeLessThanOrEqual(65);
  jsonLd(html);
  expect(read("/regalo-boda/")).not.toContain("¿Llega para el 14 de febrero?");
  expect(readFileSync("public/sitemap.xml", "utf8")).toContain("<loc>https://mapagrama.com/regalo-san-valentin/</loc>");
});

test("the printable card is kept out of search", () => {
  const html = read("/regalo-en-camino/");
  expect(html).toContain('content="noindex, follow"');
  expect(html).toContain("window.print()");
  expect(readFileSync("public/sitemap.xml", "utf8")).not.toContain("regalo-en-camino");
});
