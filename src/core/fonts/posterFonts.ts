import { googleFontsAdapter } from "./googleFontsAdapter";

// Every style and weight the poster text is drawn with
// (features/poster/infrastructure/renderer/typography.ts).
const DEFAULT_POSTER_FONTS = [
  'normal 700 16px "Arimo"',
  'normal 300 16px "Arimo"',
  'normal 400 16px "IBM Plex Mono"',
  'normal 300 16px "IBM Plex Mono"',
  'italic 400 16px "IBM Plex Mono"',
];

/**
 * Waits for the fonts a poster is about to be drawn with. A canvas doesn't
 * wait on its own: text drawn too early is printed in a device font. The
 * defaults load even when the buyer picked another font, as its fallback.
 * `text` makes the browser fetch the subsets those letters need (latin-ext
 * for "Łódź"). A font that fails to load never blocks the export.
 */
export async function ensurePosterFonts(fontFamily: string, text: string): Promise<void> {
  // City and country are drawn in capitals.
  const letters = text + text.toUpperCase();
  await Promise.allSettled([
    googleFontsAdapter.ensureFont(fontFamily),
    ...(document.fonts?.load ? DEFAULT_POSTER_FONTS.map((font) => document.fonts.load(font, letters)) : []),
  ]);
}
