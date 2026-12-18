import { Link, useSearchParams } from "react-router-dom";
import { CONTACT_EMAIL } from "@/core/config";
import { useOrderReference } from "../application/useOrderReference";
import "@/styles/order-pages.css";

const FALLBACK_CONTACT = "contacto@mapagrama.com";

// What happens after paying, in order. Kept to what is actually true today:
// confirmation email from the Stripe webhook, print-on-demand at Gelato,
// tracking email from the Gelato webhook (meta 01), and our damage policy
// (see /envios-y-devoluciones/).
const NEXT_STEPS = [
  {
    title: "Confirmación por correo",
    body: "Te acabamos de mandar el resumen del pedido. Si no lo ves en unos minutos, mira en Promociones o en Spam.",
  },
  {
    title: "A imprenta",
    body: "Lo imprimimos bajo pedido en papel mate de 200 g/m². Si elegiste marco, sale ya montado.",
  },
  {
    title: "En camino",
    body: "En cuanto sale de imprenta te escribimos con el número de seguimiento y la fecha estimada de entrega.",
  },
  {
    title: "En tu pared",
    body: "Si llega dañado o con un fallo de impresión, mándanos una foto y lo solucionamos.",
  },
];

// Digital-only orders: nothing is printed or shipped.
const DIGITAL_STEPS = [
  {
    title: "Pago confirmado",
    body: "Te acabamos de mandar el enlace de descarga por correo. Si no lo ves en unos minutos, mira en Promociones o en Spam.",
  },
  {
    title: "Descarga tu archivo",
    body: "PNG a 300 ppp, sin marca de agua. El enlace funciona 30 días: descárgalo y guárdalo.",
  },
  {
    title: "Imprímelo a tamaño real",
    body: "En papel mate de 200 g/m² o más, sin “ajustar a página” ni márgenes, para que salga igual que en pantalla.",
  },
];

export default function ThankYouPage() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const { reference, order, isLoading } = useOrderReference(sessionId);
  const isDigital = Boolean(order?.digital);
  const steps = isDigital ? DIGITAL_STEPS : NEXT_STEPS;
  const contactEmail = String(CONTACT_EMAIL ?? "").trim() || FALLBACK_CONTACT;

  return (
    <main className="order-page">
      <div className="order-page-card">
        <a href="/" className="order-page-brand">
          Mapagrama
        </a>
        <p className="order-page-kicker">Pedido confirmado</p>
        <h1>{isDigital ? "Gracias. Tu mapa ya está listo." : "Gracias. Tu mapa ya está en marcha."}</h1>
        {reference ? (
          <p className="order-page-ref">
            Referencia <strong>{reference}</strong>
          </p>
        ) : isLoading ? (
          <p className="order-page-ref">Preparando tu referencia de pedido…</p>
        ) : null}

        {isDigital && order?.downloadUrl ? (
          <a href={order.downloadUrl} className="order-page-cta order-page-download" download>
            Descargar mi archivo
          </a>
        ) : null}

        {!isDigital && order?.digitalAddon ? (
          <p className="order-page-ref">
            El archivo digital te llega en el correo de envío, cuando el póster salga de imprenta.
          </p>
        ) : null}

        <ol className="order-page-steps">
          {steps.map((step, index) => (
            <li key={step.title} className={index === 0 ? "is-done" : undefined}>
              <span className="order-page-step-dot" aria-hidden="true" />
              <div>
                <strong>{step.title}</strong>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        {!isDigital ? (
          <p className="order-page-ref">
            ¿Es un regalo y no llega a tiempo?{" "}
            <a href="/regalo-en-camino/" className="order-page-inline-link">
              Imprime una tarjeta para entregarlo ese día
            </a>
          </p>
        ) : null}

        <div className="order-page-actions">
          <Link to="/crear" className={isDigital ? "order-page-link" : "order-page-cta"}>
            Diseñar otro póster
          </Link>
          <a href="/envios-y-devoluciones/" className="order-page-link">
            Envíos y devoluciones
          </a>
        </div>

        <p className="order-page-help">
          ¿Alguna duda con el pedido? Escríbenos a{" "}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
          {reference ? " indicando la referencia" : ""}.
        </p>
      </div>
    </main>
  );
}
