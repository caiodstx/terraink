import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { trackEvent } from "@/core/services";
import { RESTORE_DESIGN_PATH, storeSentDesign } from "../infrastructure/savedDesign";
import { fetchSentDesign } from "../infrastructure/sentDesignApi";
import "@/styles/order-pages.css";

type Status = "opening" | "expired" | "error";

/** Shown while the design of an email link is downloaded, before the editor. */
export default function OpenSentDesign({ id }: { id: string }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>("opening");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let left = false;
    setStatus("opening");
    fetchSentDesign(id)
      .then((design) => {
        if (left) return;
        if (design === null) {
          setStatus("expired");
          trackEvent("sent_design_expired");
        } else if (storeSentDesign(design)) {
          trackEvent("sent_design_opened");
          navigate(RESTORE_DESIGN_PATH, { replace: true });
        } else {
          setStatus("error");
        }
      })
      .catch(() => {
        if (!left) setStatus("error");
      });
    return () => {
      left = true;
    };
  }, [id, attempt, navigate]);

  if (status === "opening") {
    return (
      <main className="order-page">
        <p role="status">Abriendo tu diseño…</p>
      </main>
    );
  }

  return (
    <main className="order-page">
      <div className="order-page-card" role="alert">
        <a href="/" className="order-page-brand">
          Mapagrama
        </a>
        <h1>No hemos podido abrir tu diseño.</h1>
        <p className="order-page-lead">
          {status === "expired"
            ? "Los guardamos durante 30 días, así que el enlace puede haber caducado. Si es más reciente, vuelve a intentarlo en unos minutos."
            : "Comprueba tu conexión y vuelve a intentarlo."}
        </p>
        <div className="order-page-actions">
          <button type="button" className="order-page-cta" onClick={() => setAttempt((n) => n + 1)}>
            Volver a intentarlo
          </button>
          <a href="/crear" className="order-page-link">
            Crear un mapa nuevo
          </a>
        </div>
      </div>
    </main>
  );
}
