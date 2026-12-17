import {
  CONTACT_EMAIL,
  LEGAL_NOTICE_URL,
  PRIVACY_URL,
  TERMS_URL,
  WITHDRAWAL_URL,
  SOURCE_CODE_URL,
} from "@/core/config";
import { openLegalDoc } from "@/features/legal/application/legalDoc";

const FEATURED_CITIES = [
  ["madrid", "Madrid"],
  ["barcelona", "Barcelona"],
  ["valencia", "Valencia"],
  ["sevilla", "Sevilla"],
  ["bilbao", "Bilbao"],
  ["gijon", "Gijón"],
] as const;

const LEGAL_DOCS = [
  { label: "Aviso legal", doc: "imprint" as const, url: LEGAL_NOTICE_URL },
  { label: "Privacidad", doc: "privacy" as const, url: PRIVACY_URL },
  { label: "Condiciones de venta", doc: "terms" as const, url: TERMS_URL },
  { label: "Desistimiento", doc: "withdrawal" as const, url: WITHDRAWAL_URL },
];

// Landing-only footer (the editor keeps the compact FooterNote bar).
// Same legal links and OSM credit as FooterNote.
export default function LandingFooter() {
  const contactEmail = String(CONTACT_EMAIL ?? "").trim() || "contacto@mapagrama.com";
  const legalDocs = LEGAL_DOCS.filter(({ url }) => Boolean(String(url ?? "").trim()));

  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="lp-footer-top">
          <span className="lp-brand lp-brand--footer">
            <img src="/assets/logo.svg" alt="" width={20} height={20} />
            <span>Mapagrama</span>
          </span>
          <nav className="lp-footer-nav" aria-label="Pie de página">
            <a href="#estilos" className="lp-link lp-link--muted">Estilos</a>
            <a href="#precios" className="lp-link lp-link--muted">Precios</a>
            <a href="#preguntas" className="lp-link lp-link--muted">Preguntas</a>
            <a href="/mapa/para-imprimir/" className="lp-link lp-link--muted">
              Mapa para imprimir
            </a>
            <a href="/envios-y-devoluciones/" className="lp-link lp-link--muted">
              Envíos y devoluciones
            </a>
            <a href={`mailto:${contactEmail}`} className="lp-link lp-link--muted">
              {contactEmail}
            </a>
          </nav>
        </div>

        <p className="lp-footer-cities">
          <span>Mapas por ciudad:</span>
          {FEATURED_CITIES.map(([slug, name]) => (
            <a key={slug} href={`/mapa/${slug}/`} className="lp-link lp-link--muted">
              {name}
            </a>
          ))}
          <a href="#landing-cities" className="lp-link lp-link--muted">
            Ver todas
          </a>
        </p>

        <div className="lp-footer-bottom">
          <p>
            © 2026 Mapagrama · Pago seguro con Stripe
            {legalDocs.map(({ label, doc }) => (
              <span key={doc}>
                {" · "}
                <button type="button" className="lp-link lp-link--muted" onClick={() => openLegalDoc(doc)}>
                  {label}
                </button>
              </span>
            ))}
          </p>
          <p>
            Datos del mapa ©{" "}
            <a
              className="lp-link lp-link--muted"
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              colaboradores de OpenStreetMap
            </a>
            {" · "}Teselas ©{" "}
            <a className="lp-link lp-link--muted" href="https://openmaptiles.org/" target="_blank" rel="noreferrer">
              OpenMapTiles
            </a>
            {" · "}
            <a className="lp-link lp-link--muted" href="https://openfreemap.org/" target="_blank" rel="noreferrer">
              OpenFreeMap
            </a>
            {" · "}
            <a className="lp-link lp-link--muted" href="https://nominatim.openstreetmap.org/" target="_blank" rel="noreferrer">
              Nominatim
            </a>
            {" · "}
            <a className="lp-link lp-link--muted" href="https://maplibre.org/" target="_blank" rel="noreferrer">
              MapLibre
            </a>
            {" · "}
            <a className="lp-link lp-link--muted" href={SOURCE_CODE_URL} target="_blank" rel="noreferrer">
              Código fuente (AGPL)
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
