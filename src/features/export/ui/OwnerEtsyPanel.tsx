import { useState, type FormEvent } from "react";
import { enterOwnerKey, leaveOwnerMode, ownerStorage } from "@/core/ownerMode";
import { useExport } from "@/features/export/application/useExport";
import { usePosterContext } from "@/features/poster/ui/PosterContext";
import { etsyFilename } from "@/features/export/domain/etsyFile";
import { posterPngToEtsyJpeg } from "@/features/export/infrastructure/etsyJpeg";
import { triggerDownloadBlob } from "@/features/export/infrastructure/fileDownloader";

/**
 * Only in the owner's browser (core/ownerMode.ts): asks for the key, then
 * makes the full-size file for an Etsy order, as a JPEG under Etsy's
 * 20 MB, without going through checkout. Nothing is uploaded or recorded.
 */
type OwnerView = "off" | "login" | "on";

function dropLoginHash() {
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
}

export default function OwnerEtsyPanel({
  view,
  onViewChange,
}: {
  view: OwnerView;
  onViewChange: (view: OwnerView) => void;
}) {
  const { exportPoster } = useExport();
  const { state } = usePosterContext();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const width = Number(state.form.width);
  const height = Number(state.form.height);
  const place = state.form.displayCity || state.form.location || "";

  const [key, setKey] = useState("");

  const unlock = async (event: FormEvent) => {
    event.preventDefault();
    const store = ownerStorage();
    if (store && (await enterOwnerKey(store, key))) {
      setKey("");
      setMessage("");
      dropLoginHash();
      onViewChange("on");
    } else {
      setMessage("Clave incorrecta.");
    }
  };

  const leave = () => {
    const store = ownerStorage();
    if (store) leaveOwnerMode(store);
    dropLoginHash();
    onViewChange("off");
  };

  if (view === "login") {
    return (
      <aside className="owner-panel" aria-label="Modo tienda">
        <p className="owner-panel__title">Modo tienda</p>
        <form onSubmit={(e) => void unlock(e)}>
          <input type="text" name="username" value="mapagrama-tienda" autoComplete="username" readOnly hidden />
          <input
            className="owner-panel__key"
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Clave"
            aria-label="Clave de la tienda"
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
          <button type="submit" className="owner-panel__button">
            Entrar
          </button>
        </form>
        {message ? (
          <p className="owner-panel__message" aria-live="polite">
            {message}
          </p>
        ) : null}
        <button type="button" className="owner-panel__exit" onClick={leave}>
          Cerrar
        </button>
      </aside>
    );
  }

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
      <button type="button" className="owner-panel__exit" onClick={leave}>
        Salir del modo tienda
      </button>
    </aside>
  );
}
