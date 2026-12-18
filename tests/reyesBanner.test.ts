import { expect, test } from "bun:test";
import { reyesBanner } from "../src/features/landing/domain/reyesBanner";

const estimate = (normalBy: string | null, expressBy: string | null) => ({
  normal: normalBy && "entre el 28 de diciembre y el 7 de enero",
  express: expressBy && "entre el 28 y el 31 de diciembre",
  expressCents: 495,
  normalBy,
  expressBy,
});

test("too late for Christmas but express makes Reyes: gives the express dates", () => {
  expect(reyesBanner("2026-12-18", estimate("2027-01-07", "2026-12-31"))).toBe(
    "¿Es para Reyes? Con envío exprés (4,95 €), entrega estimada entre el 28 y el 31 de diciembre.",
  );
});

test("normal shipping makes Reyes: gives the normal dates, free", () => {
  expect(reyesBanner("2026-12-18", estimate("2027-01-04", "2026-12-31"))).toBe(
    "¿Es para Reyes? Con el envío incluido, entrega estimada entre el 28 de diciembre y el 7 de enero.",
  );
  // After Christmas the window applies even when it arrives on time.
  expect(reyesBanner("2026-12-26", estimate("2027-01-04", null))).toBe(
    "¿Es para Reyes? Con el envío incluido, entrega estimada entre el 28 de diciembre y el 7 de enero.",
  );
});

test("nothing printed makes Reyes: offers the file", () => {
  const file = "¿Es para Reyes? El archivo digital te llega por correo al pagar, para imprimirlo tú.";
  expect(reyesBanner("2027-01-02", estimate("2027-01-12", "2027-01-08"))).toBe(file);
  expect(reyesBanner("2026-12-18", estimate("2027-01-08", null))).toBe(file);
});

test("silent when Christmas is still on time, after Reyes, or without dates", () => {
  expect(reyesBanner("2026-12-05", estimate("2026-12-20", "2026-12-15"))).toBeNull();
  expect(reyesBanner("2027-01-06", estimate("2027-01-20", null))).toBeNull();
  expect(reyesBanner("2026-11-20", estimate("2026-12-01", null))).toBeNull();
  expect(reyesBanner("2026-12-18", null)).toBeNull();
});
