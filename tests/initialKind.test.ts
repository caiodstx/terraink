import { expect, test } from "bun:test";
import { initialPosterKind } from "../src/features/checkout/domain/initialKind";

test("links to the digital file open the purchase on it; any other link, on the framed poster", () => {
  expect(initialPosterKind("?formato=digital")).toBe("digital");
  expect(initialPosterKind("?lat=1&lon=2&city=Gij%C3%B3n&formato=digital")).toBe("digital");
  expect(initialPosterKind("")).toBe("framed");
  expect(initialPosterKind("?formato=otro")).toBe("framed");
});
