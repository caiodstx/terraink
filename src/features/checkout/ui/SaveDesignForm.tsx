import { useState } from "react";
import { trackEvent } from "@/core/services";
import { toThumbnailJpeg } from "@/features/export/infrastructure/thumbnail";
import { openLegalDoc } from "@/features/legal/application/legalDoc";
import { designToSend } from "@/features/poster/infrastructure/savedDesign";
import { sendDesignByEmail } from "@/features/poster/infrastructure/sentDesignApi";
import { usePosterContext } from "@/features/poster/ui/PosterContext";
import { readAsDataUrl } from "@/shared/utils/readAsDataUrl";

interface SaveDesignFormProps {
  /** Picture of the poster for the email; null while it is being drawn. */
  thumbnailUrl: string | null;
}

/** For whoever isn't ready to buy: a link to their design, by email. */
export default function SaveDesignForm({ thumbnailUrl }: SaveDesignFormProps) {
  const { state } = usePosterContext();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setError(null);
    try {
      // The email is worth sending without its picture.
      const thumbnail = thumbnailUrl
        ? await fetch(thumbnailUrl)
            .then((res) => res.blob())
            .then((blob) => toThumbnailJpeg(blob))
            .then(readAsDataUrl)
            .catch(() => undefined)
        : undefined;
      await sendDesignByEmail(email.trim(), designToSend(state), thumbnail);
      setStatus("done");
      trackEvent("design_saved_by_email");
    } catch (err) {
      setStatus("idle");
      setError((err as Error).message);
    }
  }

  if (status === "done") {
    return (
      <p className="buy-modal-stock-alert buy-modal-stock-alert-copy" role="status">
        <strong>Enviado a {email.trim()}.</strong> El enlace funciona durante 30 días. Si no lo ves, mira en la carpeta
        de spam.
      </p>
    );
  }

  if (!open) {
    return (
      <button type="button" className="buy-modal-save-toggle" onClick={() => setOpen(true)}>
        ¿Aún no te decides? Guarda tu diseño por correo
      </button>
    );
  }

  return (
    <form className="buy-modal-stock-alert" onSubmit={handleSubmit}>
      <p className="buy-modal-stock-alert-copy">
        <strong>Guarda tu diseño.</strong> Te enviamos un enlace para abrirlo cuando quieras, también desde otro
        dispositivo.
      </p>
      <div className="buy-modal-stock-alert-fields">
        <input
          type="email"
          required
          autoFocus
          autoComplete="email"
          aria-label="Tu correo"
          placeholder="tu@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" disabled={status === "sending"}>
          {status === "sending" ? "Enviando…" : "Enviármelo"}
        </button>
      </div>
      {error ? (
        <p className="buy-modal-error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="buy-modal-stock-alert-note">
        Solo lo usamos para este correo.{" "}
        <button type="button" onClick={() => openLegalDoc("privacy")}>
          Política de privacidad
        </button>
      </p>
    </form>
  );
}
