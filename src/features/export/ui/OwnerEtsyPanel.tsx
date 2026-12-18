import { useState } from "react";
import { useExport } from "@/features/export/application/useExport";
import { usePosterContext } from "@/features/poster/ui/PosterContext";
import { etsyFilename } from "@/features/export/domain/etsyFile";
import { posterPngToEtsyJpeg } from "@/features/export/infrastructure/etsyJpeg";
import { triggerDownloadBlob } from "@/features/export/infrastructure/fileDownloader";

/**
 * Only in the owner's browser (core/ownerMode.ts): makes the full-size
 * file for an Etsy order, as a JPEG under Etsy's 20 MB, without going
 * through checkout. Nothing is uploaded or recorded.
 */
export default function OwnerEtsyPanel() {
  const { exportPoster } = useExport();
  const { state } = usePosterContext();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const width = Number(state.form.width);
  const height = Number(state.form.height);
  const place = state.form.displayCity || state.form.location || "";

  const makeFile = async () => {
    setBusy(true);
    setMessage("Generando el archivo a 300 ppp…");
    try {
      const png = await exportPoster("png", { quality: "purchase", download: false, requirePrintSize: true });
      if (!png) throw new Error("No se ha podido generar el póster.");
      setMessage("Pasándolo a JPG…");
      const jpeg = await posterPngToEtsyJpeg(png);
      await triggerDownloadBlob(jpeg, etsyFilename(place, width, height));
      setMessage(`Listo: ${(jpeg.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB. Súbelo al pedido en Etsy.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Algo ha fallado.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="owner-panel" aria-label="Modo tienda">
      <p className="owner-panel__title">Modo tienda</p>
      <p className="owner-panel__info">
        {place || "Sin lugar"} · {width}×{height} cm
      </p>
      <button type="button" className="owner-panel__button" onClick={() => void makeFile()} disabled={busy}>
        {busy ? "Generando…" : "Archivo para Etsy (JPG)"}
      </button>
      {message ? (
        <p className="owner-panel__message" aria-live="polite">
          {message}
        </p>
      ) : null}
      <a className="owner-panel__exit" href="/crear?dueno=salir">
        Salir del modo tienda
      </a>
    </aside>
  );
}
