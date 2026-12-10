import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  fetchReviewContext,
  ReviewLinkNotFoundError,
  submitReview,
  type ReviewContext,
} from "../infrastructure/reviewsApi";
import "@/styles/review.css";

type Status = "loading" | "ready" | "invalid" | "saving" | "done" | "error";

const RATING_LABELS = ["", "No nos ha gustado", "Mejorable", "Está bien", "Nos gusta mucho", "Nos encanta"];

// /opinion?t=<token>&r=<1-5> — landing page for the stars in the
// post-delivery email (mapagrama-api scripts/sendReviewEmails.ts). The
// rating in the URL is preselected but only saved when the form is sent,
// so a mail scanner prefetching the link can't record a fake vote.
export default function ReviewPage() {
  const [params] = useSearchParams();
  const token = params.get("t") ?? "";
  const initialRating = Number(params.get("r"));

  const [status, setStatus] = useState<Status>("loading");
  const [context, setContext] = useState<ReviewContext | null>(null);
  const [rating, setRating] = useState(initialRating >= 1 && initialRating <= 5 ? initialRating : 0);
  const [text, setText] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [city, setCity] = useState("");
  const [publishConsent, setPublishConsent] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    document.title = "Tu opinión — Mapagrama";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);
    return () => robots.remove();
  }, []);

  useEffect(() => {
    if (!token) {
      setStatus("invalid");
      return;
    }
    let cancelled = false;
    fetchReviewContext(token)
      .then((ctx) => {
        if (cancelled) return;
        setContext(ctx);
        if (ctx.review) {
          if (!(initialRating >= 1 && initialRating <= 5) && ctx.review.rating) setRating(ctx.review.rating);
          setText(ctx.review.text ?? "");
          setDisplayName(ctx.review.displayName ?? "");
          setCity(ctx.review.city ?? "");
          setPublishConsent(Boolean(ctx.review.publishConsent));
        } else if (ctx.firstName) {
          setDisplayName(ctx.firstName);
        }
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus(err instanceof ReviewLinkNotFoundError ? "invalid" : "error");
        setErrorMessage((err as Error).message);
      });
    return () => {
      cancelled = true;
    };
    // initialRating only matters on first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!rating) return;
    setStatus("saving");
    try {
      await submitReview(token, { rating, text, displayName, city, publishConsent });
      setStatus("done");
    } catch (err) {
      setStatus(err instanceof ReviewLinkNotFoundError ? "invalid" : "error");
      setErrorMessage((err as Error).message);
    }
  };

  return (
    <main className="review-page">
      <Link to="/" className="review-brand">
        MAPAGRAMA
      </Link>

      {status === "loading" && <p className="review-muted">Cargando…</p>}

      {status === "invalid" && (
        <section className="review-card">
          <h1>Este enlace no es válido</h1>
          <p>Puede que esté incompleto. Si quieres contarnos qué tal tu mapa, responde al correo que te enviamos o escríbenos a contacto@mapagrama.com.</p>
        </section>
      )}

      {status === "done" && (
        <section className="review-card review-card--done">
          <h1>Gracias{context?.firstName ? `, ${context.firstName}` : ""}</h1>
          <p>
            Hemos guardado tu opinión. La leemos nosotros, una a una.
            {rating <= 3
              ? " Si algo no ha ido bien, responde al correo y lo hablamos: queremos arreglarlo."
              : " Si te apetece mandarnos una foto del cuadro colgado, responde al correo con ella."}
          </p>
          <Link to="/crear" className="review-button">
            Diseñar otro mapa
          </Link>
        </section>
      )}

      {(status === "ready" || status === "saving" || status === "error") && (
        <form className="review-card" onSubmit={onSubmit}>
          <p className="review-eyebrow">Tu opinión</p>
          <h1>¿Qué tal ha quedado{context?.productLabel ? ` tu ${context.productLabel.toLowerCase()}` : " tu mapa"}?</h1>

          <fieldset className="review-stars">
            <legend>Valoración</legend>
            {[1, 2, 3, 4, 5].map((value) => (
              <label key={value} className={value <= rating ? "is-on" : ""}>
                <input
                  type="radio"
                  name="rating"
                  value={value}
                  checked={rating === value}
                  onChange={() => setRating(value)}
                />
                <span aria-hidden="true">★</span>
                <span className="sr-only">{value} de 5</span>
              </label>
            ))}
            <span className="review-rating-label" aria-live="polite">
              {RATING_LABELS[rating] ?? ""}
            </span>
          </fieldset>

          <label className="review-field">
            <span>Cuéntanos lo que quieras (opcional)</span>
            <textarea
              rows={5}
              maxLength={2000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Qué ciudad elegiste, para quién era, cómo quedó en la pared…"
            />
          </label>

          <div className="review-row">
            <label className="review-field">
              <span>Nombre (opcional)</span>
              <input value={displayName} maxLength={60} onChange={(e) => setDisplayName(e.target.value)} />
            </label>
            <label className="review-field">
              <span>Ciudad (opcional)</span>
              <input value={city} maxLength={60} onChange={(e) => setCity(e.target.value)} />
            </label>
          </div>

          <label className="review-consent">
            <input type="checkbox" checked={publishConsent} onChange={(e) => setPublishConsent(e.target.checked)} />
            <span>Podéis publicar mi opinión en mapagrama.com con mi nombre de pila y mi ciudad.</span>
          </label>

          {status === "error" && <p className="review-error">{errorMessage || "Algo ha fallado. Inténtalo de nuevo."}</p>}

          <button type="submit" className="review-button" disabled={!rating || status === "saving"}>
            {status === "saving" ? "Enviando…" : "Enviar opinión"}
          </button>
          {!rating && <p className="review-muted">Elige de 1 a 5 estrellas para enviar.</p>}
        </form>
      )}
    </main>
  );
}
