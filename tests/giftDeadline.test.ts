import { expect, test } from "bun:test";
import { giftDeadlineNotice } from "../src/features/checkout/domain/giftDeadline";

const estimate = (normalBy: string | null, expressBy: string | null) => ({
  normal: "x",
  express: expressBy && "x",
  expressCents: 495,
  normalBy,
  expressBy,
});

test("too late for Christmas: says so and whether it makes it to Reyes", () => {
  const today = "2026-12-17";
  expect(giftDeadlineNotice(today, estimate("2027-01-07", "2026-12-31"))).toEqual({ missed: "Navidad", reyes: "express" });
  expect(giftDeadlineNotice(today, estimate("2027-01-04", "2026-12-31"))).toEqual({ missed: "Navidad", reyes: "normal" });
  expect(giftDeadlineNotice(today, estimate("2027-01-08", null))).toEqual({ missed: "Navidad", reyes: null });
});

test("between Christmas and Reyes only Reyes matters", () => {
  expect(giftDeadlineNotice("2026-12-28", estimate("2027-01-12", "2027-01-08"))).toEqual({ missed: "Reyes", reyes: null });
  expect(giftDeadlineNotice("2026-12-25", estimate("2027-01-12", "2027-01-04"))).toBeNull();
  expect(giftDeadlineNotice("2027-01-03", estimate("2027-01-12", "2027-01-10"))).toEqual({ missed: "Reyes", reyes: null });
});

test("nothing to say if it arrives on time, the rest of the year, or without dates", () => {
  expect(giftDeadlineNotice("2026-12-10", estimate("2026-12-28", "2026-12-23"))).toBeNull();
  expect(giftDeadlineNotice("2026-11-20", estimate("2026-12-01", null))).toBeNull();
  expect(giftDeadlineNotice("2027-01-06", estimate("2027-01-20", null))).toBeNull();
  expect(giftDeadlineNotice("2026-12-17", estimate(null, null))).toBeNull();
  expect(giftDeadlineNotice("2026-12-17", null)).toBeNull();
  // An API that doesn't send the dates yet.
  expect(giftDeadlineNotice("2026-12-17", { normal: "x", express: null, expressCents: 495 })).toBeNull();
});
