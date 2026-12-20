import { expect, test } from "bun:test";
import sharp from "sharp";
import { posterPixelSize } from "../src/features/export/domain/posterSize";
import { planTiles } from "../src/features/export/domain/tilePlan";
import { createPngEncoder } from "../src/features/export/infrastructure/pngEncoder";
import {
  projectMarkerToCanvas,
  unprojectFromCanvas,
} from "../src/features/markers/infrastructure/projection";

// The shop sells "PNG a 300 ppp". Until Dec 2026 every file was capped at
// 8.5 megapixels: 214 ppp for a 30x40 and 125 ppp for a 50x70.

test("the poster file has 300 pixels per inch at every size sold", () => {
  expect(posterPixelSize(30, 40)).toEqual({ width: 3543, height: 4724 });
  expect(posterPixelSize(50, 70)).toEqual({ width: 5906, height: 8268 });
});

// Map width in CSS px: usual desktop, wide desktop, smallest phone.
for (const cssWidth of [3300, 4411, 3187]) {
  for (const { width, height } of [posterPixelSize(30, 40), posterPixelSize(50, 70)]) {
    test(`${width}x${height} from a ${cssWidth}px map: tiles cover the poster without drifting`, () => {
      const plan = planTiles({ width, height, pixelRatio: width / cssWidth });

      const covered = plan.rows.reduce((sum, row) => sum + row.height, 0);
      expect(covered).toBe(height);
      expect(plan.columns.length * plan.tilePx).toBeGreaterThanOrEqual(width);

      // MapLibre only takes whole CSS pixels; the canvas must come out whole too.
      expect(Number.isInteger(plan.tileCssPx)).toBe(true);
      expect(plan.tileCssPx * plan.pixelRatio).toBeCloseTo(plan.tilePx, 6);
      // 4096 is the largest canvas every phone can draw.
      expect(plan.tilePx * plan.supersample).toBeLessThanOrEqual(4096);
      expect(plan.pixelRatio * plan.supersample).toBeGreaterThanOrEqual(1);
      // Same framing as the preview, to a fraction of a millimetre.
      expect(Math.abs(width / plan.pixelRatio - cssWidth)).toBeLessThan(1);
    });
  }
}

test("a point of the poster converts to coordinates and back, also on a rotated map", () => {
  for (const bearingDeg of [0, 37, -120]) {
    const view = { centerLat: 40.4168, centerLon: -3.7038, zoom: 14.3, bearingDeg, canvasWidth: 3300, canvasHeight: 4400 };
    const { lat, lon } = unprojectFromCanvas(512, 3900, view);
    const { x, y } = projectMarkerToCanvas(lat, lon, view);
    expect(x).toBeCloseTo(512, 3);
    expect(y).toBeCloseTo(3900, 3);
  }
});

test("the PNG written in strips is a valid image with the same pixels and its real density", async () => {
  const width = 301;
  const height = 200;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      // Flat areas, gradients and noise, so that every row filter gets used.
      rgba[i] = y < 60 ? 20 : x % 256;
      rgba[i + 1] = y < 120 ? y : (x * 7919 + y * 104729) % 256;
      rgba[i + 2] = (x + y) % 256;
      rgba[i + 3] = 255;
    }
  }

  const encoder = createPngEncoder(width, height, 300);
  for (const [from, to] of [[0, 77], [77, 78], [78, height]]) {
    await encoder.writeRows(rgba.subarray(from * width * 4, to * width * 4));
  }
  const blob = await encoder.finish();

  expect(blob.type).toBe("image/png");
  const image = sharp(Buffer.from(await blob.arrayBuffer()));
  const meta = await image.metadata();
  expect([meta.width, meta.height, meta.channels, meta.density]).toEqual([width, height, 3, 300]);
  const decoded = await image.ensureAlpha().raw().toBuffer();
  expect(Buffer.compare(decoded, Buffer.from(rgba.buffer))).toBe(0);
});

test("an incomplete PNG is an error, never a cut-off file", async () => {
  const encoder = createPngEncoder(10, 10, 300);
  await encoder.writeRows(new Uint8ClampedArray(10 * 4 * 4));
  await expect(encoder.finish()).rejects.toThrow();
});

test("the second city is framed like the first: the chosen distance from centre to side", async () => {
  const { secondCityView } = await import("../src/features/checkout/infrastructure/secondCityExporter");
  const distanceMeters = 4000;
  const target = { lat: 41.3874, lon: 2.1686, city: "Barcelona", country: "España" };
  const view = secondCityView(target, { style: {} as never, distanceMeters, widthCm: 30, heightCm: 40, mapShape: "full" });

  const metersPerPx = (40_075_016.686 * Math.cos((target.lat * Math.PI) / 180)) / (512 * 2 ** view.zoom);
  expect((view.width / 2) * metersPerPx).toBeCloseTo(distanceMeters, -2);
  expect(view.height / view.width).toBeCloseTo(40 / 30, 3);
});
