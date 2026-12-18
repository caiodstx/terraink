/**
 * The file for an Etsy order. Etsy takes files of up to 20 MB, and the
 * 50x70 PNG at 300 dpi is about 23 MB, so Etsy gets a JPEG of the same
 * pixels: the best quality that fits.
 */
export const ETSY_MAX_BYTES = 20 * 1024 * 1024;

const QUALITIES = [0.92, 0.86, 0.8, 0.72];

export async function encodeUnderLimit(
  encode: (quality: number) => Promise<Blob>,
  limit = ETSY_MAX_BYTES,
): Promise<Blob> {
  for (const quality of QUALITIES) {
    const blob = await encode(quality);
    if (blob.size <= limit) return blob;
  }
  throw new Error("El archivo no cabe en los 20 MB que admite Etsy.");
}

/**
 * Browsers write JPEGs with no density, so print apps read them as 72 or
 * 96 dpi and suggest a huge size. Writes the real dpi into the JFIF
 * header in place; a file without one is returned as it came.
 */
export function setJpegDpi(bytes: Uint8Array<ArrayBuffer>, dpi: number): Uint8Array<ArrayBuffer> {
  const isJfif =
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes[3] === 0xe0 &&
    bytes[6] === 0x4a && bytes[7] === 0x46 && bytes[8] === 0x49 && bytes[9] === 0x46 && bytes[10] === 0;
  if (!isJfif) return bytes;
  const out = bytes.slice();
  out[13] = 1;
  out[14] = dpi >> 8;
  out[15] = dpi & 0xff;
  out[16] = dpi >> 8;
  out[17] = dpi & 0xff;
  return out;
}

function slug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function etsyFilename(place: string, widthCm: number, heightCm: number): string {
  const name = slug(place);
  return `mapa-${name ? `${name}-` : ""}${widthCm}x${heightCm}.jpg`;
}
