// Downscales an exported poster to a small JPEG for the order emails and
// Stripe Checkout. The API rejects anything wider than 400px (see
// mapagrama-api routes/designs.ts), so this is never a printable file:
// even after paying, the email image must be useless for printing at home
// (a customer could otherwise save it and cancel the order).
export const THUMBNAIL_WIDTH = 360;

export async function toThumbnailJpeg(source: Blob, width = THUMBNAIL_WIDTH): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  try {
    const scale = Math.min(1, width / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))), "image/jpeg", 0.72),
    );
  } finally {
    bitmap.close();
  }
}
