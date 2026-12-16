import { useState } from "react";
import { trackEvent } from "@/core/services";
import { openLegalDoc } from "@/features/legal/application/legalDoc";
import { createStockAlert } from "../infrastructure/checkoutApi";

interface StockAlertFormProps {
  variantId: string;
  /** "marco dorado de 30×40 cm" */
  productName: string;
}

type Status = "idle" | "sending" | "done" | "error";

/** "Avísame cuando vuelva", shown when the chosen frame is sold out. */
export default function StockAlertForm({ variantId, productName }: StockAlertFormProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    try {
      await createStockAlert(variantId, email.trim());
      setStatus("done");
      trackEvent("stock_alert_requested", { variant: variantId });
    } catch {
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <p className="buy-modal-stock-alert buy-modal-stock-alert-copy" role="status">
        <strong>Apuntado.</strong> Te escribiremos en cuanto vuelva el {productName}.
      </p>
    );
  }

  return (
    <form className="buy-modal-stock-alert" onSubmit={handleSubmit}>
      <p className="buy-modal-stock-alert-copy">
        <strong>El {productName} está agotado.</strong> Déjanos tu correo y te avisamos cuando vuelva.
      </p>
      <div className="buy-modal-stock-alert-fields">
        <input
          type="email"
          required
          autoComplete="email"
          aria-label="Tu correo"
          placeholder="tu@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" disabled={status === "sending"}>
          {status === "sending" ? "Enviando…" : "Avísame"}
        </button>
      </div>
      {status === "error" ? (
        <p className="buy-modal-error" role="alert">
          No se ha podido guardar. Inténtalo de nuevo.
        </p>
      ) : null}
      <p className="buy-modal-stock-alert-note">
        Solo lo usamos para este aviso y después lo borramos.{" "}
        <button type="button" onClick={() => openLegalDoc("privacy")}>
          Política de privacidad
        </button>
      </p>
    </form>
  );
}
