// Responsive AVIF copies of the example posters, written by
// scripts/process-examples.mjs next to each 900px .jpg/.webp in
// public/assets/examples/: <name>-300.avif, <name>-600.avif and
// <name>.avif (900px). Shared by the landing, the SEO page generator and
// the landing prerender (which preloads the hero with the same srcset, so
// the browser does not fetch it twice). No "@/" imports: the scripts load
// this file directly.

export const EXAMPLE_AVIF_WIDTHS = [300, 600, 900] as const;

export function exampleAvifFile(name: string, width: number): string {
  return width === 900 ? `${name}.avif` : `${name}-${width}.avif`;
}

/** `base` is a public path without extension: /assets/examples/estilo-noir */
export function exampleAvifSrcSet(base: string): string {
  return EXAMPLE_AVIF_WIDTHS.map((w) => `${exampleAvifFile(base, w)} ${w}w`).join(", ");
}

// `sizes` for each place an example is shown, from the rendered widths
// (CSS px) measured at 360-1920px viewports.
/** Landing hero: 68vw on phones, 290px from 430px up. */
export const HERO_IMAGE_SIZES = "(min-width: 430px) 290px, 68vw";
/** Landing wall photos: 2 columns, 4 from 1024px. */
export const LANDING_CARD_SIZES = "(min-width: 1024px) 280px, 45vw";
/** Landing style grid: 2 columns, 3 from 1024px. */
export const LANDING_STYLE_SIZES = "(min-width: 1024px) 380px, 45vw";
/** First style card: both columns on phones. */
export const LANDING_FEATURED_STYLE_SIZES = "(min-width: 1024px) 380px, 92vw";
/** SEO pages (.seo-preview: max 360px with 14px padding). */
export const SEO_PREVIEW_SIZES = "(min-width: 420px) 332px, 80vw";
