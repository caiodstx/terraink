import type { StyleSpecification } from "maplibre-gl";
import type { ResolvedTheme } from "@/features/theme/domain/types";
import type { PosterView } from "@/features/export/domain/types";
import { exportPosterFile } from "@/features/export/infrastructure/posterFileExporter";
import { distanceToZoom } from "@/features/map/application/useMapSync";
import { unprojectFromCanvas } from "@/features/markers/infrastructure/projection";
import { mapShapeCenterY, type MapShape } from "@/features/poster/domain/mapShape";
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
  mapShape: MapShape;
  dedicationText?: string;
  includeCredits: boolean;
}

// The editor's map on a desktop screen: every export scales its framing and
// its street widths from this size, so the second poster must use the same.
const VIEW_WIDTH_PX = DEFAULT_CONTAINER_PX * MAP_OVERZOOM_SCALE;

/** Same framing as the first poster: `distanceMeters` from the centre to each side. */
export function secondCityView(
  target: SecondCityTarget,
  params: Pick<SecondCityExportParams, "style" | "distanceMeters" | "widthCm" | "heightCm" | "mapShape">,
): PosterView {
  const width = VIEW_WIDTH_PX;
  const height = Math.round((width * params.heightCm) / params.widthCm);
  const zoom = distanceToZoom(params.distanceMeters, target.lat, width);
  // The city goes in the middle of the shape; the view is centred on the poster.
  const shapeOffsetY = (0.5 - mapShapeCenterY(params.mapShape, width, height)) * height;
  return {
    style: params.style,
    center: unprojectFromCanvas(width / 2, height / 2 + shapeOffsetY, {
      centerLat: target.lat,
      centerLon: target.lon,
      zoom,
      bearingDeg: 0,
      canvasWidth: width,
      canvasHeight: height,
    }),
    zoom,
    bearing: 0,
    width,
    height,
    overlaySizeScale: MAP_OVERZOOM_SCALE,
  };
}

// Renders a full purchase-quality poster for a *different* city, same
// theme/size/customization as whatever's currently on screen — the "second
// city" upsell in BuyModal. Deliberately never touches the live map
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
      mapShape: params.mapShape,
      includeCredits: params.includeCredits,
    },
  );
}
