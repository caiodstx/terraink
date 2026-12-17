import maplibregl from "maplibre-gl";
import type { Map as MaplibreMap } from "maplibre-gl";
import type { MarkerProjectionInput } from "@/features/markers/domain/types";
import type { PosterView } from "../domain/types";
import {
  waitForMapIdle,
  createOffscreenContainer,
  resolveExportRenderParams,
} from "./exportUtils";

export interface CapturedMapResult {
  canvas: HTMLCanvasElement;
  markerProjection: MarkerProjectionInput;
  markerScaleX: number;
  markerScaleY: number;
  markerSizeScale: number;
}

/**
 * Captures the currently visible map view at full export resolution.
 * Uses a hidden offscreen map so PNG/PDF output remains sharp.
 */
export async function captureMapAsCanvas(
  map: MaplibreMap,
  exportWidth: number,
  exportHeight: number,
): Promise<CapturedMapResult> {
  await waitForMapIdle(map);

  const { markerProjection, markerScaleX, markerScaleY, markerSizeScale } =
    resolveExportRenderParams(map, exportWidth, exportHeight);
  const canvas = await captureViewAsCanvas(readPosterView(map), exportWidth, exportHeight);
  return { canvas, markerProjection, markerScaleX, markerScaleY, markerSizeScale };
}

/** What the live map shows, ready to be drawn again at any size. */
export function readPosterView(map: MaplibreMap): PosterView {
  const { center, zoom, bearing, style, renderWidth, renderHeight, markerSizeScale } =
    resolveExportRenderParams(map, 1, 1);
  return {
    style,
    center: { lat: center.lat, lon: center.lng },
    zoom,
    bearing,
    width: renderWidth,
    height: renderHeight,
    overlaySizeScale: markerSizeScale,
  };
}

/** Draws a view on a single canvas with a hidden map. */
export async function captureViewAsCanvas(
  view: PosterView,
  exportWidth: number,
  exportHeight: number,
): Promise<HTMLCanvasElement> {
  const offscreenContainer = createOffscreenContainer(view.width, view.height);
  document.body.appendChild(offscreenContainer);

  const exportMap = new maplibregl.Map({
    container: offscreenContainer,
    style: view.style,
    center: view.center,
    zoom: view.zoom,
    bearing: view.bearing,
    interactive: false,
    attributionControl: false,
    pixelRatio: Math.max(exportWidth / view.width, exportHeight / view.height, 1),
    canvasContextAttributes: { preserveDrawingBuffer: true },
  });

  try {
    await waitForMapIdle(exportMap);

    const glCanvas = exportMap.getCanvas();
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = exportWidth;
    exportCanvas.height = exportHeight;
    const ctx = exportCanvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not create 2D context for export canvas");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(glCanvas, 0, 0, exportWidth, exportHeight);

    return exportCanvas;
  } finally {
    exportMap.remove();
    offscreenContainer.remove();
  }
}
