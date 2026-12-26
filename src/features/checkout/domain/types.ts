/** "digital" is the 300 dpi file on its own: no print, no shipping. */
export type PosterKind = "poster" | "framed" | "digital";
export type FrameColor = "natural-wood" | "black" | "white";

export interface CatalogVariant {
  id: string;
  label: string;
  priceCents: number;
  currency: string;
  frameColor?: FrameColor;
  /** Older APIs don't send it: treat a missing kind as "print". */
  kind?: "print" | "digital";
  /** Gelato has none left: shown, but can't be bought. Older APIs don't send it. */
  soldOut?: boolean;
}

export interface CatalogResponse {
  variants: CatalogVariant[];
  /** Price of "+ archivo digital" on a printed order. */
  digitalAddonCents?: number;
}

/** "entre el 28 y el 31 de diciembre", or null when there is no date to give. */
export interface ShippingEstimate {
  normal: string | null;
  express: string | null;
  expressCents: number;
  /** Last day of each estimate, YYYY-MM-DD. Older APIs don't send them. */
  normalBy?: string | null;
  expressBy?: string | null;
}
