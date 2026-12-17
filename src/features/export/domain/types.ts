import type { StyleSpecification } from "maplibre-gl";

export type ExportFormat = "png" | "pdf" | "svg";

export interface ExportOptions {
  widthCm: number;
  heightCm: number;
}

/** What a poster's map shows: the framing of a map `width` × `height` CSS px big. */
export interface PosterView {
  style: StyleSpecification;
  center: { lat: number; lon: number };
  zoom: number;
  bearing: number;
  width: number;
  height: number;
  /** Markers and routes are drawn this many times their nominal size. */
  overlaySizeScale: number;
}
