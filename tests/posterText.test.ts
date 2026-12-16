import { expect, test } from "bun:test";
import { resolveCanvasSize } from "../src/features/poster/infrastructure/renderer/canvas";
import { drawPosterText } from "../src/features/poster/infrastructure/renderer/typography";
import { CM_PER_INCH } from "../src/core/config";

// What the buyer sees (72 dpi: buy modal, free preview, emails) must have
// the proportions of what Gelato prints (300 dpi). A minimum text size once
// made the low-res title almost twice as wide, cutting off even "BARCELONA".

/** Runs the real renderer and returns each drawn text's font size as a fraction of the poster width. */
function textSizes(widthCm: number, heightCm: number, dpi: number): Record<string, number> {
  const { width, height } = resolveCanvasSize(widthCm / CM_PER_INCH, heightCm / CM_PER_INCH, dpi);
  const sizes: Record<string, number> = {};
  const ctx = {
    font: "",
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    fillText(text: string) {
      sizes[text] = parseFloat(this.font.match(/([\d.]+)px/)![1]) / width;
    },
  };
  drawPosterText(
    ctx as unknown as CanvasRenderingContext2D,
    width,
    height,
    { ui: { text: "#ffffff" }, map: { land: "#000000" } },
    { lat: 40.6386, lon: -4.0105 },
    "Collado Villalba",
    "España",
    "",
    true,
    false,
    true,
    "para Teresa",
  );
  return sizes;
}

for (const [widthCm, heightCm] of [[30, 40], [50, 70]]) {
  test(`${widthCm}x${heightCm}: low-res text keeps the proportions of the print file`, () => {
    const print = textSizes(widthCm, heightCm, 300);
    const preview = textSizes(widthCm, heightCm, 72);

    expect(Object.keys(preview)).toHaveLength(6);
    for (const [text, size] of Object.entries(print)) {
      expect(preview[text]).toBeCloseTo(size, 4);
    }
  });
}
