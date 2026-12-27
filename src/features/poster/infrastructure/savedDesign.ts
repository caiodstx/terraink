import type { PosterState } from "../application/posterReducer";
import type { MarkerIconDefinition } from "@/features/markers/domain/types";
import { DISPLAY_PALETTE_KEYS } from "@/features/theme/domain/types";

/**
 * Keeps the customer's design across the Stripe round-trip.
 *
 * The editor state lived only in memory, so cancelling on Stripe's page
 * and clicking "Volver al editor" dropped people into a fresh Madrid
 * poster — their city, style, text and markers gone at the exact moment
 * they had shown intent to buy. useCheckout saves the design right before
 * redirecting; /pedido/cancelado links to /crear?restaurar=1, which
 * PosterProvider reads on first render.
 *
 * A design the customer emailed to themselves comes back the same way:
 * OpenSentDesign downloads it, stores it here and goes on to that address.
 */

const STORAGE_KEY = "mapagrama:diseno-guardado";
const RESTORE_PARAM = "restaurar";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const VERSION = 1;

type SavedFields = Pick<
  PosterState,
  "form" | "customColors" | "markers" | "customMarkerIcons" | "routes"
>;

interface SavedDesign extends SavedFields {
  v: number;
  savedAt: number;
}

/** Returns false when this browser can't keep it (quota, private mode). */
function store(fields: SavedFields): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: VERSION, savedAt: Date.now(), ...fields }));
    return true;
  } catch {
    return false;
  }
}

export function saveDesign({ form, customColors, markers, customMarkerIcons, routes }: PosterState): void {
  // Losing the backup must never block checkout.
  store({ form, customColors, markers, customMarkerIcons, routes });
}

/** The design as it is emailed. Icons it doesn't use stay on the customer's device. */
export function designToSend({ form, customColors, markers, customMarkerIcons, routes }: PosterState) {
  const used = new Set(markers.map((marker) => marker.iconId));
  return {
    v: VERSION,
    form,
    customColors,
    markers,
    customMarkerIcons: customMarkerIcons.filter((icon) => used.has(icon.id)),
    routes,
  };
}

/** Keeps a design that came from a link, for RESTORE_DESIGN_PATH to open. */
export function storeSentDesign(received: unknown): boolean {
  const fields = readFields(received);
  return fields !== null && store(fields);
}

const IMAGE_DATA_URL = /^data:image\/[\w.+-]+;base64,[A-Za-z0-9+/=]+$/;

/**
 * Icons are rebuilt from the fields an uploaded one has. Anybody can write a
 * link to a design: with svgMarkup it would put its own HTML in our page, and
 * dataUrl goes inside a CSS url().
 */
function readIcons(icons: unknown): MarkerIconDefinition[] {
  if (!Array.isArray(icons)) return [];
  return icons
    .filter((icon) => icon?.kind === "image" && IMAGE_DATA_URL.test(icon.dataUrl))
    .map((icon) => ({
      id: String(icon.id),
      label: String(icon.label),
      source: "custom",
      kind: "image",
      dataUrl: icon.dataUrl,
      tintWithMarkerColor: Boolean(icon.tintWithMarkerColor),
    }));
}

/** Only the theme's own colours: a path like "__proto__.x" would be written into every object of the page. */
function readColors(colors: unknown): Record<string, string> {
  const known: string[] = DISPLAY_PALETTE_KEYS;
  return Object.fromEntries(Object.entries(colors ?? {}).filter(([path]) => known.includes(path)));
}

function readFields(value: unknown): SavedFields | null {
  const design = value as Partial<SavedDesign> | null;
  if (design?.v !== VERSION || typeof design.form?.latitude !== "string") return null;
  return {
    form: design.form,
    customColors: readColors(design.customColors),
    markers: Array.isArray(design.markers) ? design.markers : [],
    customMarkerIcons: readIcons(design.customMarkerIcons),
    routes: Array.isArray(design.routes) ? design.routes : [],
  };
}

export function loadSavedDesign(): SavedFields | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedDesign>;
    if (typeof parsed.savedAt !== "number" || Date.now() - parsed.savedAt > MAX_AGE_MS) return null;
    return readFields(parsed);
  } catch {
    return null;
  }
}

export function hasSavedDesign(): boolean {
  return loadSavedDesign() !== null;
}

/** True when /crear was opened with ?restaurar=1 and there is a design to restore. */
export function isRestoringDesign(): boolean {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  return params.get(RESTORE_PARAM) === "1" && hasSavedDesign();
}

export const RESTORE_DESIGN_PATH = `/crear?${RESTORE_PARAM}=1`;

/** Lazy initializer for PosterProvider's useReducer. */
export function withRestoredDesign(initial: PosterState): PosterState {
  if (!isRestoringDesign()) return initial;
  const saved = loadSavedDesign();
  if (!saved) return initial;
  return {
    ...initial,
    form: { ...initial.form, ...saved.form },
    customColors: saved.customColors,
    markers: saved.markers,
    customMarkerIcons: saved.customMarkerIcons,
    routes: saved.routes,
    displayNameOverrides: { city: true, country: true },
  };
}
