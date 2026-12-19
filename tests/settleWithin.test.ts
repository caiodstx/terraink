import { expect, test } from "bun:test";
import { settleWithin } from "../src/shared/utils/settleWithin";

const after = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

test("waits for all the work, even when part of it fails", async () => {
  let uploaded = false;
  await settleWithin([Promise.reject(new Error("500")), after(30).then(() => (uploaded = true))], 1000);
  expect(uploaded).toBe(true);
});

test("gives up at the limit when the work hangs", async () => {
  const start = performance.now();
  await settleWithin([new Promise(() => {})], 40);
  expect(performance.now() - start).toBeLessThan(500);
});
