import { physChunk } from "./pngChunks";

function injectDpiChunk(pngBytes: Uint8Array<ArrayBuffer>, dpi: number): Uint8Array<ArrayBuffer> {
  if (dpi <= 0 || !Number.isFinite(dpi)) {
    return pngBytes;
  }

  // PNG signature is 8 bytes, first chunk is expected to be IHDR.
  if (pngBytes.length < 33) {
    return pngBytes;
  }

  const ihdrLength =
    (pngBytes[8] << 24) |
    (pngBytes[9] << 16) |
    (pngBytes[10] << 8) |
    pngBytes[11];
  const insertAt = 8 + 12 + ihdrLength;
  if (insertAt > pngBytes.length) {
    return pngBytes;
  }

  const chunk = physChunk(dpi);
  const result = new Uint8Array(pngBytes.length + chunk.length);
  result.set(pngBytes.subarray(0, insertAt), 0);
  result.set(chunk, insertAt);
  result.set(pngBytes.subarray(insertAt), insertAt + chunk.length);
  return result;
}

export async function createPngBlob(
  canvas: HTMLCanvasElement,
  dpi: number = 300,
): Promise<Blob> {
  const baseBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Failed to create PNG blob from canvas."));
      }
    }, "image/png");
  });

  const bytes = new Uint8Array(await baseBlob.arrayBuffer());
  const withDpi = injectDpiChunk(bytes, dpi);
  return new Blob([withDpi], { type: "image/png" });
}
