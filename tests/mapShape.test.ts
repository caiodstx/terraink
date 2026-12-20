import { expect, test } from "bun:test";
import { mapShapeBox, mapShapeMaskPath, type MapShape } from "../src/features/poster/domain/mapShape";
import { CITY_FONT_BASE_PX, TEXT_CITY_Y_RATIO, TEXT_DIMENSION_REFERENCE_PX } from "../src/features/poster/domain/textLayout";
import { DEFAULT_FORM } from "../src/features/poster/ui/PosterContext";
import { withRestoredDesign } from "../src/features/poster/infrastructure/savedDesign";
import type { PosterState } from "../src/features/poster/application/posterReducer";
import { secondCityView } from "../src/features/checkout/infrastructure/secondCityExporter";
import { projectMarkerToCanvas } from "../src/features/markers/infrastructure/projection";

const CUT_SHAPES: MapShape[] = ["circle", "frame"];

for (const [width, height] of [[30, 40], [50, 70]]) {
  for (const shape of CUT_SHAPES) {
    test(`${shape} on a ${width}x${height}: centred, with a margin and clear of the title`, () => {
      const box = mapShapeBox(shape, width, height)!;
      expect(box.x + box.width / 2).toBeCloseTo(width / 2);
      // Wider than the widest frame border (2 cm), which covers the edge of the print.
      expect(box.x).toBeGreaterThan(2);
      expect(box.y).toBeGreaterThan(2);
      const titleTop = height * TEXT_CITY_Y_RATIO - (CITY_FONT_BASE_PX / TEXT_DIMENSION_REFERENCE_PX) * width / 2;
      expect(box.y + box.height).toBeLessThan(titleTop);
    });

    test(`${shape} on a ${width}x${height}: the second city is in the middle of the shape`, () => {
      const target = { lat: 41.3874, lon: 2.1686, city: "Barcelona", country: "España" };
      const view = secondCityView(target, {
        style: {} as never, distanceMeters: 4000, widthCm: width, heightCm: height, mapShape: shape,
      });
      const { x, y } = projectMarkerToCanvas(target.lat, target.lon, {
        centerLat: view.center.lat, centerLon: view.center.lon, zoom: view.zoom,
        bearingDeg: 0, canvasWidth: view.width, canvasHeight: view.height,
      });
      const box = mapShapeBox(shape, view.width, view.height)!;
      expect(x).toBeCloseTo(box.x + box.width / 2, 1);
      expect(y).toBeCloseTo(box.y + box.height / 2, 1);
    });
  }
}

test("the circle is round and the frame is taller than wide", () => {
  const circle = mapShapeBox("circle", 50, 70)!;
  expect(circle.width).toBeCloseTo(circle.height);
  const frame = mapShapeBox("frame", 30, 40)!;
  expect(frame.height).toBeGreaterThan(frame.width);
});

test("the full map has nothing cut off", () => {
  expect(mapShapeBox("full", 30, 40)).toBeNull();
  expect(mapShapeMaskPath("full", 30, 40)).toBeNull();
});

test("a design saved before the shapes existed opens with the full map", () => {
  const { mapShape: _new, ...oldForm } = DEFAULT_FORM;
  const saved = JSON.stringify({ v: 1, savedAt: Date.now(), form: { ...oldForm, displayCity: "Gijón" } });
  (globalThis as any).window = {
    location: { search: "?restaurar=1" },
    localStorage: { getItem: () => saved },
  };
  try {
    const state = withRestoredDesign({ form: DEFAULT_FORM } as PosterState);
    expect(state.form.displayCity).toBe("Gijón");
    expect(state.form.mapShape).toBe("full");
  } finally {
    delete (globalThis as any).window;
  }
});
