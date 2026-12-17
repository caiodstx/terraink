import { expect, test } from "bun:test";
import { planWatermark } from "../src/features/export/infrastructure/previewWatermark";

// 30x40 and 50x70 free previews, and a landscape one.
for (const [width, height] of [[850, 1134], [1417, 1984], [1134, 850]]) {
  const fontSize = width * 0.036;
  const textWidth = fontSize * 15;
  const marks = planWatermark({ width, height, textWidth, fontSize });

  test(`no copy of the watermark touches another (${width}x${height})`, () => {
    for (const a of marks) {
      for (const b of marks) {
        if (a === b) continue;
        const apart = Math.abs(a.x - b.x) >= textWidth + fontSize || Math.abs(a.y - b.y) >= fontSize * 2;
        expect(apart).toBe(true);
      }
    }
  });

  test(`the watermark reaches the four corners (${width}x${height})`, () => {
    const reach = Math.hypot(width, height) / 2;
    const xs = marks.map((m) => m.x);
    const ys = marks.map((m) => m.y);
    expect(Math.min(...xs)).toBeLessThanOrEqual(-reach);
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(reach);
    expect(Math.min(...ys)).toBeLessThanOrEqual(-reach);
    expect(Math.max(...ys)).toBeGreaterThanOrEqual(reach);
  });
}
