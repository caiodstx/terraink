import maplibregl from "maplibre-gl";
import type { Map as MaplibreMap } from "maplibre-gl";
import { trackEvent } from "@/core/analytics";
import { CM_PER_INCH } from "@/core/config";
import type { MarkerProjectionInput } from "@/features/markers/domain/types";
import { unprojectFromCanvas } from "@/features/markers/infrastructure/projection";
import { compositeExport, drawOverlays, resolveCanvasSize } from "@/features/poster/infrastructure/renderer";
import type { ExportOptions } from "@/features/poster/domain/types";
import { releaseCanvas } from "@/shared/utils/canvas";
import { posterPixelSize, PRINT_DPI } from "../domain/posterSize";
import { planTiles } from "../domain/tilePlan";
import type { PosterView } from "../domain/types";
import { createOffscreenContainer, waitForNextIdle } from "./exportUtils";
import { captureViewAsCanvas } from "./mapExporter";
import { createPngEncoder } from "./pngEncoder";
import { createPngBlob } from "./pngExporter";

export const PRINT_SIZE_ERROR =
  "No hemos podido generar el archivo a 300 ppp. Comprueba tu conexión, actualiza el navegador o prueba desde otro dispositivo.";

/** Rows read back from the canvas at once (~6 MB for a 50x70). */
const ROWS_PER_READ = 256;

/**
 * The poster file at 300 dpi. If this device can't make it, a print order
 * still goes ahead with a smaller file (what we always sent before), but a
 * file sold as "PNG a 300 ppp" must have them (`requirePrintSize`).
 */
export async function exportPosterFile(
  view: PosterView,
  cm: { width: number; height: number },
  overlay: ExportOptions,
  { requirePrintSize = false }: { requirePrintSize?: boolean } = {},
): Promise<Blob> {
  try {
    return await renderPosterPng(view, posterPixelSize(cm.width, cm.height), overlay);
  } catch (err) {
    trackEvent("print_size_export_failed", {
      reason: err instanceof Error ? err.message : String(err),
      poster_size: `${cm.width}x${cm.height}`,
    });
    if (requirePrintSize) {
      throw new Error(PRINT_SIZE_ERROR);
    }
    return renderReducedPng(view, cm, overlay);
  }
}

/** One canvas of at most 8.5 megapixels, marked with the density it really has. */
async function renderReducedPng(
  view: PosterView,
  cm: { width: number; height: number },
  overlay: ExportOptions,
): Promise<Blob> {
  const size = resolveCanvasSize(cm.width / CM_PER_INCH, cm.height / CM_PER_INCH, PRINT_DPI);
  const mapCanvas = await captureViewAsCanvas(view, size.width, size.height);
  const { canvas } = await compositeExport(mapCanvas, {
    ...overlay,
    markerProjection: {
      centerLat: view.center.lat,
      centerLon: view.center.lon,
      zoom: view.zoom,
      bearingDeg: view.bearing,
      canvasWidth: view.width,
      canvasHeight: view.height,
    },
    markerScaleX: size.width / view.width,
    markerScaleY: size.height / view.height,
    markerSizeScale: view.overlaySizeScale,
  });
  releaseCanvas(mapCanvas);
  const blob = await createPngBlob(canvas, PRINT_DPI * size.downscaleFactor);
  releaseCanvas(canvas);
  return blob;
}

/**
 * The file we print and sell, at its full size. Drawn in tiles and written
 * strip by strip: no canvas is ever larger than one strip, so a phone can
 * make a 50x70 at 300 dpi.
 */
async function renderPosterPng(
  view: PosterView,
  size: { width: number; height: number },
  overlay: ExportOptions,
): Promise<Blob> {
  const { width, height } = size;
  const plan = planTiles({
    width,
    height,
    pixelRatio: Math.max(width / view.width, height / view.height),
  });
  const { tilePx, tileCssPx, pixelRatio, supersample } = plan;
  const projection: MarkerProjectionInput = {
    centerLat: view.center.lat,
    centerLon: view.center.lon,
    zoom: view.zoom,
    bearingDeg: view.bearing,
    canvasWidth: width / pixelRatio,
    canvasHeight: height / pixelRatio,
  };
  const tileCenter = (x: number, y: number) =>
    unprojectFromCanvas((x + tilePx / 2) / pixelRatio, (y + tilePx / 2) / pixelRatio, projection);

  const encoder = createPngEncoder(width, height, PRINT_DPI);
  const strip = document.createElement("canvas");
  const container = createOffscreenContainer(tileCssPx, tileCssPx);
  document.body.appendChild(container);
  let map: MaplibreMap | undefined;

  try {
    const glTilePx = tilePx * supersample;
    for (const row of plan.rows) {
      // Setting the size also clears the canvas and its transform.
      strip.width = width;
      strip.height = row.height;
      const ctx = strip.getContext("2d", { alpha: false, willReadFrequently: true });
      if (!ctx) throw new Error("Este navegador no puede dibujar el póster.");
      ctx.imageSmoothingQuality = "high";

      for (const x of plan.columns) {
        const center = tileCenter(x, row.y);
        if (map) {
          map.jumpTo({ center });
        } else {
          map = new maplibregl.Map({
            container,
            style: view.style,
            center,
            zoom: view.zoom,
            bearing: view.bearing,
            interactive: false,
            attributionControl: false,
            fadeDuration: 0,
            // The nudge keeps MapLibre's floor() from losing the last pixel.
            pixelRatio: (glTilePx + 1e-3) / tileCssPx,
            canvasContextAttributes: { preserveDrawingBuffer: true },
          });
        }
        await waitForNextIdle(map);

        const tile = map.getCanvas();
        if (tile.width !== glTilePx || tile.height !== glTilePx) {
          throw new Error(`Map tile is ${tile.width}x${tile.height}, expected ${glTilePx}.`);
        }
        ctx.drawImage(tile, x, 0, tilePx, tilePx);
      }

      // Text, fades and markers are placed on the whole poster: shift it so
      // that this strip is the part that lands on the canvas.
      ctx.translate(0, -row.y);
      await drawOverlays(ctx, width, height, {
        ...overlay,
        markerProjection: projection,
        markerScaleX: pixelRatio,
        markerScaleY: pixelRatio,
        markerSizeScale: view.overlaySizeScale,
      });

      for (let y = 0; y < row.height; y += ROWS_PER_READ) {
        const rows = Math.min(ROWS_PER_READ, row.height - y);
        await encoder.writeRows(ctx.getImageData(0, y, width, rows).data);
      }
    }
    return await encoder.finish();
  } finally {
    map?.remove();
    container.remove();
    releaseCanvas(strip);
  }
}
