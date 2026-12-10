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
import { STYLES } from "../src/data/styles.ts";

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
    title: "Producción en España",
    body: "Se imprime y envía desde España. Sin aduanas, sin semanas de espera desde fuera de la UE.",
  },
  {
    title: "Precio justo",
    body: "Desde 29€ — por debajo de lo habitual en pósters de mapas personalizados, que suelen arrancar en 45-50€.",
  },
];

function pageHtml(city) {
  const title = `Póster de mapa de ${city.name} personalizado | Mapagrama`;
  const description = `Crea tu propio póster de mapa de ${city.name}, ${city.region} — ${city.blurb}. Elige colores, capas y texto en un editor en vivo. Impreso y enviado desde España, desde 29€.`;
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
    ? `<picture>
        <source srcset="/assets/examples/${city.slug}.webp" type="image/webp" />
        <img src="/assets/examples/${city.slug}.jpg" alt="Póster de mapa de ${city.name}" loading="lazy" />
      </picture>`
    : "";

  const otherCities = CITIES.filter((c) => c.slug !== city.slug);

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
    <link rel="stylesheet" href="/assets/seo-landing.css" />
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Spline+Sans+Mono:wght@400;500&display=swap"
    />

    <meta name="theme-color" content="#0a1824" />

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
          { "@type": "ListItem", "position": 2, "name": "Mapa de ${city.name}", "item": "${canonical}" }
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
        <h1>Póster de mapa de ${city.name}</h1>
        <p>
          Convierte ${city.name}, ${city.region}, en un póster de mapa
          personalizado — ${city.blurb}. Elige colores, capas y texto en un
          editor en vivo, y recibe tu mapa impreso en casa. Producción en
          España.
        </p>
        <a href="${editorUrl}" class="seo-hero-cta">Diseñar mi póster de ${city.name}</a>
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
        <a href="${editorUrl}" class="seo-hero-cta">Empieza a diseñar</a>
      </section>

      <nav class="seo-cities-nav">
        <h2>Otras ciudades</h2>
        <ul>
          ${otherCities
            .map((c) => `<li><a href="/mapa/${c.slug}/">Mapa de ${c.name}</a></li>`)
            .join("\n          ")}
        </ul>
      </nav>

      <footer class="seo-footer">
        <p>© Mapagrama · <a href="/">mapagrama.com</a></p>
      </footer>
    </div>
  </body>
</html>
`;
}

function giftPageHtml(gift) {
  const canonical = `${SITE_URL}/${gift.slug}/`;
  const ogImage = `${SITE_URL}/assets/examples/mockups/${gift.mockupSlug}.jpg`;
  const otherGifts = GIFT_INTENTS.filter((g) => g.slug !== gift.slug);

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
    <link rel="stylesheet" href="/assets/seo-landing.css" />
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Spline+Sans+Mono:wght@400;500&display=swap"
    />

    <meta name="theme-color" content="#0a1824" />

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
      </section>

      <div class="seo-preview">
        <img src="/assets/examples/mockups/${gift.mockupSlug}.jpg" alt="${gift.title}" loading="lazy" />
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
        <a href="/crear" class="seo-hero-cta">Empieza a diseñar</a>
      </section>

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
        <p>© Mapagrama · <a href="/">mapagrama.com</a></p>
      </footer>
    </div>
  </body>
</html>
`;
}

// A curated subset of the editor's ~27 named themes (src/data/styles.ts)
// gets its own SEO page + a deep-link that pre-selects the theme — same
// pattern as pageHtml()/giftPageHtml(), preview image from
// render-style-examples.mjs (all 8 rendered on Gijón, so the deep-link
// below starts there too — it's literally the same render they're
// looking at, not a different city than the preview implies).
function stylePageHtml(style) {
  const canonical = `${SITE_URL}/estilo/${style.slug}/`;
  const ogImage = `${SITE_URL}/assets/examples/gijon-${style.themeId}.jpg`;
  const editorUrl = `/crear?${new URLSearchParams({
    lat: "43.5322",
    lon: "-5.6611",
    city: "Gijón",
    country: "España",
    theme: style.themeId,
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
    <link rel="stylesheet" href="/assets/seo-landing.css" />
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Spline+Sans+Mono:wght@400;500&display=swap"
    />

    <meta name="theme-color" content="#0a1824" />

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
        <img src="${ogImage}" alt="${style.title}" loading="lazy" />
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
        <p>© Mapagrama · <a href="/">mapagrama.com</a></p>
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
    <link rel="stylesheet" href="/assets/seo-landing.css" />
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Spline+Sans+Mono:wght@400;500&display=swap"
    />
    <meta name="theme-color" content="#0a1824" />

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
            <p>En centros de producción dentro de la Unión Europea (España para la mayoría de tamaños y acabados).</p>
          </div>
          <div class="seo-why-card">
            <strong>Plazos y seguimiento</strong>
            <p>Enviamos a direcciones de España y el envío va incluido en el precio. En cuanto tu póster sale de imprenta te mandamos un correo con el número de seguimiento y la fecha estimada de entrega que da el transportista.</p>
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
        <p>© Mapagrama · <a href="/">mapagrama.com</a></p>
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

mkdirSync("public/envios-y-devoluciones", { recursive: true });
writeFileSync("public/envios-y-devoluciones/index.html", shippingReturnsPageHtml());
console.log("generated public/envios-y-devoluciones/index.html");

for (const gift of GIFT_INTENTS) {
  const dir = `public/${gift.slug}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, giftPageHtml(gift));
  console.log(`generated ${dir}/index.html`);
}

for (const style of STYLES) {
  const dir = `public/estilo/${style.slug}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, stylePageHtml(style));
  console.log(`generated ${dir}/index.html`);
}

const today = new Date().toISOString().slice(0, 10);
const sitemapUrls = [
  { loc: SITE_URL, priority: "1.0" },
  { loc: `${SITE_URL}/crear`, priority: "0.8" },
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
