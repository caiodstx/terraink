import { expect, test } from "bun:test";
import { SECOND_CITY_DISCOUNT_PERCENT, secondCityPrice } from "../src/features/checkout/domain/secondCity";

// The same cents that mapagrama-api charges (routes/checkout.ts).
test("the second city costs 20 % less, in whole cents", () => {
  expect(SECOND_CITY_DISCOUNT_PERCENT).toBe(20);
  expect([2900, 3900, 5900, 8900].map(secondCityPrice)).toEqual([2320, 3120, 4720, 7120]);
  expect(secondCityPrice(2999)).toBe(2399);
});
