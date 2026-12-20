import { expect, test } from "bun:test";
import { generateMapStyle } from "../src/features/map/infrastructure/maplibreStyle";
import { applyThemeColorOverrides } from "../src/features/theme/domain/colorPaths";
import { getTheme, themeNames } from "../src/features/theme/infrastructure/themeRepository";

function landcoverColor(theme: ReturnType<typeof getTheme>): unknown {
  const layer = generateMapStyle(theme).layers.find((l) => l.id === "landcover") as any;
  return layer.paint["fill-color"];
}

test("the realistic style paints beaches apart from the vegetation", () => {
  const theme = getTheme("realistic");
  expect(theme.name).toBe("Realista");
  const { sand } = theme.map.landcoverByClass!;
  expect(sand).not.toBe(theme.map.landcover);
  const expression = landcoverColor(theme) as unknown[];
  expect(expression.slice(0, 2)).toEqual(["match", ["get", "class"]]);
  expect(expression[expression.indexOf("sand") + 1]).toBe(sand);
  expect(expression.at(-1)).toBe(theme.map.landcover);
});

test("a colour changed by the customer keeps the beaches", () => {
  const theme = applyThemeColorOverrides(getTheme("realistic"), { "map.landcover": "#123456" });
  const expression = landcoverColor(theme) as unknown[];
  expect(expression).toContain("sand");
  expect(expression.at(-1)).toBe("#123456");
});

test("every other style keeps its single vegetation colour", () => {
  for (const name of themeNames.filter((n) => n !== "realistic")) {
    const theme = getTheme(name);
    expect(landcoverColor(theme)).toBe(theme.map.landcover);
  }
});
