export interface ZoomView {
  scale: number;
  /** Offset of the picture from the centre of the stage, in pixels. */
  x: number;
  y: number;
}

export const FIT: ZoomView = { scale: 1, x: 0, y: 0 };
const MAX_SCALE = 4;

/** Keeps the picture covering the stage. */
export function clampView({ scale, x, y }: ZoomView, stage: { width: number; height: number }): ZoomView {
  const limit = (value: number, size: number) => {
    const max = ((scale - 1) * size) / 2;
    // `+ 0` turns -0 into 0.
    return Math.min(max, Math.max(-max, value)) + 0;
  };
  return { scale, x: limit(x, stage.width), y: limit(y, stage.height) };
}

/** Zooms to `scale` around a point measured from the centre of the stage. */
export function zoomAt(
  view: ZoomView,
  scale: number,
  point: { x: number; y: number },
  stage: { width: number; height: number },
): ZoomView {
  const next = Math.min(MAX_SCALE, Math.max(1, scale));
  const ratio = next / view.scale;
  return clampView(
    { scale: next, x: point.x - (point.x - view.x) * ratio, y: point.y - (point.y - view.y) * ratio },
    stage,
  );
}
