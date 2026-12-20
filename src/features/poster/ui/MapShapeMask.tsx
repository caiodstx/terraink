import { mapShapeMaskPath, type MapShape } from "../domain/mapShape";

interface MapShapeMaskProps {
  shape: MapShape;
  width: number;
  height: number;
  color: string;
}

/** Covers the map around the chosen shape. Matches `applyShapeMask()` in the export. */
export default function MapShapeMask({ shape, width, height, color }: MapShapeMaskProps) {
  const path = mapShapeMaskPath(shape, width, height);
  if (!path) return null;
  return (
    <svg
      className="poster-shape-mask"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={path} fill={color} fillRule="evenodd" />
    </svg>
  );
}
