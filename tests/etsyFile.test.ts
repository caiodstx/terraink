import { describe, expect, test } from "bun:test";
import { ETSY_MAX_BYTES, encodeUnderLimit, setJpegDpi, etsyFilename } from "../src/features/export/domain/etsyFile";
import {
  checkStoredOwnerKey,
  enterOwnerKey,
  hasOwnerFlag,
  leaveOwnerMode,
  matchesKeyHash,
} from "../src/core/ownerMode";

// A JPEG as a canvas writes it: SOI, then a JFIF APP0 segment with no density.
function canvasJpeg(): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01,
    0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
  ]);
}

describe("setJpegDpi", () => {
  test("writes 300 dpi into the JFIF header so print apps read the real size", () => {
    const out = setJpegDpi(canvasJpeg(), 300);
    expect(out[13]).toBe(1); // units: dots per inch
    expect((out[14] << 8) | out[15]).toBe(300);
    expect((out[16] << 8) | out[17]).toBe(300);
    expect(out.length).toBe(canvasJpeg().length);
  });

  test("leaves a file without a JFIF header untouched", () => {
    const exif = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00]);
    expect(Array.from(setJpegDpi(exif, 300))).toEqual(Array.from(exif));
  });
});

describe("encodeUnderLimit", () => {
  test("keeps the best quality that fits Etsy's 20 MB", async () => {
    const tried: number[] = [];
    const sizes: Record<string, number> = { "0.92": 23e6, "0.86": 19e6 };
    const blob = await encodeUnderLimit(async (q) => {
      tried.push(q);
      return new Blob([new Uint8Array(sizes[String(q)] ?? 1)]);
    });
    expect(tried).toEqual([0.92, 0.86]);
    expect(blob.size).toBe(19e6);
    expect(ETSY_MAX_BYTES).toBe(20 * 1024 * 1024);
  });

  test("fails clearly when not even the lowest quality fits", async () => {
    await expect(encodeUnderLimit(async () => new Blob([new Uint8Array(ETSY_MAX_BYTES + 1)]))).rejects.toThrow(
      /20 MB/,
    );
  });
});

test("etsyFilename names the place and the size", () => {
  expect(etsyFilename("A Coruña", 50, 70)).toBe("mapa-a-coruna-50x70.jpg");
  expect(etsyFilename("", 30, 40)).toBe("mapa-30x40.jpg");
});

describe("owner mode", () => {
  // sha-256("prueba")
  const hash = "655e786674d9d3e77bc05ed1de37b4b6bc89f788829f9f3c679e7687b410c89b";

  test("accepts only the key whose hash is in the code", async () => {
    expect(await matchesKeyHash("prueba", hash)).toBe(true);
    expect(await matchesKeyHash("Prueba", hash)).toBe(false);
    expect(await matchesKeyHash("", hash)).toBe(false);
  });

  function fakeStorage() {
    const data = new Map<string, string>();
    return {
      data,
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
  }

  test("a wrong key stores nothing", async () => {
    const store = fakeStorage();
    expect(await enterOwnerKey(store, "otra", hash)).toBe(false);
    expect(store.data.size).toBe(0);
  });

  test("the right key unlocks this browser and turns its stats off", async () => {
    const store = fakeStorage();
    expect(await enterOwnerKey(store, "prueba", hash)).toBe(true);
    expect(await checkStoredOwnerKey(store, hash)).toBe(true);
    expect(store.getItem("umami.disabled")).toBe("1");
    expect(hasOwnerFlag(store)).toBe(true);
  });

  test("copying the hash from the public code into the browser does not unlock it", async () => {
    const store = fakeStorage();
    store.setItem("mapagrama.owner", hash);
    expect(await checkStoredOwnerKey(store, hash)).toBe(false);
    expect(store.getItem("mapagrama.owner")).toBeNull();
  });

  test("leaving owner mode forgets the key and turns stats back on", async () => {
    const store = fakeStorage();
    await enterOwnerKey(store, "prueba", hash);
    leaveOwnerMode(store);
    expect(store.data.size).toBe(0);
    expect(await checkStoredOwnerKey(store, hash)).toBe(false);
  });
});
