import { useState } from "react";
import { Link } from "react-router-dom";
import { CONTACT_EMAIL } from "@/core/config";
import { trackEvent } from "@/core/analytics";
import {
  RESTORE_DESIGN_PATH,
  hasSavedDesign,
} from "@/features/poster/infrastructure/savedDesign";
import "@/styles/order-pages.css";

const FALLBACK_CONTACT = "contacto@mapagrama.com";

export default function CancelledPage() {
  // Client-only route, so reading localStorage on first render is safe.
  const [canRestore] = useState(() => hasSavedDesign());
  const contactEmail = String(CONTACT_EMAIL ?? "").trim() || FALLBACK_CONTACT;

  return (
    <main className="order-page">
      <div className="order-page-card">
        <a href="/" className="order-page-brand">
          Mapagrama
        </a>
        <p className="order-page-kicker">Pago no completado</p>
        <h1>No se ha hecho ningún cargo.</h1>
        <p className="order-page-lead">
          {canRestore
            ? "Tu diseño sigue guardado en este navegador: puedes retomarlo tal cual lo dejaste."
            : "Puedes volver al editor y terminarlo cuando quieras."}
        </p>

        <div className="order-page-actions">
          <Link
            to={canRestore ? RESTORE_DESIGN_PATH : "/crear"}
            className="order-page-cta"
            onClick={() => trackEvent("checkout_cancel_back_to_editor", { restored: canRestore })}
          >
            {canRestore ? "Volver a mi diseño" : "Volver al editor"}
          </Link>
          <a href="/envios-y-devoluciones/" className="order-page-link">
            Envíos y devoluciones
          </a>
        </div>

        <p className="order-page-help">
          ¿Algo te frenó (tamaño, marco, plazos)? Escríbenos a{" "}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a> y te ayudamos.
        </p>
      </div>
    </main>
  );
}
