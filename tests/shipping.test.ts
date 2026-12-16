import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import DeliveryEstimate from "../src/features/checkout/ui/DeliveryEstimate";

const normal = "entre el 28 de diciembre y el 7 de enero";
const express = "entre el 28 y el 31 de diciembre";
const render = (estimate: { normal: string | null; express: string | null; expressCents: number } | null) =>
  renderToStaticMarkup(createElement(DeliveryEstimate, { estimate }));

test("shows both dates, the price of express and where to choose", () => {
  const html = render({ normal, express, expressCents: 495 });
  expect(html).toContain(normal);
  expect(html).toContain(express);
  expect(html.replace(/\s/g, " ")).toContain("4,95 €");
  expect(html).toContain("página de pago");
});

test("express isn't mentioned when it can't be bought", () => {
  const html = render({ normal, express: null, expressCents: 495 });
  expect(html).toContain(normal);
  expect(html).not.toContain("exprés");
  expect(html).not.toContain("página de pago");
});

test("no dates, no block: nothing is promised", () => {
  expect(render(null)).toBe("");
  expect(render({ normal: null, express: null, expressCents: 495 })).toBe("");
});

test("the shipping texts mention express and its price", () => {
  for (const file of ["src/features/landing/ui/LandingPage.tsx", "scripts/generate-city-pages.mjs"]) {
    expect({ file, express: /exprés por 4,95 €/.test(readFileSync(file, "utf8")) }).toEqual({ file, express: true });
  }
});
