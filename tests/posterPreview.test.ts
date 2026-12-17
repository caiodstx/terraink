import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { FRAME_PROFILE, posterInRoom, ROOM } from "../src/features/checkout/domain/posterPreview";
import { FIT, zoomAt } from "../src/features/checkout/domain/zoom";

test("in the room, the poster keeps its real size against the wall", () => {
  const room = { image: "", width: 1000, height: 2000, widthCm: 200, posterX: 0.5, posterY: 0.4, viewY: 0.4 };
  expect(posterInRoom(room, { width: 50, height: 70 })).toEqual({ left: "50%", top: "40%", width: "25%" });
  expect(posterInRoom(room, { width: 30, height: 40 }).width).toBe("15%");
});

test("the biggest poster fits in the room photo", () => {
  const cmPerPx = ROOM.widthCm / ROOM.width;
  const centerY = ROOM.posterY * ROOM.height * cmPerPx;
  expect(centerY - 35).toBeGreaterThan(5);
  expect(existsSync(`public${ROOM.image}`)).toBe(true);
});

test("every frame has its picture, without the empty margin that split the shadow from the frame", () => {
  for (const { image, bandPx, bandCm } of Object.values(FRAME_PROFILE)) {
    expect(existsSync(`public${image}`)).toBe(true);
    expect(bandPx).toBeGreaterThan(0);
    expect(bandCm).toBeLessThan(2);
  }
});

const stage = { width: 400, height: 600 };

test("zooming keeps the touched point under the finger", () => {
  const view = zoomAt(FIT, 2, { x: 50, y: -40 }, stage);
  // The point of the picture at (50, -40) before is still there after.
  expect(50 - view.x).toBeCloseTo((50 - FIT.x) * 2);
  expect(-40 - view.y).toBeCloseTo((-40 - FIT.y) * 2);
});

test("the picture never leaves the stage, and zooming out centres it", () => {
  const corner = zoomAt(FIT, 3, { x: 200, y: 300 }, stage);
  expect(corner).toEqual({ scale: 3, x: -400, y: -600 });
  expect(zoomAt({ scale: 3, x: -900, y: 0 }, 3, { x: 0, y: 0 }, stage).x).toBe(-400);
  expect(zoomAt(corner, 0.5, { x: 0, y: 0 }, stage)).toEqual(FIT);
  expect(zoomAt(FIT, 99, { x: 0, y: 0 }, stage).scale).toBe(4);
});
