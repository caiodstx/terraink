// Only for display and analytics: mapagrama-api (routes/checkout.ts) sets
// the price that is charged. Change both together.
export const SECOND_CITY_DISCOUNT_PERCENT = 20;

/** Price in cents of the second poster, from the price of the first. */
export function secondCityPrice(priceCents: number): number {
  return Math.round((priceCents * (100 - SECOND_CITY_DISCOUNT_PERCENT)) / 100);
}
