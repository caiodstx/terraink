import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import FrameColorCard from "../src/features/checkout/ui/FrameColorCard";
import { isSoldOut } from "../src/features/checkout/domain/variantResolver";

const card = (soldOut: boolean) =>
  renderToStaticMarkup(createElement(FrameColorCard, { frameColor: "white", isSelected: false, soldOut, onClick: () => {} }));

test("a sold-out frame carries the label and can still be picked to ask for an alert", () => {
  expect(card(true)).toContain("Agotado");
  expect(card(true)).toContain('aria-label="Blanco, agotado"');
  expect(card(true)).not.toContain("disabled");
  expect(card(false)).not.toContain("Agotado");
});

test("stock is read per size, and an older API means in stock", () => {
  const variant = (id: string, soldOut?: boolean) => ({ id, label: id, priceCents: 5900, currency: "eur", soldOut });
  const variants = [variant("framed-30x40-white", true), variant("framed-50x70-white", false), variant("framed-30x40-black")];
  expect(isSoldOut(variants, "framed-30x40-white")).toBe(true);
  expect(isSoldOut(variants, "framed-50x70-white")).toBe(false);
  expect(isSoldOut(variants, "framed-30x40-black")).toBe(false);
  expect(isSoldOut(variants, null)).toBe(false);
});

test("the landing and the city pages don't promise a gold frame", () => {
  for (const file of [
    "src/features/landing/ui/LandingPage.tsx",
    "src/features/landing/ui/HeroPreview.tsx",
    "src/features/landing/ui/PricingSection.tsx",
    "scripts/generate-city-pages.mjs",
  ]) {
    expect({ file, gold: /negro (o|\/) dorado|marco dorado/.test(readFileSync(file, "utf8")) }).toEqual({ file, gold: false });
  }
});
