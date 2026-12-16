import { afterEach, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { FONT_OPTIONS } from "../src/core/config";
import { ensurePosterFonts } from "../src/core/fonts/posterFonts";
import { drawPosterText } from "../src/features/poster/infrastructure/renderer/typography";

// The default poster font used to be named in the code but never loaded, so
// each poster was printed in whatever font the buyer's device had.

const root = `${import.meta.dir}/..`;

/** "<style> <weight> <family>" of every text the real renderer draws with the default font. */
function fontsDrawn(): string[] {
  const fonts = new Set<string>();
  const ctx = {
    font: "",
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    fillText() {
      const [, italic, weight, family] = this.font.match(/^(italic )?(\d+) [\d.]+px "([^"]+)"/)!;
      fonts.add(`${italic ? "italic" : "normal"} ${weight} ${family}`);
    },
  };
  drawPosterText(
    ctx as unknown as CanvasRenderingContext2D, 2525, 3367, {}, { lat: 0, lon: 0 },
    "Ávila", "España", "", true, false, true, "para Teresa",
  );
  return [...fonts];
}

test("every default poster font is self-hosted in the style and weight it is drawn with", () => {
  const css = readFileSync(`${root}/src/styles/poster-fonts.css`, "utf8");
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => {
    const read = (prop: string) => body.match(new RegExp(`${prop}:\\s*([^;]+);`))![1].replaceAll('"', "");
    const [min, max = min] = read("font-weight").split(" ").map(Number);
    return { family: read("font-family"), style: read("font-style"), min, max, file: body.match(/url\("([^"]+)"\)/)![1] };
  });

  for (const face of faces) expect(existsSync(`${root}/public${face.file}`)).toBe(true);
  for (const font of fontsDrawn()) {
    const [, style, weight, family] = font.match(/^(\w+) (\d+) (.+)$/)!;
    // Arimo has no light cut: 300 is drawn with its lightest one, 400.
    const wanted = family === "Arimo" ? Math.max(400, Number(weight)) : Number(weight);
    const match = faces.some((f) => f.family === family && f.style === style && f.min <= wanted && wanted <= f.max);
    expect(`${font}: ${match}`).toBe(`${font}: true`);
  }
});

test("the font picker names the default font that is really drawn", () => {
  expect(FONT_OPTIONS.find((option) => option.value === "")!.label).toContain("Arimo");
  expect(fontsDrawn()).toContain("normal 700 Arimo");
});

const realDocument = globalThis.document;
afterEach(() => {
  globalThis.document = realDocument;
});

test("exporting waits for every default font, including the poster's own letters", async () => {
  const loaded: string[] = [];
  globalThis.document = {
    fonts: {
      load: async (font: string, text: string) => {
        await Promise.resolve();
        loaded.push(`${font} | ${text}`);
      },
    },
  } as unknown as Document;

  await ensurePosterFonts("", "Łódź");

  for (const font of fontsDrawn()) {
    const [, style, weight, family] = font.match(/^(\w+) (\d+) (.+)$/)!;
    expect(loaded).toContain(`${style} ${weight} 16px "${family}" | ŁódźŁÓDŹ`);
  }
});
