import type { MapShape } from "@/features/poster/domain/mapShape";

export interface CityDeepLink {
  lat: number;
  lon: number;
  city: string;
  country: string;
  /** Optional theme id (see src/data/themes.json) — e.g. from /estilo/<slug>. */
  theme: string | null;
}

// Deep link from a city SEO landing page (see
// scripts/generate-city-pages.mjs's CTA hrefs, e.g. /crear?lat=...&lon=...
// &city=Valencia&country=Espa%C3%B1a). Read by both useGeolocation (to skip
// the browser geolocation prompt and init the map there) and
// StartupLocationModal (to skip the "choose a location" prompt entirely) —
// someone clicking "diseñar mi póster de Valencia" wants Valencia, not a
// prompt asking them to pick a location again.
export function readCityDeepLink(): CityDeepLink | null {
  const params = new URLSearchParams(window.location.search);
  const lat = Number(params.get("lat"));
  const lon = Number(params.get("lon"));
  const city = params.get("city");
  const country = params.get("country");
  if (!city || !country || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }
  return { lat, lon, city, country, theme: params.get("theme") };
}

// Theme-only deep link (/crear?theme=terracotta) — from the landing's style
// grid and hero "Diseñar con este estilo" buttons, which don't pick a city.
// The city deep link above already carries its own theme; this covers the
// case where only the style was chosen and location still comes from
// geolocation / the startup modal as usual.
// Map shape from a style example link (/crear?theme=realistic&shape=circle),
// so the editor opens looking like the example that was clicked.
export function readShapeParam(): MapShape | null {
  const shape = new URLSearchParams(window.location.search).get("shape");
  return shape === "full" || shape === "circle" || shape === "frame" ? shape : null;
}

export function readThemeParam(): string | null {
  const theme = new URLSearchParams(window.location.search).get("theme");
  return theme && /^[a-z0-9_]{1,40}$/.test(theme) ? theme : null;
}
