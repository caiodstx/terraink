const WATERMARK_TEXT = "MAPAGRAMA — VISTA PREVIA";

interface WatermarkPlanInput {
  width: number;
  height: number;
  /** Measured width of the text: the gap between copies depends on it. */
  textWidth: number;
  fontSize: number;
}

/**
 * Centers of the copies of the text, in staggered rows and measured from the
 * middle of the image. They reach the corners at any angle and never touch.
 */
export function planWatermark({ width, height, textWidth, fontSize }: WatermarkPlanInput): { x: number; y: number }[] {
  const stepX = textWidth + fontSize * 2;
  const stepY = fontSize * 4;
  const reach = Math.hypot(width, height) / 2;
  const rows = Math.ceil(reach / stepY);
  const cols = Math.ceil(reach / stepX) + 1;

  const marks: { x: number; y: number }[] = [];
  for (let row = -rows; row <= rows; row += 1) {
    const offsetX = row % 2 === 0 ? 0 : stepX / 2;
    for (let col = -cols; col <= cols; col += 1) {
      marks.push({ x: col * stepX + offsetX, y: row * stepY });
    }
  }
  return marks;
}

/**
 * Tiles a semi-transparent diagonal watermark across the canvas, in place:
 * readable, but light enough to judge the map under it. Used only for the
 * free preview export — never for a paid purchase render.
 */
export function applyPreviewWatermark(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const { width, height } = canvas;
  const fontSize = Math.round(width * 0.036);

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 6);
  ctx.font = `700 ${fontSize}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // White with a dark outline: one of the two shows on any theme.
  ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
  ctx.strokeStyle = "rgba(0, 0, 0, 0.18)";
  ctx.lineWidth = Math.max(1, width * 0.0015);

  const textWidth = ctx.measureText(WATERMARK_TEXT).width;
  for (const { x, y } of planWatermark({ width, height, textWidth, fontSize })) {
    ctx.strokeText(WATERMARK_TEXT, x, y);
    ctx.fillText(WATERMARK_TEXT, x, y);
  }

  ctx.restore();
}
