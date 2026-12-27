import { afterEach, beforeAll, beforeEach, expect, spyOn, test } from "bun:test";
import { uploadDesign } from "../src/features/checkout/infrastructure/checkoutApi";

const realFetch = globalThis.fetch;
const poster = new Blob(["png"]);
const stored = () => Response.json({ designId: "id", format: "png" });

/** Answers each upload in turn; returns how many were made. */
function answerWith(...answers: (() => Response)[]): () => number {
  let calls = 0;
  globalThis.fetch = (async () => answers[calls++]()) as unknown as typeof fetch;
  return () => calls;
}
const dropped = () => {
  throw new TypeError("Failed to fetch");
};

/** The pauses asked for, which the tests don't wait. */
let pauses: number[] = [];
let timers: { mockRestore: () => void };

beforeAll(() => {
  (globalThis as unknown as { window: unknown }).window ??= globalThis;
});
beforeEach(() => {
  pauses = [];
  timers = spyOn(globalThis, "setTimeout").mockImplementation(((run: () => void, ms: number) => {
    // The request's own time limit never has to go off here.
    if (ms < 60_000) {
      pauses.push(ms);
      queueMicrotask(run);
    }
    return 0;
  }) as never);
});
afterEach(() => {
  globalThis.fetch = realFetch;
  timers.mockRestore();
});

test("a dropped connection or a server error doesn't lose the sale", async () => {
  for (const failure of [dropped, () => new Response("", { status: 502 })]) {
    const calls = answerWith(failure, stored);
    expect((await uploadDesign(poster)).designId).toBe("id");
    expect(calls()).toBe(2);
  }
  // Storage that is down for a moment is still down a millisecond later.
  expect(pauses).toEqual([3000, 3000]);
});

test("explains a server that stays down without a bare error code", async () => {
  const down = () => new Response("Internal Server Error", { status: 500 });
  const calls = answerWith(down, down);
  const error = (await uploadDesign(poster).catch((err: Error) => err)) as Error;
  expect(error.message).toContain("No has pagado nada");
  expect(error.message).not.toContain("500");
  expect(String(error.cause)).toContain("500");
  expect(calls()).toBe(2);
});

test("explains a lost connection in Spanish and keeps the technical reason", async () => {
  const calls = answerWith(dropped, dropped);
  const error = await uploadDesign(poster).catch((err: Error) => err);
  expect((error as Error).message).toContain("La conexión se ha cortado");
  expect(String((error as Error).cause)).toContain("Failed to fetch");
  expect(calls()).toBe(2);
});

test("doesn't repeat an upload the server refuses or one that ran out of time", async () => {
  const refused = answerWith(() => new Response("", { status: 413 }));
  await expect(uploadDesign(poster)).rejects.toThrow("413");
  expect(refused()).toBe(1);

  const timedOut = answerWith(() => {
    throw new DOMException("signal is aborted without reason", "AbortError");
  });
  await expect(uploadDesign(poster)).rejects.toThrow("La conexión se ha cortado");
  expect(timedOut()).toBe(1);
});
