import type { PosterState } from "../application/posterReducer";

/**
 * Keeps the customer's design across the Stripe round-trip.
 *
 * The editor state lived only in memory, so cancelling on Stripe's page
 * and clicking "Volver al editor" dropped people into a fresh Madrid
 * poster — their city, style, text and markers gone at the exact moment
 * they had shown intent to buy. useCheckout saves the design right before
 * redirecting; /pedido/cancelado links to /crear?restaurar=1, which
 * PosterProvider reads on first render.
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

export function saveDesign(state: PosterState): void {
  if (typeof window === "undefined") return;
  const payload: SavedDesign = {
    v: VERSION,
    savedAt: Date.now(),
    form: state.form,
    customColors: state.customColors,
    markers: state.markers,
    customMarkerIcons: state.customMarkerIcons,
    routes: state.routes,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Quota / private mode: losing the backup must never block checkout.
  }
}

export function loadSavedDesign(): SavedFields | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedDesign>;
    if (
      parsed.v !== VERSION ||
      typeof parsed.savedAt !== "number" ||
      Date.now() - parsed.savedAt > MAX_AGE_MS ||
      !parsed.form ||
      typeof parsed.form.latitude !== "string"
    ) {
      return null;
    }
    return {
      form: parsed.form,
      customColors: parsed.customColors ?? {},
      markers: Array.isArray(parsed.markers) ? parsed.markers : [],
      customMarkerIcons: Array.isArray(parsed.customMarkerIcons)
        ? parsed.customMarkerIcons
        : [],
      routes: Array.isArray(parsed.routes) ? parsed.routes : [],
    };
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
