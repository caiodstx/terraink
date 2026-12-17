import type { StyleSpecification } from "maplibre-gl";
import type { ResolvedTheme } from "@/features/theme/domain/types";
import type { PosterView } from "@/features/export/domain/types";
import { exportPosterFile } from "@/features/export/infrastructure/posterFileExporter";
import { distanceToZoom } from "@/features/map/application/useMapSync";
import { MAP_OVERZOOM_SCALE } from "@/features/map/infrastructure/constants";
import { ensurePosterFonts } from "@/core/services";
import { CM_PER_INCH, DEFAULT_CONTAINER_PX } from "@/core/config";

export interface SecondCityTarget {
  lat: number;
  lon: number;
  city: string;
  country: string;
}

export interface SecondCityExportParams {
  style: StyleSpecification;
  distanceMeters: number;
  widthCm: number;
  heightCm: number;
  theme: ResolvedTheme;
  fontFamily: string;
  showPosterText: boolean;
  /** Fades at the top and bottom, as on the first poster. */
  showOverlay: boolean;
  dedicationText?: string;
  includeCredits: boolean;
}

// The editor's map on a desktop screen: every export scales its framing and
// its street widths from this size, so the second poster must use the same.
const VIEW_WIDTH_PX = DEFAULT_CONTAINER_PX * MAP_OVERZOOM_SCALE;

/** Same framing as the first poster: `distanceMeters` from the centre to each side. */
export function secondCityView(
  target: SecondCityTarget,
  params: Pick<SecondCityExportParams, "style" | "distanceMeters" | "widthCm" | "heightCm">,
): PosterView {
  return {
    style: params.style,
    center: { lat: target.lat, lon: target.lon },
    zoom: distanceToZoom(params.distanceMeters, target.lat, VIEW_WIDTH_PX),
    bearing: 0,
    width: VIEW_WIDTH_PX,
    height: Math.round((VIEW_WIDTH_PX * params.heightCm) / params.widthCm),
    overlaySizeScale: MAP_OVERZOOM_SCALE,
  };
}

// Renders a full purchase-quality poster for a *different* city, same
// theme/size/customization as whatever's currently on screen — the "second
// city -20%" upsell in BuyModal. Deliberately never touches the live map
// (mapRef) or PosterContext state, so a slow render or a failure here can
// never disturb the design the customer is actually editing.
export async function exportSecondCityPoster(
  target: SecondCityTarget,
  params: SecondCityExportParams,
): Promise<Blob> {
  await ensurePosterFonts(
    params.fontFamily,
    `${target.city} ${target.country} ${params.dedicationText ?? ""}`,
  );
  return exportPosterFile(
    secondCityView(target, params),
    { width: params.widthCm, height: params.heightCm },
    {
      theme: params.theme,
      center: { lat: target.lat, lon: target.lon },
      widthInches: params.widthCm / CM_PER_INCH,
      heightInches: params.heightCm / CM_PER_INCH,
      displayCity: target.city,
      displayCountry: target.country,
      fontFamily: params.fontFamily,
      showPosterText: params.showPosterText,
      dedicationText: params.dedicationText,
      // No markers/routes on the second poster — those are specific to the
      // primary design the customer built by hand, not something to copy
      // onto a city they've never actually placed a pin on.
      showOverlay: params.showOverlay,
      includeCredits: params.includeCredits,
    },
  );
}
