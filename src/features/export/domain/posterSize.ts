import { CM_PER_INCH } from "@/core/config";

/** Density of every file we print or sell ("PNG a 300 ppp"). */
export const PRINT_DPI = 300;

/** Pixels a poster needs to have `dpi` pixels per inch. */
export function posterPixelSize(
  widthCm: number,
  heightCm: number,
  dpi: number = PRINT_DPI,
): { width: number; height: number } {
  return {
    width: Math.round((widthCm / CM_PER_INCH) * dpi),
    height: Math.round((heightCm / CM_PER_INCH) * dpi),
  };
}
