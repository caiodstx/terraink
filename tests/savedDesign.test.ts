import { afterEach, beforeEach, expect, test } from "bun:test";
import { posterReducer, type PosterState } from "../src/features/poster/application/posterReducer";
import { DEFAULT_FORM } from "../src/features/poster/ui/PosterContext";
import { applyThemeColorOverrides } from "../src/features/theme/domain/colorPaths";
import { getTheme } from "../src/features/theme/infrastructure/themeRepository";
import {
  designToSend,
  loadSavedDesign,
  storeSentDesign,
} from "../src/features/poster/infrastructure/savedDesign";

let stored: string | null;
let full = false;
beforeEach(() => {
  stored = null;
  full = false;
  (globalThis as any).window = {
    location: { search: "" },
    localStorage: {
      getItem: () => stored,
      setItem: (_key: string, value: string) => {
        if (full) throw new Error("QuotaExceededError");
        stored = value;
      },
    },
  };
});
afterEach(() => void delete (globalThis as any).window);

const PNG = "data:image/png;base64,iVBORw0KGgo=";
const icon = (id: string, extra: object = {}) =>
  ({ id, label: "Casa", source: "custom", kind: "image", dataUrl: PNG, tintWithMarkerColor: false, ...extra }) as const;
const marker = (iconId: string) => ({ id: `m-${iconId}`, lat: 43.5, lon: -5.6, iconId, size: 24, color: "#111111" });
const state = {
  form: { ...DEFAULT_FORM, displayCity: "Gijón", dedicationText: "Para mamá" },
  customColors: { "ui.bg": "#ffffff" },
  markers: [marker("mine")],
  customMarkerIcons: [icon("mine"), icon("never-used")],
  routes: [],
} as unknown as PosterState;

/** What the API gives back: the same JSON it was sent. */
const travel = (design: object) => JSON.parse(JSON.stringify(design));

test("a design sent by email opens the same on another device", () => {
  expect(storeSentDesign(travel(designToSend(state)))).toBe(true);
  const opened = loadSavedDesign()!;
  expect(opened.form).toEqual(state.form);
  expect(opened.customColors).toEqual(state.customColors);
  expect(opened.markers).toEqual(state.markers);
  expect(opened.customMarkerIcons).toEqual([icon("mine")]);
});

test("icons the design doesn't use stay on the customer's device", () => {
  expect(JSON.stringify(designToSend(state))).not.toContain("never-used");
});

test("a link opened weeks later still works: the time counts from when it is opened", () => {
  const weeksAgo = { ...travel(designToSend(state)), savedAt: Date.now() - 25 * 24 * 60 * 60 * 1000 };
  expect(storeSentDesign(weeksAgo)).toBe(true);
  expect(loadSavedDesign()).not.toBeNull();
});

test("a crafted link can't run code or call other servers through a marker icon", () => {
  const evil = [
    icon("svg", { kind: "svg", dataUrl: undefined, svgMarkup: "<img src=x onerror=alert(1)>" }),
    icon("both", { svgMarkup: "<script>alert(1)</script>" }),
    icon("css", { dataUrl: "data:image/png;base64,AA), url(https://evil.test/x" }),
    icon("remote", { dataUrl: "https://evil.test/x.png" }),
    icon("html", { dataUrl: "data:text/html;base64,PHNjcmlwdD4=" }),
    null,
  ];
  storeSentDesign({ ...travel(designToSend(state)), customMarkerIcons: evil });
  expect(loadSavedDesign()!.customMarkerIcons).toEqual([icon("both")]);
  expect(stored).not.toContain("alert");
  expect(stored).not.toContain("evil.test");
});

test("a crafted link can't reach the page's own objects through a colour", () => {
  const customColors = { "ui.bg": "#ffffff", "map.roads.major": "#000000", "__proto__.hacked": "yes", "ui.__proto__.hacked": "yes" };
  storeSentDesign({ ...travel(designToSend(state)), customColors });
  const colors = loadSavedDesign()!.customColors;
  applyThemeColorOverrides(getTheme(DEFAULT_FORM.theme), colors);
  expect(({} as any).hacked).toBeUndefined();
  expect(colors).toEqual({ "ui.bg": "#ffffff", "map.roads.major": "#000000" });
});

test("an answer that isn't a design is refused and leaves the saved one alone", () => {
  storeSentDesign(travel(designToSend(state)));
  const before = stored;
  for (const junk of [null, "x", {}, { v: 1 }, { v: 2, form: DEFAULT_FORM }]) expect(storeSentDesign(junk)).toBe(false);
  expect(stored).toBe(before);
});

test("says so when this browser can't keep the design", () => {
  full = true;
  expect(storeSentDesign(travel(designToSend(state)))).toBe(false);
});

test("the icons of an opened design survive loading this browser's own", () => {
  const next = posterReducer(state, { type: "SET_CUSTOM_MARKER_ICONS", icons: [icon("local"), icon("mine")] as never });
  expect(next.customMarkerIcons.map((i) => i.id)).toEqual(["local", "mine", "never-used"]);
});
