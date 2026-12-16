import { formatCoordinates } from "@/shared/geo/posterBounds";
import type { Coordinate } from "@/shared/geo/types";
import { APP_CREDIT_URL } from "@/core/config";
import {
  TEXT_DIMENSION_REFERENCE_PX,
  TEXT_CITY_Y_RATIO,
  TEXT_DIVIDER_Y_RATIO,
  TEXT_COUNTRY_Y_RATIO,
  TEXT_COORDS_Y_RATIO,
  TEXT_DEDICATION_Y_RATIO,
  TEXT_ATTRIBUTION_Y_RATIO,
  TEXT_EDGE_MARGIN_RATIO,
  ATTRIBUTION_OPACITY,
  CITY_FONT_BASE_PX,
  COUNTRY_FONT_BASE_PX,
  COORDS_FONT_BASE_PX,
  DEDICATION_FONT_BASE_PX,
  ATTRIBUTION_FONT_BASE_PX,
  isLatinScript,
  formatCityLabel,
  computeCityFontScale,
  computeAttributionColor,
} from "@/features/poster/domain/textLayout";

export function drawPosterText(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: { ui?: { text?: string }; map?: { land?: string } },
  center: Coordinate,
  city: string,
  country: string,
  fontFamily: string | undefined,
  showPosterText: boolean,
  showOverlay: boolean,
  includeCredits: boolean = true,
  dedicationText?: string,
): void {
  const textColor = theme.ui?.text || "#111111";
  const landColor = theme.map?.land || "#808080";
  const creditsColor = computeAttributionColor(textColor, landColor, showOverlay);
  const creditsAlpha = showOverlay ? 0.55 : 0.9;
  const titleFontFamily = fontFamily
    ? `"${fontFamily}", "Space Grotesk", sans-serif`
    : '"Space Grotesk", sans-serif';
  const bodyFontFamily = fontFamily
    ? `"${fontFamily}", "IBM Plex Mono", monospace`
    : '"IBM Plex Mono", monospace';

  // No minimum: the low-res previews must keep the print file's proportions,
  // or long titles get cut off at the edges (tests/posterText.test.ts).
  const dimScale = Math.min(width, height) / TEXT_DIMENSION_REFERENCE_PX;
  const attributionFontSize = ATTRIBUTION_FONT_BASE_PX * dimScale;

  if (showPosterText) {
    const cityLabel = formatCityLabel(city);
    const cityFontSize = CITY_FONT_BASE_PX * dimScale * computeCityFontScale(city);

    const countryFontSize = COUNTRY_FONT_BASE_PX * dimScale;
    const coordinateFontSize = COORDS_FONT_BASE_PX * dimScale;
    const cityY = height * TEXT_CITY_Y_RATIO;
    const lineY = height * TEXT_DIVIDER_Y_RATIO;
    const countryY = height * TEXT_COUNTRY_Y_RATIO;
    const coordinatesY = height * TEXT_COORDS_Y_RATIO;

    ctx.fillStyle = textColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${cityFontSize}px ${titleFontFamily}`;
    ctx.fillText(cityLabel, width * 0.5, cityY);

    ctx.strokeStyle = textColor;
    ctx.lineWidth = 3 * dimScale;
    ctx.beginPath();
    ctx.moveTo(width * 0.4, lineY);
    ctx.lineTo(width * 0.6, lineY);
    ctx.stroke();

    ctx.font = `300 ${countryFontSize}px ${titleFontFamily}`;
    ctx.fillText(country.toUpperCase(), width * 0.5, countryY);

    ctx.globalAlpha = 0.75;
    ctx.font = `400 ${coordinateFontSize}px ${bodyFontFamily}`;
    ctx.fillText(
      formatCoordinates(center.lat, center.lon),
      width * 0.5,
      coordinatesY,
    );
    ctx.globalAlpha = 1;

    const trimmedDedication = dedicationText?.trim();
    if (trimmedDedication) {
      const dedicationFontSize = DEDICATION_FONT_BASE_PX * dimScale;
      ctx.globalAlpha = 0.75;
      ctx.font = `italic 400 ${dedicationFontSize}px ${bodyFontFamily}`;
      ctx.fillText(trimmedDedication, width * 0.5, height * TEXT_DEDICATION_Y_RATIO);
      ctx.globalAlpha = 1;
    }
  }

  // OSM attribution lives centered inside the typographic block, under the
  // coordinates line \u2014 integrated with the design rather than a loose
  // corner banner, while staying legible up close (mandatory, ODbL).
  ctx.fillStyle = textColor;
  ctx.globalAlpha = ATTRIBUTION_OPACITY;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `300 ${attributionFontSize}px ${bodyFontFamily}`;
  ctx.fillText(
    "\u00a9 OpenStreetMap contributors",
    width * 0.5,
    height * TEXT_ATTRIBUTION_Y_RATIO,
  );
  ctx.globalAlpha = 1;

  if (includeCredits) {
    ctx.fillStyle = creditsColor;
    ctx.globalAlpha = creditsAlpha;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.font = `300 ${attributionFontSize}px ${bodyFontFamily}`;
    ctx.fillText(
      `© ${APP_CREDIT_URL}`,
      width * TEXT_EDGE_MARGIN_RATIO,
      height * (1 - TEXT_EDGE_MARGIN_RATIO),
    );
    ctx.globalAlpha = 1;
  }
}
