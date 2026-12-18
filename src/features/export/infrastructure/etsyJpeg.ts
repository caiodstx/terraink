import { releaseCanvas } from "@/shared/utils/canvas";
import { PRINT_DPI } from "../domain/posterSize";
import { encodeUnderLimit, setJpegDpi } from "../domain/etsyFile";

/**
 * The poster PNG as a JPEG that fits Etsy's 20 MB, same pixels and 300
 * dpi. Needs one canvas the size of the poster (49 megapixels for a
 * 50x70), which a computer's browser handles; it is meant for the shop
 * owner's computer, not for phones.
 */
export async function posterPngToEtsyJpeg(png: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(png);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Este navegador no puede preparar el JPG.");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  try {
    const jpeg = await encodeUnderLimit(
      (quality) =>
        new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo crear el JPG."))), "image/jpeg", quality),
        ),
    );
    const bytes = setJpegDpi(new Uint8Array(await jpeg.arrayBuffer()), PRINT_DPI);
    return new Blob([bytes], { type: "image/jpeg" });
  } finally {
    releaseCanvas(canvas);
  }
}
