// Generates public/mapa/<slug>/index.html (one per city) and
// public/<gift-intent-slug>/index.html (regalo-aniversario, etc.) — real,
// static HTML pages for SEO and social-link previews. This is a Vite SPA
// with a single index.html shell, so client-side routes can't carry
// per-page <title>/meta/OG tags in the initial response; these pages are
// plain HTML instead, served directly by nginx (see nginx.conf's
// `try_files $uri $uri/ /index.html`, which resolves e.g. /mapa/madrid/ to
// that directory's own index.html before ever falling back to the SPA).
//
// Run via `bun run seo:cities` (also wired into `bun run build`, so pages
// stay in sync automatically). Re-run after editing CITIES, GIFT_INTENTS,
// or the copy below.
import { mkdirSync, writeFileSync } from "node:fs";
import { CITIES } from "../src/data/cities.ts";
import { GIFT_INTENTS } from "../src/data/giftIntents.ts";
import { STYLES, styleImage } from "../src/data/styles.ts";
import EXAMPLE_IMAGE_SIZES from "../src/data/exampleImages.json" with { type: "json" };
import { exampleAvifSrcSet, SEO_PREVIEW_SIZES } from "../src/shared/utils/exampleImage.ts";

const SITE_URL = "https://mapagrama.com";
// The only 3 cities with a real poster-in-a-room photo (Smartmockups, shot
// by hand — not something render-city-posters.mjs can produce). Everyone
// else's og:image falls back to their flat map render, which does exist
// for all 70 as of 2026-07-22.
const MOCKUP_SLUGS = new Set(["madrid", "barcelona", "gijon"]);
const PRICE_ROWS = [
  { label: "Póster 30x40cm", price: "29€" },
  { label: "Póster 50x70cm", price: "44€" },
  { label: "Enmarcado 30x40cm", price: "59€" },
  { label: "Enmarcado 50x70cm", price: "89€" },
];
const WHY_CARDS = [
  {
    title: "Personalización real",
    body: "Elige cualquier color en hexadecimal y qué capas del mapa mostrar — no una plantilla cerrada de temas predefinidos.",
  },
  {
    title: "Hecho en Europa",
    body: "Se imprime bajo pedido en Europa y te mandamos el número de seguimiento por correo.",
  },
  {
    title: "Precio cerrado",
    body: "Desde 29 € la lámina y 59 € enmarcado, con el envío a España incluido. Lo que ves es lo que pagas.",
  },
];

// "Cómo funciona" — same three steps on every generated page. Kept to what
// the editor actually does today (pan/zoom/search, themes + custom colours,
// two free-text lines, markers).
const HOW_STEPS = [
  {
    title: "Elige el lugar",
    body: "Busca una ciudad o una dirección concreta, acerca y encuadra el mapa como quieras. Puedes marcar un punto exacto.",
  },
  {
    title: "Dale tu estilo",
    body: "Elige uno de los estilos de color o crea el tuyo, y escribe el texto del póster: un nombre, una fecha, lo que quieras.",
  },
  {
    title: "Lo imprimimos y te lo enviamos",
    body: "Elige tamaño y, si quieres, marco. Lo imprimimos bajo pedido y te mandamos el seguimiento por correo.",
  },
];

// Answers shared by every page. Only verifiable facts: catalog
// (mapagrama-api/src/catalog.ts), paper/DPI, checkout ships to ES only,
// legal/returns text in /envios-y-devoluciones/.
const COMMON_FAQS = [
  {
    q: "¿Qué tamaños y acabados hay?",
    a: "Dos tamaños: 30×40 cm y 50×70 cm. Puedes pedir solo la lámina (29 € o 44 €) o enmarcada en madera natural, negro o blanco (59 € o 89 €). Los tres marcos cuestan lo mismo.",
  },
  {
    q: "¿En qué papel se imprime?",
    a: "En papel mate de 200 g/m², a partir de un archivo de alta resolución (300 ppp) generado con datos de OpenStreetMap.",
  },
  {
    q: "¿Cuánto cuesta el envío y cuándo llega?",
    a: "El envío normal a España va incluido en el precio. Si quieres recibirlo antes, puedes elegir el exprés por 4,95 € cuando esté disponible. Ves las fechas estimadas antes de pagar y, en cuanto sale de imprenta, te mandamos por correo el número de seguimiento.",
  },
  {
    q: "¿Puedo devolverlo?",
    a: "Al ser un producto personalizado hecho bajo pedido no admite el desistimiento de 14 días. Si llega dañado o con un fallo de impresión, escríbenos con una foto y lo reponemos o te devolvemos el dinero.",
  },
];

const escapeHtml = (value) =>
  String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// JSON-LD is built with JSON.stringify (not hand-written template JSON) so
// quotes in titles/descriptions can never break the block. "</" is escaped
// so a value can't close the <script> element early.
const jsonLd = (data) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/<\//g, "<\\/")}</script>`;

// Product + AggregateOffer: 2 lámina variants + 6 framed (2 sizes × 3
// frames) = 8 offers, 29–89 €. No aggregateRating/review on purpose: only
// add one once there are real, collected reviews (meta 01's /opinion).
// The poster preview of an SEO page: AVIF in three widths, WebP, then the
// JPEG. On a phone it starts inside the first screen and is usually the
// LCP element, so it is not lazy: lazy waited for layout and the image
// finished ~0.8 s later on a slow 4G phone. No fetchpriority="high" either:
// it sits below the heading, and over HTTP/2 that would put it ahead of
// the stylesheet and the fonts.
// `name` is a key of src/data/exampleImages.json (scripts/process-examples.mjs),
// which also gives the width/height attributes.
function previewPicture(name, alt) {
  const size = EXAMPLE_IMAGE_SIZES[name];
  if (!size) throw new Error(`${name}: not in src/data/exampleImages.json — run bun run process:examples`);
  const base = `/assets/examples/${name}`;
  return `<picture>
        <source type="image/avif" srcset="${exampleAvifSrcSet(base)}" sizes="${SEO_PREVIEW_SIZES}" />
        <source type="image/webp" srcset="${base}.webp" />
        <img src="${base}.jpg" alt="${alt}" width="${size[0]}" height="${size[1]}" />
      </picture>`;
}

function productJsonLd({ name, description, url, image, digital = false }) {
  return jsonLd({
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    url,
    image,
    brand: { "@type": "Brand", name: "Mapagrama" },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "EUR",
      ...(digital
        ? { lowPrice: "12.00", highPrice: "15.00", offerCount: 2 }
        : { lowPrice: "29.00", highPrice: "89.00", offerCount: 8 }),
      availability: "https://schema.org/InStock",
      url,
      // A file isn't shipped.
      ...(digital
        ? {}
        : {
            shippingDetails: {
              "@type": "OfferShippingDetails",
              shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "EUR" },
              shippingDestination: { "@type": "DefinedRegion", addressCountry: "ES" },
            },
          }),
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "ES",
        returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
        merchantReturnLink: `${SITE_URL}/envios-y-devoluciones/`,
      },
    },
  });
}

function faqJsonLd(faqs) {
  return jsonLd({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  });
}

function stepsSection() {
  return `<section class="seo-steps">
        <h2>Cómo funciona</h2>
        <ol class="seo-steps-list">
          ${HOW_STEPS.map(
            (step) => `<li>
            <strong>${step.title}</strong>
            <p>${step.body}</p>
          </li>`,
          ).join("\n          ")}
        </ol>
      </section>`;
}

function faqSection(faqs) {
  return `<section class="seo-faq">
        <h2>Preguntas frecuentes</h2>
        ${faqs
          .map(
            ({ q, a }) => `<details>
          <summary>${escapeHtml(q)}</summary>
          <p>${escapeHtml(a)}</p>
        </details>`,
          )
          .join("\n        ")}
      </section>`;
}

function relatedSection(title, links) {
  return `<section class="seo-related">
        <h2>${title}</h2>
        <ul>
          ${links.map((l) => `<li><a href="${l.href}">${escapeHtml(l.label)}</a></li>`).join("\n          ")}
        </ul>
      </section>`;
}

// Great-circle distance, only used to pick each city's nearest neighbours
// for internal linking ("Cerca de X") — gives every city page a distinct,
// genuinely useful set of links instead of the same 69-link list alone.
function distanceKm(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function nearestCities(city, count = 6) {
  return CITIES.filter((c) => c.slug !== city.slug)
    .map((c) => ({ c, d: distanceKm(city, c) }))
    .sort((x, y) => x.d - y.d)
    .slice(0, count)
    .map(({ c }) => c);
}

const PRICE_NOTE = `<p class="seo-pricing-note">Envío a España incluido · Marco en madera natural, negro o blanco, mismo precio</p>`;

// The digital file on its own (mapagrama-api/src/catalog.ts: digital-*). Under
// /mapa/ so nginx, the Cloudflare rule and the purge script already cover it.
const DOWNLOAD_PATH = "/mapa/para-imprimir/";
const CITY_INDEX_PATH = "/mapa/";
const regionId = (region) =>
  region
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const DOWNLOAD_EDITOR_URL = "/crear?formato=digital";
const digitalNote = (linkText) =>
  `<p class="seo-pricing-note">¿Prefieres imprimirlo tú? Puedes <a href="${DOWNLOAD_PATH}">${linkText}</a> desde 12 €.</p>`;

const POPULAR_CITIES = ["madrid", "barcelona", "valencia", "sevilla", "bilbao", "malaga", "zaragoza", "gijon"]
  .map((slug) => CITIES.find((c) => c.slug === slug))
  .filter(Boolean);

function pageHtml(city) {
  const title = `Póster de mapa de ${city.name} personalizado | Mapagrama`;
  // The price goes first: search results cut descriptions at about 160 characters.
  const description = `Póster de mapa de ${city.name} desde 29 €: ${city.blurb}.`;
  const canonical = `${SITE_URL}/mapa/${city.slug}/`;
  // Deep-links the editor straight to this city instead of the Madrid
  // default — read by useGeolocation's readCityDeepLink() on mount.
  // & is HTML-escaped since this string lands inside href="..." attributes.
  const editorUrl = `/crear?${new URLSearchParams({
    lat: String(city.lat),
    lon: String(city.lon),
    city: city.name,
    country: "España",
  })}`.replace(/&/g, "&amp;");
  const ogImage = MOCKUP_SLUGS.has(city.slug)
    ? `${SITE_URL}/assets/examples/mockups/${city.slug}.jpg`
    : city.hasExample
      ? `${SITE_URL}/assets/examples/${city.slug}.jpg`
      : `${SITE_URL}/assets/banner.jpg`;

  const previewBlock = city.hasExample
    ? previewPicture(city.slug, `Póster de mapa de ${city.name}`)
    : "";

  const nearby = nearestCities(city);
  const nearbySlugs = new Set(nearby.map((c) => c.slug));
  const sameRegion = CITIES.filter(
    (c) => c.region === city.region && c.slug !== city.slug && !nearbySlugs.has(c.slug),
  ).sort((a, b) => a.name.localeCompare(b.name, "es"));
  const faqs = [
    {
      q: `¿Puedo centrar el mapa en mi barrio de ${city.name}?`,
      a: `Sí. El editor se abre ya centrado en ${city.name}; desde ahí puedes acercar, mover el mapa o buscar una dirección concreta para que salga tu calle, y marcarla con un punto.`,
    },
    {
      q: `¿Puedo descargar el mapa de ${city.name} para imprimirlo yo?`,
      a: "Sí. Al comprar, elige el archivo digital: un PNG a 300 ppp y sin marca de agua que te llega por correo al pagar. Cuesta 12 € en 30×40 cm y 15 € en 50×70 cm.",
    },
    ...COMMON_FAQS,
  ];

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <link rel="icon" type="image/svg+xml" href="/assets/logo.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
    <title>${title}</title>

    <meta name="description" content="${description}" />
    <meta name="robots" content="index, follow" />
    <meta name="author" content="Mapagrama" />
    <link rel="canonical" href="${canonical}" />
    <link rel="stylesheet" href="/assets/seo-landing.css?v=7" />
    <link rel="preload" href="/fonts/instrument-sans-v4-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/fonts/newsreader-500-v26-latin.woff2" as="font" type="font/woff2" crossorigin />

    <meta name="theme-color" content="#fbf8f3" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Mapagrama" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${ogImage}" />

    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": "${title}",
        "description": "${description}",
        "url": "${canonical}",
        "isPartOf": {
          "@type": "WebSite",
          "name": "Mapagrama",
          "url": "${SITE_URL}"
        }
      }
    </script>
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Mapagrama", "item": "${SITE_URL}/" },
          { "@type": "ListItem", "position": 2, "name": "Mapas de ciudades", "item": "${SITE_URL}${CITY_INDEX_PATH}" },
          { "@type": "ListItem", "position": 3, "name": "Mapa de ${city.name}", "item": "${canonical}" }
        ]
      }
    </script>
    ${productJsonLd({ name: `Póster de mapa de ${city.name} personalizado`, description, url: canonical, image: ogImage })}
    ${faqJsonLd(faqs)}
  </head>
  <body>
    <div class="seo-page">
      <header class="seo-header">
        <a href="/" class="seo-brand">
          <img src="/assets/logo.svg" alt="" />
          <span>Mapagrama</span>
        </a>
        <a href="${editorUrl}" class="seo-nav-cta">Crear mi mapa</a>
      </header>

      <section class="seo-hero">
        <p class="seo-kicker"><a href="${CITY_INDEX_PATH}#${regionId(city.region)}">${city.region}</a></p>
        <h1>Póster de mapa de ${city.name}</h1>
        <p>
          Convierte ${city.name}, ${city.region}, en un póster de mapa
          personalizado — ${city.blurb}. Elige colores, capas y texto en un
          editor en vivo, y recibe tu mapa impreso en casa. Hecho en
          Europa.
        </p>
        <a href="${editorUrl}" class="seo-hero-cta">Diseñar mi póster de ${city.name}</a>
        <p class="seo-hero-note">Desde 29 € · Envío a España incluido · Ves el póster antes de pagar</p>
      </section>

      ${
        previewBlock
          ? `<div class="seo-preview">${previewBlock}</div>`
          : ""
      }

      <section class="seo-why">
        <h2>Por qué Mapagrama</h2>
        <div class="seo-why-grid">
          ${WHY_CARDS.map(
            (card) => `<div class="seo-why-card">
            <strong>${card.title}</strong>
            <p>${card.body}</p>
          </div>`,
          ).join("\n          ")}
        </div>
      </section>

      <section class="seo-pricing">
        <h2>Precios</h2>
        <ul class="seo-pricing-list">
          ${PRICE_ROWS.map(
            (row) => `<li><span>${row.label}</span><span>${row.price}</span></li>`,
          ).join("\n          ")}
        </ul>
        ${PRICE_NOTE}
        ${digitalNote(`descargar el mapa de ${city.name}`)}
        <a href="${editorUrl}" class="seo-hero-cta">Empieza a diseñar</a>
      </section>

      ${stepsSection()}

      ${faqSection(faqs)}

      ${relatedSection(
        `Cerca de ${city.name}`,
        nearby.map((c) => ({ href: `/mapa/${c.slug}/`, label: `Mapa de ${c.name}` })),
      )}

      ${relatedSection(
        "Ideas de regalo",
        GIFT_INTENTS.map((g) => ({ href: `/${g.slug}/`, label: g.teaser })),
      )}

${
        sameRegion.length
          ? relatedSection(
              `Más mapas de ${city.region}`,
              sameRegion.map((c) => ({ href: `/mapa/${c.slug}/`, label: `Mapa de ${c.name}` })),
            )
          : ""
      }

      <nav class="seo-cities-nav">
        <a href="${CITY_INDEX_PATH}">Ver las ${CITIES.length} ciudades por comunidad</a>
      </nav>

      <footer class="seo-footer">
        <p>© Mapagrama · <a href="/">mapagrama.com</a> · <a href="${CITY_INDEX_PATH}">Mapas de ciudades</a> · <a href="https://github.com/caiodstx/terraink" rel="noreferrer">Código fuente (AGPL)</a></p>
      </footer>
    </div>
  </body>
</html>
`;
}

// Only on /regalo-navidad/. True all year round: no dates of a given year.
function christmasLateSection() {
  return `
      <section class="seo-why">
        <h2>¿Y si ya no llega para Navidad?</h2>
        <p class="seo-why-lead">Antes de pagar ves la fecha estimada de entrega, con envío normal y con exprés cuando está disponible. Si no llega a tiempo, tienes dos opciones.</p>
        <div class="seo-why-grid">
          <div class="seo-why-card">
            <strong>Descárgalo e imprímelo tú</strong>
            <p>El archivo digital te llega por correo al pagar, desde 12 €. Lo imprimes en casa o en una copistería, sin esperar al envío. <a href="${DOWNLOAD_PATH}">Cómo funciona el mapa para imprimir</a></p>
          </div>
          <div class="seo-why-card">
            <strong>Déjalo para Reyes</strong>
            <p>Mira si la fecha estimada cae antes del 6 de enero y pídelo impreso o enmarcado, con el envío a España incluido. <a href="/regalo-reyes/">Regalo de Reyes</a></p>
          </div>
        </div>
      </section>
`;
}

// A printable card for whoever gives the poster before it arrives. Linked
// from the thank-you page and /regalo-reyes/. Under /regalo-…/ so nginx
// caches it like the gift pages; not in the sitemap (noindex).
const GIFT_CARD_PATH = "/regalo-en-camino/";

// Only on /regalo-reyes/. True every year: no dates of a given year.
function reyesSection() {
  return `
      <section class="seo-why">
        <h2>¿Llega para el 6 de enero?</h2>
        <p class="seo-why-lead">Lo imprimimos bajo pedido, así que depende del día en que lo pidas. Antes de pagar lo sabes, y si vas justo tienes otras dos salidas.</p>
        <div class="seo-why-grid">
          <div class="seo-why-card">
            <strong>Mira la fecha antes de pagar</strong>
            <p>Al elegir tamaño y marco ves la fecha estimada de entrega con el envío normal, que va incluido, y con el exprés por 4,95 €, cuando está disponible.</p>
          </div>
          <div class="seo-why-card">
            <strong>Si vas justo, el archivo</strong>
            <p>El archivo digital te llega por correo al pagar, desde 12 €. Lo imprimes en casa o en una copistería. <a href="${DOWNLOAD_PATH}">Cómo funciona el mapa para imprimir</a></p>
          </div>
          <div class="seo-why-card">
            <strong>Una tarjeta para el día 6</strong>
            <p>Si el póster aún está en camino, imprime nuestra tarjeta, escribe para quién es y déjala con los regalos. <a href="${GIFT_CARD_PATH}">Tarjeta para imprimir</a></p>
          </div>
        </div>
      </section>
`;
}

// Only on /regalo-san-valentin/. True every year: no dates of a given year.
function valentineSection() {
  return `
      <section class="seo-why">
        <h2>¿Llega para el 14 de febrero?</h2>
        <p class="seo-why-lead">Lo imprimimos bajo pedido, así que depende del día en que lo pidas. Lo sabes antes de pagar.</p>
        <div class="seo-why-grid">
          <div class="seo-why-card">
            <strong>Mira la fecha antes de pagar</strong>
            <p>Al elegir tamaño y marco ves la fecha estimada de entrega con el envío normal, que va incluido, y con el exprés por 4,95 €, cuando está disponible.</p>
          </div>
          <div class="seo-why-card">
            <strong>También enmarcado</strong>
            <p>El de 30×40 cm cuesta 59 €, con marco de madera natural, negro o blanco y el envío a España incluido.</p>
          </div>
          <div class="seo-why-card">
            <strong>Si vas justo, el archivo</strong>
            <p>El archivo digital te llega por correo al pagar, desde 12 €. Lo imprimes en casa o en una copistería. <a href="${DOWNLOAD_PATH}">Cómo funciona el mapa para imprimir</a></p>
          </div>
        </div>
      </section>
`;
}

function giftPageHtml(gift) {
  const canonical = `${SITE_URL}/${gift.slug}/`;
  const ogImage = `${SITE_URL}/assets/examples/mockups/${gift.mockupSlug}.jpg`;
  const otherGifts = GIFT_INTENTS.filter((g) => g.slug !== gift.slug);
  const faqs = [
    {
      q: "¿Llega a tiempo para regalarlo?",
      a: "Lo imprimimos bajo pedido, así que conviene pedirlo con margen. Ves la fecha estimada de entrega antes de pagar y, en cuanto sale de imprenta, te mandamos por correo el número de seguimiento.",
    },
    ...COMMON_FAQS,
  ];

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <link rel="icon" type="image/svg+xml" href="/assets/logo.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
    <title>${gift.metaTitle}</title>

    <meta name="description" content="${gift.description}" />
    <meta name="robots" content="index, follow" />
    <meta name="author" content="Mapagrama" />
    <link rel="canonical" href="${canonical}" />
    <link rel="stylesheet" href="/assets/seo-landing.css?v=7" />
    <link rel="preload" href="/fonts/instrument-sans-v4-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/fonts/newsreader-500-v26-latin.woff2" as="font" type="font/woff2" crossorigin />

    <meta name="theme-color" content="#fbf8f3" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Mapagrama" />
    <meta property="og:title" content="${gift.metaTitle}" />
    <meta property="og:description" content="${gift.description}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${gift.metaTitle}" />
    <meta name="twitter:description" content="${gift.description}" />
    <meta name="twitter:image" content="${ogImage}" />

    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": "${gift.metaTitle}",
        "description": "${gift.description}",
        "url": "${canonical}",
        "isPartOf": {
          "@type": "WebSite",
          "name": "Mapagrama",
          "url": "${SITE_URL}"
        }
      }
    </script>
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Mapagrama", "item": "${SITE_URL}/" },
          { "@type": "ListItem", "position": 2, "name": "${gift.title}", "item": "${canonical}" }
        ]
      }
    </script>
    ${productJsonLd({ name: gift.metaTitle.replace(/ \| Mapagrama$/, ""), description: gift.description, url: canonical, image: ogImage })}
    ${faqJsonLd(faqs)}
  </head>
  <body>
    <div class="seo-page">
      <header class="seo-header">
        <a href="/" class="seo-brand">
          <img src="/assets/logo.svg" alt="" />
          <span>Mapagrama</span>
        </a>
        <a href="/crear" class="seo-nav-cta">Crear mi mapa</a>
      </header>

      <section class="seo-hero">
        <h1>${gift.title}</h1>
        <p>${gift.pitch}</p>
        <a href="/crear" class="seo-hero-cta">Diseñar este regalo</a>
        <p class="seo-hero-note">Desde 29 € · Envío a España incluido · Ves el póster antes de pagar</p>
      </section>

      <div class="seo-preview">
        ${previewPicture(`mockups/${gift.mockupSlug}`, gift.title)}
      </div>
${gift.slug === "regalo-navidad" ? christmasLateSection() : ""}${gift.slug === "regalo-reyes" ? reyesSection() : ""}${gift.slug === "regalo-san-valentin" ? valentineSection() : ""}
      <section class="seo-why">
        <h2>Por qué Mapagrama</h2>
        <div class="seo-why-grid">
          ${WHY_CARDS.map(
            (card) => `<div class="seo-why-card">
            <strong>${card.title}</strong>
            <p>${card.body}</p>
          </div>`,
          ).join("\n          ")}
        </div>
      </section>

      <section class="seo-pricing">
        <h2>Precios</h2>
        <ul class="seo-pricing-list">
          ${PRICE_ROWS.map(
            (row) => `<li><span>${row.label}</span><span>${row.price}</span></li>`,
          ).join("\n          ")}
        </ul>
        ${PRICE_NOTE}
        ${digitalNote("descargar el archivo")}
        <a href="/crear" class="seo-hero-cta">Empieza a diseñar</a>
      </section>

      ${stepsSection()}

      ${faqSection(faqs)}

      ${relatedSection(
        "Empieza por una ciudad",
        POPULAR_CITIES.map((c) => ({ href: `/mapa/${c.slug}/`, label: `Mapa de ${c.name}` })),
      )}

      <nav class="seo-cities-nav">
        <h2>Otras ideas de regalo</h2>
        <ul>
          ${otherGifts
            .map((g) => `<li><a href="/${g.slug}/">${g.title}</a></li>`)
            .join("\n          ")}
          <li><a href="/#landing-cities">O elige directamente una ciudad</a></li>
        </ul>
      </nav>

      <footer class="seo-footer">
        <p>© Mapagrama · <a href="/">mapagrama.com</a> · <a href="${CITY_INDEX_PATH}">Mapas de ciudades</a> · <a href="https://github.com/caiodstx/terraink" rel="noreferrer">Código fuente (AGPL)</a></p>
      </footer>
    </div>
  </body>
</html>
`;
}

// A curated subset of the editor's ~27 named themes (src/data/styles.ts)
// gets its own SEO page + a deep-link that pre-selects the theme — same
// pattern as pageHtml()/giftPageHtml(), preview image from
// render-style-examples.mjs (each style on its own city and shape, so the
// deep-link below starts on that same city and shape — the same render
// they're looking at).
function stylePageHtml(style) {
  const canonical = `${SITE_URL}/estilo/${style.slug}/`;
  const ogImage = `${SITE_URL}/assets/examples/${styleImage(style)}.jpg`;
  const editorUrl = `/crear?${new URLSearchParams({
    lat: String(style.city.lat),
    lon: String(style.city.lon),
    city: style.city.name,
    country: "España",
    theme: style.themeId,
    shape: style.shape,
  })}`.replace(/&/g, "&amp;");
  const otherStyles = STYLES.filter((s) => s.slug !== style.slug);

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <link rel="icon" type="image/svg+xml" href="/assets/logo.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
    <title>${style.metaTitle}</title>

    <meta name="description" content="${style.description}" />
    <meta name="robots" content="index, follow" />
    <meta name="author" content="Mapagrama" />
    <link rel="canonical" href="${canonical}" />
    <link rel="stylesheet" href="/assets/seo-landing.css?v=7" />
    <link rel="preload" href="/fonts/instrument-sans-v4-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/fonts/newsreader-500-v26-latin.woff2" as="font" type="font/woff2" crossorigin />

    <meta name="theme-color" content="#fbf8f3" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Mapagrama" />
    <meta property="og:title" content="${style.metaTitle}" />
    <meta property="og:description" content="${style.description}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${style.metaTitle}" />
    <meta name="twitter:description" content="${style.description}" />
    <meta name="twitter:image" content="${ogImage}" />

    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": "${style.metaTitle}",
        "description": "${style.description}",
        "url": "${canonical}",
        "isPartOf": {
          "@type": "WebSite",
          "name": "Mapagrama",
          "url": "${SITE_URL}"
        }
      }
    </script>
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Mapagrama", "item": "${SITE_URL}/" },
          { "@type": "ListItem", "position": 2, "name": "${style.title}", "item": "${canonical}" }
        ]
      }
    </script>
  </head>
  <body>
    <div class="seo-page">
      <header class="seo-header">
        <a href="/" class="seo-brand">
          <img src="/assets/logo.svg" alt="" />
          <span>Mapagrama</span>
        </a>
        <a href="${editorUrl}" class="seo-nav-cta">Crear mi mapa</a>
      </header>

      <section class="seo-hero">
        <h1>${style.title}</h1>
        <p>${style.pitch}</p>
        <a href="${editorUrl}" class="seo-hero-cta">Diseñar en estilo ${style.name}</a>
      </section>

      <div class="seo-preview">
        ${previewPicture(styleImage(style), `${style.title}: ${style.city.name}`)}
      </div>

      <section class="seo-why">
        <h2>Por qué Mapagrama</h2>
        <div class="seo-why-grid">
          ${WHY_CARDS.map(
            (card) => `<div class="seo-why-card">
            <strong>${card.title}</strong>
            <p>${card.body}</p>
          </div>`,
          ).join("\n          ")}
        </div>
      </section>

      <section class="seo-pricing">
        <h2>Precios</h2>
        <ul class="seo-pricing-list">
          ${PRICE_ROWS.map(
            (row) => `<li><span>${row.label}</span><span>${row.price}</span></li>`,
          ).join("\n          ")}
        </ul>
        <a href="${editorUrl}" class="seo-hero-cta">Empieza a diseñar</a>
      </section>

      <nav class="seo-cities-nav">
        <h2>Otros estilos</h2>
        <ul>
          ${otherStyles
            .map((s) => `<li><a href="/estilo/${s.slug}/">${s.name}</a></li>`)
            .join("\n          ")}
        </ul>
      </nav>

      <footer class="seo-footer">
        <p>© Mapagrama · <a href="/">mapagrama.com</a> · <a href="${CITY_INDEX_PATH}">Mapas de ciudades</a> · <a href="https://github.com/caiodstx/terraink" rel="noreferrer">Código fuente (AGPL)</a></p>
      </footer>
    </div>
  </body>
</html>
`;
}

// "Mapa de tu ciudad para descargar e imprimir": the digital file on its own,
// for people who search for a map to print themselves. Pixel sizes are those
// of src/features/export/domain/posterSize.ts.
function downloadPageHtml() {
  const canonical = `${SITE_URL}${DOWNLOAD_PATH}`;
  const title = "Mapa de tu ciudad para descargar e imprimir | Mapagrama";
  const description =
    "Diseña un mapa de ciudad personalizado y descárgalo para imprimirlo tú: PNG a 300 ppp, sin marca de agua, en 30×40 o 50×70 cm. Desde 12 €.";
  const ogImage = `${SITE_URL}/assets/examples/barcelona.jpg`;
  const sizes = [
    { label: "Archivo 30×40 cm", pixels: "3543 × 4724 px", price: "12 €" },
    { label: "Archivo 50×70 cm", pixels: "5906 × 8268 px", price: "15 €" },
  ];
  const steps = [
    {
      title: "Diseña el mapa",
      body: "Busca tu ciudad, tu pueblo o una dirección. Elige los colores, encuadra el mapa y escribe el texto.",
    },
    {
      title: "Elige el archivo digital",
      body: "Al comprar, elige el tamaño y marca «Solo el archivo digital». Pagas en la página segura de Stripe.",
    },
    {
      title: "Descárgalo e imprímelo",
      body: "Te mandamos el enlace por correo al pagar. Sirve durante 30 días.",
    },
  ];
  const printing = [
    {
      title: "En una copistería",
      body: "Lleva el archivo en el móvil o en un USB y pide que lo impriman al 100&nbsp;%, en papel mate de unos 200&nbsp;g/m². El 30×40 sale en una hoja A2 recortada. El 50×70 necesita una A1 o un rollo.",
    },
    {
      title: "En una web de impresión",
      body: "Elige un póster de 30×40 o 50×70 cm y sube el PNG. El archivo tiene justo esas medidas.",
    },
    {
      title: "En casa",
      body: "Usa el archivo de 30×40. En una hoja A3 sale casi a tamaño real, con una franja blanca arriba y abajo. En A4 queda en unos 21×28 cm.",
    },
  ];
  const faqs = [
    {
      q: "¿Qué recibo exactamente?",
      a: "Una imagen PNG a 300 ppp con tu diseño, en el tamaño que elijas y sin marca de agua. Solo lleva, en letra pequeña, el crédito a OpenStreetMap, de donde salen los datos del mapa.",
    },
    {
      q: "¿Cuándo me llega?",
      a: "Al confirmarse el pago te mandamos un correo con el enlace de descarga, que dura 30 días. Si caduca, escríbenos y te mandamos uno nuevo.",
    },
    {
      q: "¿Puedo cambiar el tamaño después de comprarlo?",
      a: "Puedes imprimir el archivo más pequeño sin perder calidad. Para imprimirlo más grande, elige el de 50×70 cm: el de 30×40 perdería nitidez al ampliarlo.",
    },
    {
      q: "¿Puedo hacer un mapa de mi pueblo?",
      a: "Sí. Sirve cualquier ciudad, pueblo o dirección que esté en OpenStreetMap. Ves el resultado en el editor antes de pagar.",
    },
    {
      q: "¿Puedo regalarlo o venderlo?",
      a: "Puedes imprimirlo para ti o para regalarlo. No puedes revender el archivo ni usarlo con fines comerciales.",
    },
    {
      q: "¿Y si prefiero que lo imprimáis vosotros?",
      a: "Lo imprimimos en papel mate de 200 g/m² desde 29 €, o enmarcado desde 59 €, con el envío a España incluido. Puedes añadir el archivo digital por 5 € más: en ese caso te llega cuando el póster sale de imprenta.",
    },
    {
      q: "¿Puedo devolverlo?",
      a: "No, una vez entregado el archivo: te pedimos que lo aceptes antes de pagar. Si no se abre o tiene un fallo, escríbenos y lo solucionamos.",
    },
  ];
  const cards = (items) =>
    items
      .map(
        (item) => `<div class="seo-why-card">
            <strong>${item.title}</strong>
            <p>${item.body}</p>
          </div>`,
      )
      .join("\n          ");

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <link rel="icon" type="image/svg+xml" href="/assets/logo.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
    <title>${title}</title>

    <meta name="description" content="${description}" />
    <meta name="robots" content="index, follow" />
    <meta name="author" content="Mapagrama" />
    <link rel="canonical" href="${canonical}" />
    <link rel="stylesheet" href="/assets/seo-landing.css?v=7" />
    <link rel="preload" href="/fonts/instrument-sans-v4-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/fonts/newsreader-500-v26-latin.woff2" as="font" type="font/woff2" crossorigin />

    <meta name="theme-color" content="#fbf8f3" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Mapagrama" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${ogImage}" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${ogImage}" />

    ${jsonLd({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Mapagrama", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Mapa para imprimir", item: canonical },
      ],
    })}
    ${productJsonLd({ name: "Mapa de ciudad personalizado para imprimir (archivo digital)", description, url: canonical, image: ogImage, digital: true })}
    ${faqJsonLd(faqs)}
  </head>
  <body>
    <div class="seo-page">
      <header class="seo-header">
        <a href="/" class="seo-brand">
          <img src="/assets/logo.svg" alt="" />
          <span>Mapagrama</span>
        </a>
        <a href="${DOWNLOAD_EDITOR_URL}" class="seo-nav-cta">Crear mi mapa</a>
      </header>

      <section class="seo-hero">
        <h1>Mapa de tu ciudad para descargar e imprimir</h1>
        <p>Diseña un mapa de ciudad personalizado, con tus colores y tu texto, y llévate el archivo en alta resolución. Te llega por correo al pagar y lo imprimes donde quieras.</p>
        <a href="${DOWNLOAD_EDITOR_URL}" class="seo-hero-cta">Diseñar mi mapa</a>
        <p class="seo-hero-note">Desde 12 € · PNG a 300 ppp, sin marca de agua · Ves el diseño antes de pagar</p>
      </section>

      <div class="seo-preview">
        ${previewPicture("barcelona", "Mapa de Barcelona diseñado en Mapagrama")}
      </div>

      <section class="seo-pricing">
        <h2>Tamaños y precios</h2>
        <ul class="seo-pricing-list">
          ${sizes
            .map(
              (size) =>
                `<li><span>${size.label}<small>${size.pixels}</small></span><span>${size.price}</span></li>`,
            )
            .join("\n          ")}
        </ul>
        <p class="seo-pricing-note">Son medidas exactas a 300 ppp, la resolución habitual en imprenta.</p>
      </section>

      <section class="seo-steps">
        <h2>Cómo funciona</h2>
        <ol class="seo-steps-list">
          ${steps
            .map(
              (step) => `<li>
            <strong>${step.title}</strong>
            <p>${step.body}</p>
          </li>`,
            )
            .join("\n          ")}
        </ol>
      </section>

      <section class="seo-why">
        <h2>Dónde imprimirlo</h2>
        <div class="seo-why-grid">
          ${cards(printing)}
        </div>
      </section>

      ${faqSection(faqs)}

      ${relatedSection(
        "Empieza por una ciudad",
        POPULAR_CITIES.map((c) => ({ href: `/mapa/${c.slug}/`, label: `Mapa de ${c.name}` })),
      )}

      <footer class="seo-footer">
        <p>© Mapagrama · <a href="/">mapagrama.com</a> · <a href="/envios-y-devoluciones/">Envíos y devoluciones</a> · <a href="${CITY_INDEX_PATH}">Mapas de ciudades</a> · <a href="https://github.com/caiodstx/terraink" rel="noreferrer">Código fuente (AGPL)</a></p>
      </footer>
    </div>
  </body>
</html>
`;
}

// Real, static, non-modal shipping/returns page — Pinterest's merchant
// review rejected the catalog for "return policy unclear/hard to find" and
// "missing brand contact info". The actual content already existed
// (designs.mapagrama.com/legal/{terms,withdrawal}.md, shown via a JS
// LegalModal at mapagrama.com), but that's invisible to any reviewer that
// doesn't execute JS, and it lived on a different subdomain besides. This
// puts the same real policy (production/shipping timing, the art. 103.c
// LGDCU no-14-day-withdrawal exemption for personalized goods, what
// actually IS covered — damaged/defective/wrong item — and contact email)
// on a real mapagrama.com URL, in plain HTML, linked from the footer and
// the sitemap.
function shippingReturnsPageHtml() {
  const canonical = `${SITE_URL}/envios-y-devoluciones/`;
  const title = "Envíos y devoluciones | Mapagrama";
  const description =
    "Cómo funciona la producción y el envío de tu póster, y qué hacer si algo va mal: plazos, devoluciones y cómo contactarnos.";

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" type="image/svg+xml" href="/assets/logo.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
    <title>${title}</title>

    <meta name="description" content="${description}" />
    <meta name="robots" content="index, follow" />
    <meta name="author" content="Mapagrama" />
    <link rel="canonical" href="${canonical}" />
    <link rel="stylesheet" href="/assets/seo-landing.css?v=7" />
    <link rel="preload" href="/fonts/instrument-sans-v4-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/fonts/newsreader-500-v26-latin.woff2" as="font" type="font/woff2" crossorigin />
    <meta name="theme-color" content="#fbf8f3" />

    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": "${title}",
        "description": "${description}",
        "url": "${canonical}",
        "isPartOf": { "@type": "WebSite", "name": "Mapagrama", "url": "${SITE_URL}" }
      }
    </script>
  </head>
  <body>
    <div class="seo-page">
      <header class="seo-header">
        <a href="/" class="seo-brand">
          <img src="/assets/logo.svg" alt="" />
          <span>Mapagrama</span>
        </a>
        <a href="/crear" class="seo-nav-cta">Crear mi mapa</a>
      </header>

      <section class="seo-hero">
        <h1>Envíos y devoluciones</h1>
        <p>En corto: el envío a España va incluido en el precio, te mandamos el seguimiento por correo y, si tu póster llega dañado o con un fallo de impresión, lo reponemos o te devolvemos el dinero. Solo necesitamos una foto.</p>
      </section>

      <section class="seo-why">
        <h2>Producción y envío</h2>
        <div class="seo-why-grid">
          <div class="seo-why-card">
            <strong>Cómo se produce</strong>
            <p>Cada póster se imprime bajo pedido, específicamente para ti, con nuestro proveedor de impresión Gelato — no existe stock previo. La producción empieza en cuanto se confirma el pago.</p>
          </div>
          <div class="seo-why-card">
            <strong>Dónde se produce</strong>
            <p>En centros de producción de Europa. Gelato asigna el centro según el producto, el stock y la dirección de entrega.</p>
          </div>
          <div class="seo-why-card">
            <strong>Plazos y seguimiento</strong>
            <p>Enviamos a direcciones de España y el envío normal va incluido en el precio. Cuando está disponible, puedes elegir el exprés por 4,95 € en la página de pago. Ves las fechas estimadas de los dos antes de pagar. En cuanto tu póster sale de imprenta te mandamos un correo con el número de seguimiento y la fecha estimada de entrega que da el transportista.</p>
          </div>
        </div>
      </section>

      <section class="seo-why">
        <h2>Devoluciones</h2>
        <div class="seo-why-grid">
          <div class="seo-why-card">
            <strong>Producto personalizado: sin desistimiento de 14 días</strong>
            <p>Al ser un producto confeccionado según tus especificaciones (ciudad, colores, capas y texto que tú eliges), el derecho de desistimiento de 14 días no aplica, conforme al artículo 103.c del Real Decreto Legislativo 1/2007 (Texto Refundido de la Ley General para la Defensa de los Consumidores y Usuarios). Te lo mostramos de forma expresa antes de completar el pago.</p>
          </div>
          <div class="seo-why-card">
            <strong>Archivo digital: sin desistimiento una vez entregado</strong>
            <p>El archivo digital (PNG a 300 ppp) es contenido digital que no se entrega en soporte material. Antes de pagar te pedimos que aceptes de forma expresa recibirlo al momento (o, si lo añades a un póster, cuando el póster sale de imprenta) y que reconozcas que con ello pierdes el derecho de desistimiento, conforme al artículo 103.m del mismo texto. Si el archivo no se abre o tiene un fallo, escríbenos y lo solucionamos. Los enlaces de descarga duran 30 días; si caduca, te mandamos uno nuevo.</p>
          </div>
          <div class="seo-why-card">
            <strong>Si llega dañado o con un fallo: lo solucionamos</strong>
            <p>Si tu póster llega dañado en el transporte, con un defecto de producción, o no corresponde a lo que compraste, escríbenos a <a href="mailto:contacto@mapagrama.com">contacto@mapagrama.com</a> con fotos del producto recibido, dentro de los 14 días siguientes a la entrega, y gestionamos la reimpresión o el reembolso que corresponda.</p>
          </div>
          <div class="seo-why-card">
            <strong>Cancelar antes de producción</strong>
            <p>Si necesitas cancelar, escríbenos cuanto antes. Si el pedido aún no ha entrado en producción, lo cancelamos y reembolsamos; una vez en producción, al ser ya una pieza personalizada en fabricación, no es posible cancelarlo.</p>
          </div>
        </div>
      </section>

      <section class="seo-why">
        <h2>Contacto</h2>
        <div class="seo-why-grid">
          <div class="seo-why-card">
            <strong>Mapagrama</strong>
            <p>
              <a href="mailto:contacto@mapagrama.com">contacto@mapagrama.com</a><br />
              Ronda Exterior 31, bajo derecha, 33210 Gijón, Asturias, España
            </p>
          </div>
        </div>
      </section>

      <footer class="seo-footer">
        <p>
          Para el detalle legal completo, ver también nuestro
          <a href="https://designs.mapagrama.com/legal/terms.md">Condiciones de Venta</a>
          y
          <a href="https://designs.mapagrama.com/legal/withdrawal.md">Política de Desistimiento</a>.
        </p>
        <p>© Mapagrama · <a href="/">mapagrama.com</a> · <a href="${CITY_INDEX_PATH}">Mapas de ciudades</a> · <a href="https://github.com/caiodstx/terraink" rel="noreferrer">Código fuente (AGPL)</a></p>
      </footer>
    </div>
  </body>
</html>
`;
}

// /mapa/: the index of every city page, grouped by region. Gives the city
// pages a parent (breadcrumbs, "Ver las N ciudades") and targets the
// generic searches ("mapas de ciudades personalizados") no single city
// page can answer.
function cityIndexPageHtml() {
  const title = "Mapas de ciudades personalizados en póster | Mapagrama";
  const description = `Elige tu ciudad entre las ${CITIES.length} de España con página propia, o cualquier pueblo o dirección, y diséñala en un póster personalizado. Hecho en Europa, desde 29 €.`;
  const canonical = `${SITE_URL}${CITY_INDEX_PATH}`;
  const byName = (a, b) => a.name.localeCompare(b.name, "es");
  const regions = [...new Set(CITIES.map((c) => c.region))]
    .sort((a, b) => a.localeCompare(b, "es"))
    .map((region) => ({ region, cities: CITIES.filter((c) => c.region === region).sort(byName) }));
  const featured = POPULAR_CITIES.filter((c) => c.hasExample && EXAMPLE_IMAGE_SIZES[c.slug]);
  const faqs = [
    {
      q: "¿Y si mi ciudad no está en la lista?",
      a: "No pasa nada: el editor funciona con cualquier pueblo, barrio o dirección. Búscalo en el editor, encuadra el mapa y escribe el texto que quieras. La lista solo reúne las ciudades que tienen página propia.",
    },
    {
      q: "¿Puedo hacer el mapa de un barrio o de una calle concreta?",
      a: "Sí. Acerca el mapa hasta el barrio, busca la dirección y márcala con un punto. El texto del póster lo escribes tú: un nombre, una fecha o unas coordenadas.",
    },
    ...COMMON_FAQS,
  ];
  const editorUrl = "/crear";

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <link rel="icon" type="image/svg+xml" href="/assets/logo.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
    <title>${title}</title>

    <meta name="description" content="${description}" />
    <meta name="robots" content="index, follow" />
    <meta name="author" content="Mapagrama" />
    <link rel="canonical" href="${canonical}" />
    <link rel="stylesheet" href="/assets/seo-landing.css?v=7" />
    <link rel="preload" href="/fonts/instrument-sans-v4-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/fonts/newsreader-500-v26-latin.woff2" as="font" type="font/woff2" crossorigin />

    <meta name="theme-color" content="#fbf8f3" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Mapagrama" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${SITE_URL}/assets/banner.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${SITE_URL}/assets/banner.jpg" />

    ${jsonLd({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description,
      url: canonical,
      isPartOf: { "@type": "WebSite", name: "Mapagrama", url: SITE_URL },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: CITIES.length,
        itemListElement: [...CITIES].sort(byName).map((c, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: `Mapa de ${c.name}`,
          url: `${SITE_URL}/mapa/${c.slug}/`,
        })),
      },
    })}
    ${jsonLd({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Mapagrama", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Mapas de ciudades", item: canonical },
      ],
    })}
    ${faqJsonLd(faqs)}
  </head>
  <body>
    <div class="seo-page">
      <header class="seo-header">
        <a href="/" class="seo-brand">
          <img src="/assets/logo.svg" alt="" />
          <span>Mapagrama</span>
        </a>
        <a href="${editorUrl}" class="seo-nav-cta">Crear mi mapa</a>
      </header>

      <section class="seo-hero">
        <p class="seo-kicker">${CITIES.length} ciudades de España</p>
        <h1>Mapas de ciudades personalizados</h1>
        <p>
          Cada mapa sale de los datos de OpenStreetMap y lo encuadras tú: la
          ciudad entera, tu barrio o tu calle, con los colores y el texto que
          quieras. Aquí están las ciudades con página propia, por comunidad.
          Si la tuya no está, el editor funciona igual con cualquier pueblo o
          dirección.
        </p>
        <a href="${editorUrl}" class="seo-hero-cta">Diseñar mi mapa</a>
        <p class="seo-hero-note">Desde 29 € · Envío a España incluido · Ves el póster antes de pagar</p>
      </section>

      ${
        featured.length
          ? `<section class="seo-city-grid" aria-label="Algunos mapas de ciudades">
        ${featured
          .map((c) => {
            const size = EXAMPLE_IMAGE_SIZES[c.slug];
            const base = `/assets/examples/${c.slug}`;
            return `<a href="/mapa/${c.slug}/" class="seo-city-card">
          <picture>
            <source type="image/avif" srcset="${exampleAvifSrcSet(base)}" sizes="(min-width: 760px) 170px, 44vw" />
            <source type="image/webp" srcset="${base}.webp" />
            <img src="${base}.jpg" alt="Póster de mapa de ${c.name}" width="${size[0]}" height="${size[1]}" loading="lazy" decoding="async" />
          </picture>
          <span>${c.name}</span>
        </a>`;
          })
          .join("\n        ")}
      </section>`
          : ""
      }

      <section class="seo-regions" aria-labelledby="regiones-title">
        <h2 id="regiones-title">Todas las ciudades, por comunidad</h2>
        <div class="seo-regions-grid">
          ${regions
            .map(
              ({ region, cities }) => `<div class="seo-region" id="${regionId(region)}">
            <h3>${region}</h3>
            <ul>
              ${cities.map((c) => `<li><a href="/mapa/${c.slug}/">Mapa de ${c.name}</a></li>`).join("\n              ")}
            </ul>
          </div>`,
            )
            .join("\n          ")}
        </div>
      </section>

      <section class="seo-pricing">
        <h2>Precios</h2>
        <ul class="seo-pricing-list">
          ${PRICE_ROWS.map((row) => `<li><span>${row.label}</span><span>${row.price}</span></li>`).join("\n          ")}
        </ul>
        ${PRICE_NOTE}
        ${digitalNote("descargar el mapa")}
      </section>

      ${stepsSection()}

      ${faqSection(faqs)}

      ${relatedSection(
        "Ideas de regalo",
        GIFT_INTENTS.map((g) => ({ href: `/${g.slug}/`, label: g.teaser })),
      )}

      <footer class="seo-footer">
        <p>© Mapagrama · <a href="/">mapagrama.com</a> · <a href="${CITY_INDEX_PATH}">Mapas de ciudades</a> · <a href="https://github.com/caiodstx/terraink" rel="noreferrer">Código fuente (AGPL)</a></p>
      </footer>
    </div>
  </body>
</html>
`;
}

for (const city of CITIES) {
  const dir = `public/mapa/${city.slug}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, pageHtml(city));
  console.log(`generated ${dir}/index.html`);
}

function giftCardPageHtml() {
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <link rel="icon" type="image/svg+xml" href="/assets/logo.svg" />
    <title>Tarjeta para imprimir: tu regalo está en camino | Mapagrama</title>
    <meta name="description" content="Una tarjeta para imprimir y regalar mientras tu póster de mapa llega a casa." />
    <meta name="robots" content="noindex, follow" />
    <link rel="canonical" href="${SITE_URL}${GIFT_CARD_PATH}" />
    <meta name="theme-color" content="#fbf8f3" />
    <style>
      @font-face { font-family: "Instrument Sans"; font-weight: 400 700; font-display: swap; src: url("/fonts/instrument-sans-v4-latin.woff2") format("woff2"); }
      @font-face { font-family: "Newsreader"; font-weight: 500; font-display: swap; src: url("/fonts/newsreader-500-v26-latin.woff2") format("woff2"); }
      @font-face { font-family: "Newsreader"; font-style: italic; font-weight: 400; font-display: swap; src: url("/fonts/newsreader-v26-latin-italic.woff2") format("woff2"); }
      * { box-sizing: border-box; }
      body { margin: 0; background: #f4eee5; color: #1c1917; font-family: "Instrument Sans", system-ui, sans-serif; }
      .gc-screen { max-width: 760px; margin: 0 auto; padding: 32px 20px 48px; }
      .gc-brand { display: inline-flex; align-items: center; gap: 2px; color: #0a1824; text-decoration: none; font: 500 21px/1 "Newsreader", Georgia, serif; font-variation-settings: "opsz" 72; text-transform: lowercase; }
      .gc-brand img { width: 36px; height: 36px; }
      .gc-screen h1 { font-family: "Newsreader", Georgia, serif; font-weight: 500; font-size: clamp(28px, 5vw, 38px); line-height: 1.1; margin: 28px 0 10px; }
      .gc-screen > p { color: #57534e; line-height: 1.55; margin: 0 0 20px; max-width: 60ch; }
      .gc-actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-bottom: 28px; }
      .gc-print { appearance: none; border: 0; border-radius: 999px; background: #1c1917; color: #fbf8f3; font-family: inherit; font-size: 15px; font-weight: 600; line-height: 1; padding: 14px 22px; cursor: pointer; }
      .gc-actions a { color: #1c1917; }
      .gc-sheet { display: flex; justify-content: center; }
      .gc-card { position: relative; width: 210mm; height: 148mm; max-width: 100%; aspect-ratio: 210 / 148; height: auto; background: #fff; box-shadow: 0 18px 40px rgba(28, 25, 23, 0.14); display: grid; grid-template-columns: 40% 60%; overflow: hidden; }
      .gc-art { background: #fbf8f3; border-right: 0.3mm solid #e7e0d6; display: flex; align-items: center; justify-content: center; }
      .gc-art svg { width: 86%; height: auto; }
      .gc-text { padding: 9% 8% 7%; display: flex; flex-direction: column; }
      .gc-kicker { font: 500 clamp(13px, 2.6vw, 17px)/1 "Newsreader", Georgia, serif; font-variation-settings: "opsz" 72; text-transform: lowercase; color: #7e5c2c; margin: 0; }
      .gc-title { font-family: "Newsreader", Georgia, serif; font-weight: 500; font-size: clamp(20px, 4.4vw, 32px); line-height: 1.05; margin: 0.6em 0 0.55em; }
      .gc-body { font-family: "Newsreader", Georgia, serif; font-style: italic; font-size: clamp(11px, 2.1vw, 15px); line-height: 1.5; color: #44403c; margin: 0; }
      .gc-line { display: inline-block; min-width: 55%; border-bottom: 0.3mm solid #a8a29e; }
      .gc-message { margin-top: 1.6em; display: grid; gap: 1.9em; }
      .gc-message i { display: block; border-bottom: 0.3mm solid #d6d3d1; }
      .gc-fields { margin-top: auto; display: grid; gap: 1.1em; font-size: clamp(9px, 1.7vw, 12px); color: #57534e; }
      .gc-fields span { display: flex; align-items: flex-end; gap: 0.6em; }
      .gc-fields span::after { content: ""; flex: 1; border-bottom: 0.3mm solid #a8a29e; height: 1.2em; }
      .gc-foot { margin: 1.4em 0 0; font-size: clamp(7px, 1.3vw, 9px); color: #a8a29e; letter-spacing: 0.06em; }
      .gc-cut { display: none; }
      @page { size: A4 portrait; margin: 0; }
      @media print {
        body { background: #fff; }
        .gc-screen > :not(.gc-sheet) { display: none; }
        .gc-screen { padding: 0; max-width: none; }
        .gc-sheet { height: 297mm; align-items: center; }
        .gc-card { width: 210mm; height: 148mm; max-width: none; box-shadow: none; outline: 0.2mm dashed #d6d3d1; }
        .gc-art { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      }
    </style>
  </head>
  <body>
    <main class="gc-screen">
      <a href="/" class="gc-brand"><img src="/assets/logo.svg" alt="" /> Mapagrama</a>
      <h1>Tu regalo está en camino</h1>
      <p>Si el póster todavía no ha llegado el día que lo regalas, imprime esta tarjeta en un A4, recórtala por la línea de puntos y escribe a mano para quién es. Sirve con cualquier póster de Mapagrama.</p>
      <div class="gc-actions">
        <button type="button" class="gc-print" onclick="window.print()">Imprimir la tarjeta</button>
        <a href="/crear">Diseñar un póster</a>
      </div>
      <div class="gc-sheet">
        <section class="gc-card" aria-label="Tarjeta de regalo">
          <div class="gc-art" aria-hidden="true">
            <svg viewBox="0 0 200 260" xmlns="http://www.w3.org/2000/svg">
              <rect x="20" y="20" width="160" height="220" fill="#fff" stroke="#1c1917" stroke-width="1.2" />
              <g stroke="#a8a29e" stroke-width="0.9" fill="none">
                <path d="M30 70 L170 58 M30 110 L170 122 M30 160 L170 148 M30 200 L170 206" />
                <path d="M58 30 L52 230 M100 30 L108 230 M142 30 L136 230" />
              </g>
              <g stroke="#9a7438" stroke-width="2" fill="none">
                <path d="M30 140 Q95 112 170 88" />
                <path d="M78 30 Q92 130 120 230" />
              </g>
              <path d="M100 98 c-9 0 -16 7 -16 16 c0 11 13 23 15.4 25.2 c.3 .3 .9 .3 1.2 0 C103 137 116 125 116 114 c0-9-7-16-16-16 Z" fill="#9a7438" />
              <circle cx="100" cy="114" r="6" fill="#fff" />
            </svg>
          </div>
          <div class="gc-text">
            <p class="gc-kicker">Mapagrama</p>
            <h2 class="gc-title">Tu regalo<br />está en camino</h2>
            <p class="gc-body">Un póster con el mapa de <span class="gc-line">&nbsp;</span>, hecho a medida para ti. Llegará en unos días.</p>
            <div class="gc-message" aria-hidden="true"><i></i><i></i><i></i></div>
            <div class="gc-fields">
              <span>Para</span>
              <span>De</span>
            </div>
            <p class="gc-foot">mapagrama.com</p>
          </div>
        </section>
      </div>
    </main>
  </body>
</html>
`;
}

mkdirSync(`public${GIFT_CARD_PATH}`, { recursive: true });
writeFileSync(`public${GIFT_CARD_PATH}index.html`, giftCardPageHtml());
console.log(`generated public${GIFT_CARD_PATH}index.html`);

mkdirSync(`public${DOWNLOAD_PATH}`, { recursive: true });
writeFileSync(`public${DOWNLOAD_PATH}index.html`, downloadPageHtml());
console.log(`generated public${DOWNLOAD_PATH}index.html`);

mkdirSync("public/envios-y-devoluciones", { recursive: true });
writeFileSync("public/envios-y-devoluciones/index.html", shippingReturnsPageHtml());
console.log("generated public/envios-y-devoluciones/index.html");

for (const gift of GIFT_INTENTS) {
  const dir = `public/${gift.slug}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, giftPageHtml(gift));
  console.log(`generated ${dir}/index.html`);
}

mkdirSync(`public${CITY_INDEX_PATH}`, { recursive: true });
writeFileSync(`public${CITY_INDEX_PATH}index.html`, cityIndexPageHtml());
console.log(`generated public${CITY_INDEX_PATH}index.html`);

for (const style of STYLES) {
  const dir = `public/estilo/${style.slug}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, stylePageHtml(style));
  console.log(`generated ${dir}/index.html`);
}

const today = new Date().toISOString().slice(0, 10);
const sitemapUrls = [
  { loc: SITE_URL, priority: "1.0" },
  { loc: `${SITE_URL}${CITY_INDEX_PATH}`, priority: "0.8" },
  { loc: `${SITE_URL}${DOWNLOAD_PATH}`, priority: "0.7" },
  ...CITIES.map((c) => ({ loc: `${SITE_URL}/mapa/${c.slug}/`, priority: "0.7" })),
  ...GIFT_INTENTS.map((g) => ({ loc: `${SITE_URL}/${g.slug}/`, priority: "0.7" })),
  ...STYLES.map((s) => ({ loc: `${SITE_URL}/estilo/${s.slug}/`, priority: "0.7" })),
  { loc: `${SITE_URL}/envios-y-devoluciones/`, priority: "0.6" },
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
  )
  .join("\n")}
</urlset>
`;
writeFileSync("public/sitemap.xml", sitemap);
console.log("generated public/sitemap.xml");
