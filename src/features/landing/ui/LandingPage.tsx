import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import EmailCaptureBanner from "./EmailCaptureBanner";
import FaqList, { type FaqItem } from "./FaqList";
import HeroPreview from "./HeroPreview";
import LandingFooter from "./LandingFooter";
import PricingSection from "./PricingSection";
import ReviewsSection from "./ReviewsSection";
import StickyMobileCta from "./StickyMobileCta";
import { useReveal } from "./useReveal";
import { trackEvent } from "@/core/analytics";
import { fetchShippingEstimate } from "@/features/checkout/infrastructure/checkoutApi";
import { reyesBanner } from "../domain/reyesBanner";
import { preloadEditorOnIntent } from "@/editorPreload";
import { CITIES } from "@/data/cities";
import { GIFT_INTENTS } from "@/data/giftIntents";
import { REVIEWS } from "@/data/reviews";
import { STYLES, styleEditorPath, styleImage } from "@/data/styles";
import {
  exampleAvifSrcSet,
  LANDING_FEATURED_STYLE_SIZES,
  LANDING_STYLE_SIZES,
} from "@/shared/utils/exampleImage";

// One room photo per style (public/assets/examples/mockups/<image>.jpg), each
// in a city and map shape the style grid above does not show, so the wall
// adds places instead of repeating the grid. Midnight Blue keeps its older
// Valencia photo.
const WALL_CITY: Record<string, [image: string, city: string]> = {
  realista: ["realista-santander", "Santander"],
  "midnight-blue": ["hero-valencia", "Valencia"],
  terracota: ["terracota-cordoba", "Córdoba"],
  carrara: ["carrara-salamanca", "Salamanca"],
  noir: ["noir-pamplona", "Pamplona"],
  bosque: ["bosque-oviedo", "Oviedo"],
  oceano: ["oceano-cadiz", "Cádiz"],
  atardecer: ["atardecer-alicante", "Alicante"],
  blueprint: ["blueprint-toledo", "Toledo"],
};
const WALL_PHOTOS = STYLES.map((style) => {
  const [image, city] = WALL_CITY[style.slug];
  return { image, city, detail: style.name };
});

const STEPS = [
  { title: "Busca tu lugar", body: "Una ciudad, un pueblo, una playa: cualquier sitio del mundo." },
  { title: "Dale tu estilo", body: "Colores, forma del mapa, capas, texto y marco, con vista previa en directo." },
  { title: "Te llega a casa", body: "Se imprime bajo pedido y te mandamos el seguimiento por correo." },
];

// Kept word-for-word identical to the visible FAQ below: Google requires
// FAQPage structured data to match on-page content. Both render from
// this one array, so they can't drift apart.
const FAQ_ITEMS: FaqItem[] = [
  {
    question: "¿Puedo hacer el mapa de cualquier ciudad o pueblo?",
    answer:
      "Sí. Los datos vienen de OpenStreetMap, que cubre todo el mundo: puedes encuadrar una capital, un pueblo, una playa o una comarca entera, no solo en España.",
  },
  {
    question: "¿Cuánto tarda en llegar?",
    answer:
      "Se imprime bajo pedido en España o la UE en cuanto se confirma el pago. Antes de pagar ves la fecha estimada del envío normal, que va incluido, y puedes elegir el exprés por 4,95 € si llega antes. Cuando sale de imprenta te mandamos por correo el enlace de seguimiento.",
  },
  {
    question: "¿Qué tamaños y acabados hay?",
    answer:
      "Póster de 30×40 o 50×70 cm en papel mate de 200 g/m², sin marco o enmarcado en madera natural o negro.",
  },
  {
    question: "¿Viene listo para colgar?",
    answer:
      "Si eliges marco, sí: llega montado y listo para colgar. La lámina sin marco tiene medidas estándar, así que encaja en cualquier marco de 30×40 o 50×70 cm.",
  },
  {
    question: "¿Puedo comprar solo el archivo para imprimirlo yo?",
    answer:
      "Sí. Por 12 € (30×40 cm) o 15 € (50×70 cm) te llevas el PNG a 300 ppp, sin marca de agua, y te llega por correo nada más pagar. Si compras el póster impreso, puedes añadir el archivo por 5 € más: te lo enviamos cuando el póster sale de imprenta.",
  },
  {
    question: "¿Y si llega dañado?",
    answer:
      "Escríbenos a contacto@mapagrama.com con una foto y te enviamos otro sin coste. No hace falta que devuelvas el dañado.",
  },
  {
    question: "¿Puedo devolverlo si cambio de opinión?",
    answer:
      "Al ser un producto personalizado hecho a medida, no aplica el derecho de desistimiento de 14 días (art. 103 LGDCU). Tampoco en el archivo digital, que recibes al momento con tu consentimiento. Por eso puedes ver la vista previa exacta, gratis, antes de pagar.",
  },
  {
    question: "¿Cómo se paga?",
    answer:
      "Con tarjeta u otros métodos a través de Stripe Checkout, de forma segura. El pedido se confirma solo cuando se confirma el pago.",
  },
];

const PRODUCT_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Póster de mapa personalizado",
  description:
    "Póster de mapa de cualquier ciudad, personalizable en colores, capas y texto, impreso bajo demanda en papel mate de 200 g/m² y enviado desde España o la UE.",
  image: "https://mapagrama.com/assets/banner.jpg",
  brand: { "@type": "Brand", name: "Mapagrama" },
  offers: {
    "@type": "AggregateOffer",
    priceCurrency: "EUR",
    lowPrice: "29",
    highPrice: "89",
    offerCount: "4",
    availability: "https://schema.org/InStock",
    url: "https://mapagrama.com/crear",
  },
  // Only from 3 real reviews — Google requires aggregateRating to reflect
  // genuine data, and ReviewsSection.tsx itself won't render below 2.
  ...(REVIEWS.length >= 3
    ? {
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: (
            REVIEWS.reduce((sum, r) => sum + r.rating, 0) / REVIEWS.length
          ).toFixed(1),
          reviewCount: String(REVIEWS.length),
        },
      }
    : {}),
};

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};

const NAV = [
  { href: "#estilos", label: "Estilos" },
  { href: "#calidad", label: "Calidad" },
  { href: "#precios", label: "Precios" },
  { href: "#preguntas", label: "Preguntas" },
];

function QualityFigure() {
  return (
    <svg
      viewBox="0 0 560 400"
      className="lp-quality-svg"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Detalle de la esquina de un póster enmarcado: marco, frontal transparente y papel mate de 200 gramos"
    >
      <rect width="560" height="400" fill="#F4EEE5" />
      <polygon points="62,62 355,62 355,342 62,342" fill="#3C2814" fillOpacity="0.08" />
      <path d="M50,50 L345,50 L345,92 L92,92 L92,330 L50,330 Z" fill="#B48A5A" />
      <line x1="50" y1="50" x2="92" y2="92" stroke="#9A7347" strokeWidth="1" />
      <rect x="92" y="92" width="253" height="238" fill="#FBF8F3" />
      <rect x="122" y="122" width="223" height="208" fill="#132238" />
      <g stroke="#284066" strokeWidth="1" fill="none">
        <path d="M122,160 L345,152 M122,200 L345,208 M122,248 L345,236 M122,290 L345,296" />
        <path d="M168,122 L160,330 M220,122 L232,330 M282,122 L274,330" />
      </g>
      <g stroke="#C8A962" strokeWidth="2" fill="none">
        <path d="M122,226 Q210,198 345,164" />
        <path d="M192,122 Q212,215 248,330" />
      </g>
      <polygon points="92,92 225,92 92,225" fill="#FFFFFF" fillOpacity="0.16" />
      <g fontSize="11.5" fill="#231E1A">
        <circle cx="72" cy="70" r="2.5" fill="#9A733A" />
        <polyline points="72,70 370,70" fill="none" stroke="#9A733A" strokeWidth="0.9" />
        <text x="380" y="68" fontWeight="600">Marco de madera natural</text>
        <text x="380" y="84" fill="#6E6459" fontSize="10.5">o aluminio negro</text>
        <circle cx="150" cy="110" r="2.5" fill="#9A733A" />
        <polyline points="150,110 370,145" fill="none" stroke="#9A733A" strokeWidth="0.9" />
        <text x="380" y="143" fontWeight="600">Frontal transparente</text>
        <text x="380" y="159" fill="#6E6459" fontSize="10.5">Protege el papel del polvo</text>
        <circle cx="108" cy="215" r="2.5" fill="#9A733A" />
        <polyline points="108,215 370,220" fill="none" stroke="#9A733A" strokeWidth="0.9" />
        <text x="380" y="218" fontWeight="600">Papel mate 200 g/m²</text>
        <text x="380" y="234" fill="#6E6459" fontSize="10.5">No hace brillos con la luz</text>
        <circle cx="235" cy="280" r="2.5" fill="#9A733A" />
        <polyline points="235,280 370,295" fill="none" stroke="#9A733A" strokeWidth="0.9" />
        <text x="380" y="293" fontWeight="600">Archivo a 300 ppp</text>
        <text x="380" y="309" fill="#6E6459" fontSize="10.5">Calles finas nítidas de cerca</text>
      </g>
    </svg>
  );
}

export default function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const heroCtaRef = useRef<HTMLAnchorElement>(null);
  useReveal(rootRef);

  useEffect(() => {
    trackEvent("landing_view");
    // The editor keeps its dark browser chrome; the landing is light.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const previous = meta?.content;
    if (meta) meta.content = "#FBF8F3";
    return () => {
      if (meta && previous) meta.content = previous;
    };
  }, []);

  useEffect(() => preloadEditorOnIntent(), []);

  // Gelato's dates change every day and the HTML is cached at the edge, so
  // the Reyes line is worked out in the browser, after the first paint.
  const [reyes, setReyes] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchShippingEstimate("poster-30x40", false)
      .then((estimate) => {
        // sv-SE writes dates as YYYY-MM-DD.
        const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
        if (!cancelled) setReyes(reyesBanner(today, estimate));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="landing-page" ref={rootRef}>
      {reyes ? (
        <p className="lp-topbar lp-topbar--season">
          <a href="/regalo-reyes/" onClick={() => trackEvent("reyes_banner_click")}>
            {reyes} <span className="lp-topbar-more">Ver opciones</span>
          </a>
        </p>
      ) : (
        <p className="lp-topbar">
          Impreso bajo pedido en España y la UE <span aria-hidden="true">·</span> Envío incluido{" "}
          <span aria-hidden="true">·</span> Vista previa gratis, sin registro
        </p>
      )}

      <header className="lp-header">
        <div className="lp-wrap lp-header-row">
          <a href="/" className="lp-brand" aria-label="Mapagrama, inicio">
            <img src="/assets/logo.svg" alt="" width={36} height={36} />
            <span>Mapagrama</span>
          </a>
          <nav className="lp-nav" aria-label="Principal">
            {NAV.map(({ href, label }) => (
              <a key={href} href={href} className="lp-link">
                {label}
              </a>
            ))}
          </nav>
          <Link
            to="/crear"
            className="lp-btn lp-btn--primary lp-btn--small"
            onClick={() => trackEvent("landing_header_cta")}
          >
            Crear mi mapa
          </Link>
        </div>
      </header>

      <main>
        <section className="lp-hero" aria-labelledby="hero-title">
          <div className="lp-wrap lp-hero-grid">
            <div className="lp-hero-copy">
              <h1 id="hero-title">El mapa del lugar que significa algo.</h1>
              <p className="lp-lead">
                La ciudad donde creciste, el barrio de vuestro primer piso o el
                pueblo de los veranos. Lo diseñas en un par de minutos y te
                llega a casa impreso en papel mate, para tu pared o para regalar.
              </p>
              <div className="lp-hero-actions">
                <Link
                  to="/crear"
                  ref={heroCtaRef}
                  className="lp-btn lp-btn--primary"
                  onClick={() => trackEvent("landing_hero_cta")}
                >
                  Diseñar mi mapa
                </Link>
                <a href="#precios" className="lp-link lp-link--strong">
                  Desde 29 €, envío incluido
                </a>
              </div>
              <p className="lp-hero-trust">
                Vista previa gratis al instante · Sin registro · Pago seguro con Stripe
              </p>
            </div>
            <HeroPreview />
          </div>
        </section>

        <section className="lp-how-band" aria-labelledby="como-title">
          <div className="lp-wrap lp-how" data-reveal>
            <h2 id="como-title" className="lp-h2-small">Cómo funciona</h2>
            <ol className="lp-rows">
              {STEPS.map(({ title, body }) => (
                <li key={title} className="lp-row">
                  <h3>{title}</h3>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="estilos" className="lp-band" aria-labelledby="estilos-title">
          <div className="lp-wrap">
            <div className="lp-section-head" data-reveal>
              <h2 id="estilos-title">Nueve estilos para empezar</h2>
              <p>
                El mapa puede ocupar todo el póster, ir en círculo o en
                recuadro. En el editor cambias la forma, cada color, las capas
                del mapa y el texto a tu gusto.
              </p>
            </div>
            <div className="lp-styles-grid">
              {STYLES.map((style, index) => {
                const { slug, themeId, name, teaser } = style;
                return (
                <article
                  key={slug}
                  className="lp-style-card"
                  data-reveal
                  style={{ "--reveal-delay": `${(index % 4) * 50}ms` } as React.CSSProperties}
                >
                  {/* Plain <a>: /estilo/* are static pages outside the SPA
                      router (scripts/generate-city-pages.mjs). */}
                  <a href={`/estilo/${slug}/`} className="lp-style-media">
                    <picture>
                      <source
                        type="image/avif"
                        srcSet={exampleAvifSrcSet(`/assets/examples/${styleImage(style)}`)}
                        sizes={index === 0 ? LANDING_FEATURED_STYLE_SIZES : LANDING_STYLE_SIZES}
                      />
                      <source srcSet={`/assets/examples/${styleImage(style)}.webp`} type="image/webp" />
                      <img
                        src={`/assets/examples/${styleImage(style)}.jpg`}
                        alt={`Póster de mapa de ${style.city.name}, estilo ${name}`}
                        width={900}
                        height={1200}
                        loading="lazy"
                      />
                    </picture>
                  </a>
                  <div className="lp-style-meta">
                    <div>
                      <h3>
                        <a href={`/estilo/${slug}/`}>{name}</a>
                      </h3>
                      <p>{teaser}</p>
                    </div>
                    <Link
                      to={styleEditorPath(style)}
                      className="lp-link lp-link--muted"
                      aria-label={`Usar el estilo ${name}`}
                      onClick={() => trackEvent("landing_style_use", { theme: themeId })}
                    >
                      Usar
                    </Link>
                  </div>
                </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="lp-band lp-band--linen" aria-labelledby="pared-title">
          <div className="lp-wrap">
            <div className="lp-section-head" data-reveal>
              <h2 id="pared-title">Así queda en una pared</h2>
              <p>Un póster de cada estilo, hecho con el editor.</p>
            </div>
            <div className="lp-wall-grid">
              {WALL_PHOTOS.map(({ image, city, detail }, index) => (
                <figure
                  key={image}
                  className="lp-wall-photo"
                  data-reveal
                  style={{ "--reveal-delay": `${index * 60}ms` } as React.CSSProperties}
                >
                  <div className="lp-wall-img">
                    <picture>
                      <source
                        type="image/avif"
                        srcSet={exampleAvifSrcSet(`/assets/examples/mockups/${image}`)}
                        sizes={index === 0 ? LANDING_FEATURED_STYLE_SIZES : LANDING_STYLE_SIZES}
                      />
                      <source srcSet={`/assets/examples/mockups/${image}.webp`} type="image/webp" />
                      <img
                        src={`/assets/examples/mockups/${image}.jpg`}
                        alt={`Póster de mapa de ${city} enmarcado en una habitación`}
                        width={900}
                        height={1125}
                        loading="lazy"
                      />
                    </picture>
                  </div>
                  <figcaption>
                    <span>{city}</span>
                    <span>{detail}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section id="calidad" className="lp-band" aria-labelledby="calidad-title">
          <div className="lp-wrap lp-quality">
            <div className="lp-quality-figure" data-reveal>
              <QualityFigure />
            </div>
            <div data-reveal>
              <h2 id="calidad-title">Hecho para colgar, no para guardar en un cajón.</h2>
              <p className="lp-body">
                Cada mapa se genera a 300 ppp y se imprime bajo pedido en papel
                mate de 200 g/m², así que se lee hasta la calle más estrecha y
                no refleja la luz de la ventana. Si eliges marco, llega montado.
              </p>
              <dl className="lp-specs">
                <div>
                  <dt>Papel</dt>
                  <dd>Mate, 200 g/m²</dd>
                </div>
                <div>
                  <dt>Marcos</dt>
                  <dd>Madera natural o negro</dd>
                </div>
                <div>
                  <dt>Producción</dt>
                  <dd>Bajo pedido en España o la UE, según tamaño y dirección</dd>
                </div>
                <div>
                  <dt>Seguimiento</dt>
                  <dd>Te mandamos el enlace por correo en cuanto sale de imprenta</dd>
                </div>
                <div>
                  <dt>Si llega dañado</dt>
                  <dd>Mándanos una foto y te enviamos otro sin coste</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        <PricingSection />

        <ReviewsSection />

        <section className="lp-band" aria-labelledby="regalos-title">
          <div className="lp-wrap">
            <div className="lp-section-head" data-reveal>
              <h2 id="regalos-title">Ideas de regalo</h2>
              <p>Un lugar compartido dice más que cualquier tarjeta.</p>
            </div>
            <ul className="lp-rows lp-gifts" data-reveal>
              {GIFT_INTENTS.filter((gift) => gift.onLanding !== false).map(({ slug, title, teaser }) => (
                <li key={slug}>
                  <a href={`/${slug}/`} className="lp-row">
                    <h3>{title}</h3>
                    <p>{teaser}</p>
                  </a>
                </li>
              ))}
            </ul>
            <EmailCaptureBanner />
          </div>
        </section>

        <section id="preguntas" className="lp-band lp-band--linen" aria-labelledby="preguntas-title">
          <div className="lp-wrap lp-faq-wrap">
            <div className="lp-section-head" data-reveal>
              <h2 id="preguntas-title">Preguntas frecuentes</h2>
              <p>
                ¿Algo más? Escríbenos a{" "}
                <a className="lp-link" href="mailto:contacto@mapagrama.com">
                  contacto@mapagrama.com
                </a>
              </p>
            </div>
            <FaqList items={FAQ_ITEMS} />
          </div>
        </section>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(PRODUCT_SCHEMA) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA) }}
        />

        <section className="lp-band lp-band--tight" id="landing-cities" aria-labelledby="ciudades-title">
          <div className="lp-wrap">
            <h2 id="ciudades-title" className="lp-h2-small">Pósters de mapa por ciudad</h2>
            {/* <details> collapses the list visually, but every <a> stays in
                the DOM either way — crawlers see the full list. */}
            <details className="lp-cities">
              <summary>Ver las {CITIES.length} ciudades</summary>
              <ul>
                {CITIES.map(({ slug, name }) => (
                  <li key={slug}>
                    <a href={`/mapa/${slug}/`}>Mapa de {name}</a>
                  </li>
                ))}
              </ul>
              <a href="/mapa/">Ver todas por comunidad</a>
            </details>
          </div>
        </section>

        <section className="lp-closing" aria-labelledby="cierre-title">
          <div className="lp-wrap lp-closing-row" data-reveal>
            <div>
              <h2 id="cierre-title">¿Qué lugar pondrías en tu pared?</h2>
              <p>Búscalo y mira cómo queda. La vista previa es gratis.</p>
            </div>
            <Link
              to="/crear"
              className="lp-btn lp-btn--light"
              onClick={() => trackEvent("landing_closing_cta")}
            >
              Diseñar mi mapa
            </Link>
          </div>
        </section>
      </main>

      <LandingFooter />
      <StickyMobileCta targetRef={heroCtaRef} />
    </div>
  );
}
