import { afterEach, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { REVIEWS } from "../src/data/reviews";
import LatestReview from "../src/features/reviews/ui/LatestReview";
import ReviewsSection from "../src/features/landing/ui/ReviewsSection";

const real = [...REVIEWS];
const show = (...reviews: typeof REVIEWS) => {
  REVIEWS.splice(0, REVIEWS.length, ...reviews);
  return { modal: renderToStaticMarkup(createElement(LatestReview)), landing: renderToStaticMarkup(createElement(ReviewsSection)) };
};
afterEach(() => void REVIEWS.splice(0, REVIEWS.length, ...real));

test("without reviews nothing is shown anywhere", () => {
  expect(show()).toEqual({ modal: "", landing: "" });
});

test("the purchase window shows the newest one, whatever its rating", () => {
  const { modal, landing } = show({ rating: 3, text: "Tardó más", name: "Ana", city: "Gijón" });
  expect(modal).toContain("Tardó más");
  expect(modal).toContain("3 de 5 estrellas");
  expect(modal).toContain("Ana, Gijón · Compra verificada");
  expect(landing).toBe(""); // a section with a single review looks empty
  expect(show({ rating: 5, text: "Nueva" }, { rating: 5, text: "Vieja" }).modal).not.toContain("Vieja");
});

test("the landing shows them all, signed as each customer chose, and says where they come from", () => {
  const { landing } = show({ rating: 5, text: "Uno", city: "Madrid" }, { rating: 4, text: "Dos" });
  expect(landing).toContain("Uno");
  expect(landing).toContain("Dos");
  expect(landing).toContain("Madrid · Compra verificada");
  expect(landing).toContain("<figcaption>Compra verificada</figcaption>");
  expect(landing).toContain("15 % de descuento");
});
