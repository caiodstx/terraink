import { physChunk, pngChunk } from "./pngChunks";

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
/** Compressed bytes per IDAT chunk, so a file isn't thousands of tiny ones. */
const IDAT_BYTES = 256 * 1024;

export interface PngEncoder {
  /** Next rows of the image, top to bottom, as canvas RGBA. */
  writeRows(rgba: Uint8Array | Uint8ClampedArray): Promise<void>;
  finish(): Promise<Blob>;
}

/**
 * Writes a PNG strip by strip, so the whole image never has to fit in one
 * canvas (see tilePlan.ts). Opaque RGB: the posters have no transparency.
 * Needs CompressionStream (every browser since spring 2023).
 */
export function createPngEncoder(width: number, height: number, dpi: number): PngEncoder {
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, width);
  headerView.setUint32(4, height);
  header[8] = 8; // bits per channel
  header[9] = 2; // RGB

  const parts: Uint8Array[] = [PNG_SIGNATURE, pngChunk("IHDR", header), physChunk(dpi)];
  const deflate = new CompressionStream("deflate");
  const writer = deflate.writable.getWriter();
  const collected = collectIdat(deflate.readable, parts);
  // The error is reported by writeRows/finish; this only avoids a second,
  // unhandled one if the caller gives up halfway.
  collected.catch(() => {});

  const stride = width * 3;
  let previous = new Uint8Array(stride);
  let current = new Uint8Array(stride);
  let rowsWritten = 0;

  return {
    async writeRows(rgba) {
      const rows = rgba.length / (width * 4);
      const filtered = new Uint8Array(rows * (stride + 1));
      for (let row = 0; row < rows; row += 1) {
        for (let i = 0, from = row * width * 4; i < stride; i += 3, from += 4) {
          current[i] = rgba[from];
          current[i + 1] = rgba[from + 1];
          current[i + 2] = rgba[from + 2];
        }
        filterRow(current, previous, filtered, row * (stride + 1));
        [previous, current] = [current, previous];
      }
      rowsWritten += rows;
      await writer.ready;
      await writer.write(filtered);
    },

    async finish() {
      if (rowsWritten !== height) {
        await writer.abort().catch(() => {});
        throw new Error(`Incomplete PNG: ${rowsWritten} of ${height} rows.`);
      }
      await writer.close();
      await collected;
      parts.push(pngChunk("IEND", new Uint8Array(0)));
      return new Blob(parts as BlobPart[], { type: "image/png" });
    },
  };
}

async function collectIdat(stream: ReadableStream<Uint8Array>, parts: Uint8Array[]): Promise<void> {
  const reader = stream.getReader();
  let pending: Uint8Array[] = [];
  let pendingBytes = 0;
  const flush = () => {
    if (pendingBytes === 0) return;
    const data = new Uint8Array(pendingBytes);
    let offset = 0;
    for (const piece of pending) {
      data.set(piece, offset);
      offset += piece.length;
    }
    parts.push(pngChunk("IDAT", data));
    pending = [];
    pendingBytes = 0;
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    pending.push(value);
    pendingBytes += value.length;
    if (pendingBytes >= IDAT_BYTES) flush();
  }
  flush();
}

/**
 * Writes one row with the PNG filter (none, left or up) that leaves the
 * smallest differences, judged on a sample of its bytes. Map files are flat
 * areas and streets: these three get nearly all of the saving.
 */
function filterRow(row: Uint8Array, above: Uint8Array, out: Uint8Array, offset: number): void {
  const n = row.length;
  let none = 0;
  let left = 0;
  let up = 0;
  for (let i = 3; i < n; i += 7) {
    const value = row[i];
    none += value < 128 ? value : 256 - value;
    const toLeft = (value - row[i - 3]) & 255;
    left += toLeft < 128 ? toLeft : 256 - toLeft;
    const toUp = (value - above[i]) & 255;
    up += toUp < 128 ? toUp : 256 - toUp;
  }

  let to = offset + 1;
  if (up <= left && up <= none) {
    out[offset] = 2;
    for (let i = 0; i < n; i += 1) out[to++] = row[i] - above[i];
  } else if (left <= none) {
    out[offset] = 1;
    out[to++] = row[0];
    out[to++] = row[1];
    out[to++] = row[2];
    for (let i = 3; i < n; i += 1) out[to++] = row[i] - row[i - 3];
  } else {
    out[offset] = 0;
    out.set(row, to);
  }
}
