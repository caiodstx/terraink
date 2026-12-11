import type { IFontLoader } from "./ports";

export const googleFontsAdapter: IFontLoader = {
  async ensureFont(fontFamily: string): Promise<void> {
    const family = String(fontFamily ?? "").trim();
    if (!family) {
      return;
    }

    const linkId = `font-${family.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    // Google Fonts only knows the family by its exact capitalisation, and
    // the picker's value for Bebas Neue is "Bebas neue" (saved designs
    // keep it). CSS matches family names in any case, so only the URL
    // needs fixing.
    const googleFamily = family.replace(/(^|\s)(\S)/g, (_, space: string, first: string) => space + first.toUpperCase());
    if (!document.getElementById(linkId)) {
      const link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(
        googleFamily,
      ).replace(/%20/g, "+")}:wght@300;400;700&display=swap`;
      document.head.appendChild(link);
    }

    if (document.fonts?.load) {
      await Promise.allSettled([
        document.fonts.load(`300 16px "${family}"`),
        document.fonts.load(`400 16px "${family}"`),
        document.fonts.load(`700 16px "${family}"`),
      ]);
    }
  },
};
