import { afterEach, beforeAll, expect, test } from "bun:test";
import { fetchSentDesign, sendDesignByEmail } from "../src/features/poster/infrastructure/sentDesignApi";

const realFetch = globalThis.fetch;
const answer = (respond: () => Response) => {
  globalThis.fetch = (async () => respond()) as unknown as typeof fetch;
};
beforeAll(() => void ((globalThis as any).window ??= globalThis));
afterEach(() => void (globalThis.fetch = realFetch));

const send = () => sendDesignByEmail("ana@example.com", {} as never).then(() => "sent", (err: Error) => err.message);

test("tells the customer what went wrong, never a code", async () => {
  const messages = [];
  for (const status of [400, 413, 429, 502]) {
    answer(() => new Response("", { status }));
    messages.push(await send());
  }
  answer(() => { throw new TypeError("Failed to fetch"); });
  messages.push(await send());
  expect(messages[0]).toContain("Revisa el correo");
  expect(messages[1]).toContain("pesa demasiado");
  expect(messages[2]).toContain("más tarde");
  expect(messages[3]).toBe(messages[4]!);
  expect(messages.join()).not.toMatch(/\d|fetch/);
});

test("tells an expired design from a server that fails", async () => {
  answer(() => new Response("", { status: 404 }));
  expect(await fetchSentDesign("x")).toBeNull();
  answer(() => new Response("", { status: 503 }));
  await expect(fetchSentDesign("x")).rejects.toThrow("503");
});
