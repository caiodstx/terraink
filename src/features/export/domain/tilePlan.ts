/**
 * Largest canvas drawn at once. A whole 50x70 at 300 dpi is 48.8 megapixels:
 * phones refuse a canvas that big (iOS Safari stops at ~16.7), so the poster
 * is drawn in square tiles of at most this side.
 */
const MAX_TILE_PX = 2048;

export interface TilePlan {
  /** Side of a tile in the final file. */
  tilePx: number;
  /** Side of the hidden map that draws it, in CSS pixels (always whole). */
  tileCssPx: number;
  /** File pixels per CSS pixel of the map. */
  pixelRatio: number;
  /** The map is drawn this many times larger and then reduced. */
  supersample: number;
  /** Left edge of each tile. */
  columns: number[];
  /** Horizontal strips of the file, top to bottom. */
  rows: { y: number; height: number }[];
}

/**
 * Splits a width×height file into tiles. MapLibre only accepts whole CSS
 * pixels, so the pixel ratio is nudged to the closest one that makes both
 * the CSS and the file side of a tile whole: otherwise each tile would be a
 * fraction of a pixel off and streets would break at the seams.
 */
export function planTiles({
  width,
  height,
  pixelRatio: wanted,
}: {
  width: number;
  height: number;
  pixelRatio: number;
}): TilePlan {
  // Below 1 the map would lose thin lines: draw it larger and reduce it.
  const supersample = Math.max(1, Math.ceil(1 / wanted));
  const maxTileCss = Math.max(1, Math.floor(MAX_TILE_PX / supersample / wanted));

  let tileCssPx = maxTileCss;
  let tilePx = Math.max(1, Math.round(maxTileCss * wanted));
  let bestError = Infinity;
  for (let css = maxTileCss; css >= maxTileCss * 0.75; css -= 1) {
    const px = Math.max(1, Math.round(css * wanted));
    const error = Math.abs(px / css - wanted);
    if (error < bestError) {
      bestError = error;
      tileCssPx = css;
      tilePx = px;
    }
  }

  const columns: number[] = [];
  for (let x = 0; x < width; x += tilePx) columns.push(x);
  const rows: TilePlan["rows"] = [];
  for (let y = 0; y < height; y += tilePx) {
    rows.push({ y, height: Math.min(tilePx, height - y) });
  }

  return { tilePx, tileCssPx, pixelRatio: tilePx / tileCssPx, supersample, columns, rows };
}
