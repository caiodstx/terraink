/** The part of the poster where the map shows; the rest is plain background. */
export type MapShape = "full" | "circle" | "frame";

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Margin at each side, as a fraction of the width: wider than any frame's border. */
const SIDE_MARGIN_RATIO = 0.08;
/** Centre of the circle, halfway between the top edge and the title. */
const CIRCLE_CENTER_Y_RATIO = 0.42;
/** Bottom of the frame, just above the title. */
const FRAME_BOTTOM_RATIO = 0.795;

/** Box around the visible map, or null when it fills the poster. */
export function mapShapeBox(shape: MapShape, width: number, height: number): Box | null {
  const x = width * SIDE_MARGIN_RATIO;
  const size = width - 2 * x;
  if (shape === "circle") {
    return { x, y: height * CIRCLE_CENTER_Y_RATIO - size / 2, width: size, height: size };
  }
  if (shape === "frame") {
    return { x, y: x, width: size, height: height * FRAME_BOTTOM_RATIO - x };
  }
  return null;
}

/** Where the chosen place goes, as a fraction of the poster's height. */
export function mapShapeCenterY(shape: MapShape, width: number, height: number): number {
  const box = mapShapeBox(shape, width, height);
  return box ? (box.y + box.height / 2) / height : 0.5;
}

/**
 * SVG path of everything around the map, to fill with the "evenodd" rule.
 * The preview and the print file both draw this same path.
 */
export function mapShapeMaskPath(shape: MapShape, width: number, height: number): string | null {
  const box = mapShapeBox(shape, width, height);
  if (!box) return null;
  const { x, y, width: w, height: h } = box;
  const r = w / 2;
  const hole =
    shape === "circle"
      ? `M${x} ${y + r}a${r} ${r} 0 1 0 ${w} 0a${r} ${r} 0 1 0 ${-w} 0Z`
      : `M${x} ${y}h${w}v${h}h${-w}Z`;
  return `M0 0H${width}V${height}H0Z${hole}`;
}
