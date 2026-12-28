# CLAUDE.md — Tienda de mapas personalizados (print on demand)

## Qué es este proyecto

E-commerce D2C de cuadros de mapas de ciudades personalizables. El cliente
elige su ciudad, ajusta colores/capas/texto en un editor en vivo, elige
tamaño y marco, paga, y el póster se imprime y envía vía print on demand
(Gelato). Sin stock, sin logística propia, coste fijo ~0€.

Referencia visual: pósters estilo "midnight blue + gold" (fondo azul
oscuro, callejero dorado, bloque tipográfico con ciudad/país/coordenadas).

## Stack decidido

- **Motor de personalización:** fork de [terraink](https://github.com/yousifamanuel/terraink)
  — React 18 + TypeScript + Vite + MapLibre GL. Corre con Bun.
  Trae Dockerfile, docker-compose y nginx.conf.
- **Tiles:** OpenFreeMap (`https://tiles.openfreemap.org/planet`), esquema
  OpenMapTiles. Gratis, sin API key, uso comercial permitido. Cero coste
  variable por mapa.
- **Backend nuevo (a crear):** API pequeña (Node/Bun + Hono o Express)
  para upload del diseño exportado, checkout y webhooks.
- **Pagos:** Stripe Checkout.
- **POD:** Gelato API (producción local en España, sin cuota mensual).
- **Storage de diseños:** S3-compatible (Cloudflare R2, tier gratuito)
  para guardar el PDF/PNG exportado hasta que Gelato lo recoja. Dominio
  propio conectado: `designs.mapagrama.com`.
- **Hosting:** NAS propio con Docker (frontend estático + API + nginx),
  publicado a través de un Cloudflare Tunnel. El VPS de Hetzner del
  principio ya no se usa: las entradas fechadas de más abajo que lo
  nombran son historia.
  - Los tres servicios son los de `mapagrama-api/docker-compose.yml`, pero
    en el NAS los arranca un stack con su propio compose y su propio
    `.env`. Al cambiar el compose del repo, comprobar también el del NAS.
  - Publicar el frontend: `bun run deploy`, desde `main` (variables de
    entorno en la cabecera de `scripts/deploy-frontend.sh`).
  - El borde de Cloudflare guarda el HTML y cada publicación lo purga: ver
    `docs/cloudflare-cache.md`. Analítica: `deploy/analytics/README.md`.
  - Tareas programadas que necesita la API: `backup:db` (cada día),
    `emails:review` (cada día) y `alerts:check` (cada 15 min). En el NAS
    las lanza el servicio `scheduler` del stack, con la misma imagen que
    la API: al publicar la API hay que recrear los dos.
  - nginx: el stack monta `mapagrama-api/nginx/locations.conf` dentro de su
    propio `tunnel.conf` (no usa `reverse-proxy.conf`). Lo que
    `locations.conf` necesite del nivel `http`, como la zona `uploads` del
    límite de subidas, va también en `tunnel.conf`: si falta, nginx no
    arranca. Después de tocarlos, `nginx -t` y recrear el contenedor.
- **Reglas de cobro e impresión** (`mapagrama-api`, 2026-12-19; mandan sobre
  las entradas fechadas de más abajo):
  - Solo se imprime con `payment_status = paid`. Un pago diferido espera a
    `checkout.session.async_payment_succeeded`. El webhook de Stripe
    necesita activos ese evento, `async_payment_failed`, `completed` y
    `expired`.
  - Antes de crear un pedido en Gelato se busca por su referencia: un
    reintento nunca imprime dos veces.
  - `alerts:check` avisa una vez por cada pedido pagado que a los 15
    minutos no está en Gelato (o, si es digital, sin enviar), además de
    los fallos repetidos de webhooks.
  - `alerts:check` también avisa cuando un cliente no puede subir su póster
    porque falla R2 (evento `design_upload_failed`, con el motivo), como
    mucho una vez por hora. El 19/12/2026 pasó cuatro veces sin que quedara
    rastro.
  - Un diseño de más de 29 días no se vende: R2 borra `pending/` a los 30.
  - Correo de compra a medias: uno por cliente cada 30 días y ninguno si
    compró en ese plazo.
  - Subidas: solo PNG, y con límite por visitante en nginx.
  - Diseño guardado por correo (`/saved-designs`): un solo correo, sin
    guardar la dirección ni incluir nada escrito por el visitante, y 40 al
    día como mucho, porque los pedidos usan la misma cuota de Resend. El
    enlace `/crear?diseno=<id>` lo puede escribir cualquiera: `savedDesign.ts`
    limpia los iconos y colores antes de usarlos. No quitar esa limpieza.
  - Este repo es público: ni IP, ni usuario, ni claves del NAS aquí.
- **DNS/dominio:** `mapagrama.com` migrado a Cloudflare (nameservers
  `jack`/`lily.ns.cloudflare.com`) el 2026-07-21. Registrador sigue siendo
  GoDaddy, solo se delegó el DNS.
- **Correo del dominio:** Zoho Mail no funcionaba — sustituido por
  **Cloudflare Email Routing** (gratis): `contacto@mapagrama.com` (dirección
  oficial de cara al cliente — web, legal, etc.) reenvía al Gmail personal
  del fundador. Para enviar *como* `contacto@mapagrama.com` desde Gmail
  hace falta un relay SMTP (pendiente, se puede reusar Resend para esto).
- **Emails transaccionales:** Resend, dominio verificado (DKIM vía la
  integración automática Resend↔Cloudflare, sin tocar el MX raíz que usa
  Email Routing). Remitente: `orders@mapagrama.com`.

## Restricciones legales — NO NEGOCIABLES

1. **AGPL-3.0:** terraink es AGPL-3.0-only. Al ofrecer el fork modificado
   como servicio web, hay que publicar el código fuente del fork (repo
   público en GitHub con las modificaciones). El backend de checkout/Gelato
   puede ser un servicio separado y privado si no deriva del código AGPL —
   mantenerlo en repo/proceso independiente, comunicación solo por HTTP.
2. **Marca Terraink:** eliminar TODO branding "Terraink" de UI, títulos,
   metadatos y exports (ver TRADEMARK.md del repo). No usar el nombre en
   dominio, marketing ni la web.
3. **Atribución OSM (ODbL):** obligatoria en el póster impreso. Ya se
   renderiza en `src/features/poster/infrastructure/renderer/typography.ts`
   (esquina inferior derecha, alpha 0.55–0.9). Se puede integrar en el
   diseño (mismo tono que el fondo con ~15-20% de contraste, o dentro del
   bloque tipográfico bajo las coordenadas) pero debe seguir siendo legible
   de cerca. NO eliminarla.
4. El crédito "© terraink.app" del export está detrás del flag
   `includeCredits` — desactivarlo es legítimo (no es la atribución OSM).

## Mapa del repo terraink (hallazgos ya verificados)

- `src/core/config.ts` — constantes (tamaños póster 4–45cm, zoom, defaults,
  flags de ads vía env vars `VITE_ADS_*` — dejar OFF).
- `src/features/map/infrastructure/maplibreStyle.ts` — fuente de tiles
  (OpenFreeMap planet).
- `src/features/poster/infrastructure/renderer/typography.ts` — bloque
  tipográfico del póster: título, país, coordenadas, atribución OSM y
  crédito terraink (flag `includeCredits`). Aquí se ajusta el estilo de la
  atribución.
- `src/features/export/` — exportadores: canvas PNG y
  `layeredSvgExporter.ts` (SVG por capas, ideal para imprenta).
- `src/features/theme/` — sistema de temas (colores hex editables en vivo).
- Arquitectura hexagonal por features (application/domain/infrastructure/ui).
- ~143 ficheros TS, 1.4MB de src. Fuentes empaquetadas via @fontsource.

## Flujo de compra (a construir)

1. Cliente diseña en el editor (fork terraink) → clic "Comprar".
2. Frontend genera el export final (PNG a 300dpi reales del tamaño elegido, dibujado por trozos: `posterFileExporter.ts`)
   en el navegador.
3. `POST /api/designs` → sube el fichero a R2, devuelve `designId`.
4. `POST /api/checkout` con `designId` + variante (tamaño/papel/marco) →
   crea sesión de Stripe Checkout → redirect.
5. Webhook `checkout.session.completed` → crea pedido en Gelato API con la
   URL firmada del fichero en R2 + dirección del cliente.
6. Webhooks de Gelato (producción/envío) → emails de estado al cliente.
7. Job de limpieza: borrar diseños de R2 no comprados a los 30 días.

## Catálogo y precios (verificado con cuenta Gelato real, 2026-12-26)

| Producto | Coste real (prod+envío a Madrid) | Producción | PVP | Margen bruto |
|---|---|---|---|---|
| Póster 30x40 premium matte | 7,90€ + 7,39-8,87€ envío ≈ 15,29-16,77€ | 🇪🇸 España | 29€ | ~12-14€ |
| Póster 50x70 | 18,37€ + 7,39-8,87€ envío ≈ 25,76-27,24€ | 🇪🇸 España | 44€ | ~17-18€ |
| Enmarcado 30x40 (madera natural / negro / blanco) | ≈ 27,03-29,54€ | 🇪🇸 España | 59€ | ~29-31€ |
| Enmarcado 50x70 (madera natural / negro / blanco) | ≈ 58,46-65,15€ (envío 19,30-23,16€) | 🇪🇸 España | 89€ | ~24-30€ |

- Papel: `200-gsm-uncoated` en la API de Gelato — su acabado "Premium Matte".
- Formatos: 30x40 y 50x70cm (ratio cm, no pulgadas — ojo con
  `UnifiedPaperFormat` de Gelato, que tiene tallas "30x40 inch" = 75x100cm
  bajo un nombre parecido).
- El margen fuerte está en enmarcados 30x40 — empujarlos en la UI.
- Restar comisión Stripe (~1,4% + 0,25€) y considerar IVA sobre estos
  márgenes.
- **El país de producción lo asigna Gelato y cambia con el tiempo**; no se
  puede elegir. El 2026-12-26 todo el catálogo salía de España en 4-6 días.
  En julio el 50x70 enmarcado salía de Alemania, y el marco negro de
  aluminio acabó allí (13-18 días) antes de agotarse. Por eso la web dice
  "hecho en Europa", y `stock:check` (API, a diario) avisa si cambia el
  país, el plazo o el stock.
- Product UIDs en `mapagrama-api/src/catalog.ts` (repo privado): 3 marcos de
  madera por tamaño (natural-wood/black/white), todos al mismo precio. El
  dorado se retiró porque Gelato lo está descatalogando.

## Fases de desarrollo

### Fase 0 — Validación (sin código) ✅ COMPLETA (2026-07-20)
- [x] Crear cuenta Gelato (descuento 30% primeras 48h) y volcar precios
      reales al catálogo de arriba.
- [x] Pedir póster de prueba con un diseño midnight blue para validar
      calidad de impresión de fondos oscuros en matte.
- [x] Elegir nombre de marca y dominio (sin "terraink") → **Mapagrama**
      (mapagrama.com).

### Fase 1 — Fork funcional en local
- [x] Fork del repo, `bun install`, `bun run dev`, verificar que corre.
- [x] Eliminar branding Terraink (UI, meta, manifest) según TRADEMARK.md →
      renombrado a Mapagrama en toda la UI, metadata e identificadores
      internos. También se eliminaron las features del modelo gratuito
      original (ads/AdSense, donaciones Ko-fi, estrellas de GitHub, prompt
      de instalación PWA) por no encajar con una tienda de pago.
- [x] Desactivar `includeCredits` por defecto; ads OFF.
- [x] Restyling de la atribución OSM: integrada en el bloque tipográfico
      (centrada, bajo la línea de coordenadas) con opacidad fija y baja
      (0.6) en vez de esquina suelta. Legible de cerca. El crédito de la
      app (`includeCredits`, opcional) se queda en la esquina inferior
      izquierda sin cambios.
- [x] Publicar el fork en GitHub (cumplimiento AGPL) con aviso de licencia
      → repo público en caiodstx/terraink.

### Fase 2 — Backend de pedidos
- [x] API: `POST /designs` (upload a R2), `POST /checkout` (Stripe),
      webhook Stripe → pedido Gelato, webhooks Gelato → emails. Repo
      `mapagrama-api` (Bun + Hono), hermano de este en `../mapagrama-api`.
- [x] Repo separado y privado. Sin código derivado de terraink.
- [x] `gelatoProductUid` reales cargados en `catalog.ts`, verificados con
      la Product Catalog API y `orders:quote` de la cuenta real (ver tabla
      de precios arriba). Catálogo ampliado a 8 variantes (2 pósteres +
      3 colores de marco × 2 tamaños).
- [x] Probado con eventos firmados reales (Stripe test mode) contra el
      servidor corriendo: `POST /checkout` crea sesión real; el webhook
      verifica firma, idempotencia y parseo de metadata correctamente.
      Encontrados y arreglados 2 bugs reales en el proceso: (1) Bun usa el
      proveedor SubtleCrypto, así que `constructEvent` síncrono siempre
      fallaba — cambiado a `constructEventAsync`; (2) el chequeo de
      idempotencia se saltaba pedidos a medio terminar tras un fallo
      transitorio (p.ej. R2 caído) en vez de reintentar — ahora solo se da
      por completado cuando `gelato_order_id` está seteado.
- [x] R2 probado con credenciales reales: upload, URL pública, movido
      `pending/` → `purchased/`, borrado del original. Todo OK.
- [x] Creación real de pedido en Gelato (`POST /v4/orders`) probada con un
      pedido real de verdad (póster 30x40, dirección real, 2026-07-21) —
      el shape de `mapagrama-api/src/lib/gelato.ts` era correcto sin
      cambios. Pedido `5770a0ab-51c0-402f-a953-b56da7ce27fa`, producción
      España, entrega estimada 27-28 julio 2026. Requiere tener la
      "company information" completa en el portal de Gelato (Settings) o
      la API rechaza el pedido con 400 antes de cobrar nada — ya
      completada.
- [x] **Confirmado: el 30% de descuento del primer pedido se aplica
      automáticamente vía API**, sin código promo en el payload (aparece
      como `discounts[].title: "txt_first_order_name"` en la respuesta).
      Precio real del pedido de prueba: 7,90€ − 2,37€ (30%) = 5,53€
      producto + 7,39€ envío = 12,92€ total.
- [x] Resend probado real: dominio `mapagrama.com` verificado (DKIM vía
      integración automática Resend↔Cloudflare, sin tocar el MX raíz que
      usa Cloudflare Email Routing), email de prueba entregado desde
      `orders@mapagrama.com`.
- [x] Docker compose: frontend + api + nginx. Vive en
      `mapagrama-api/docker-compose.yml` (build contexts `../mapagrama` +
      `.`), con reverse-proxy nginx enrutando `/api/*` al backend y el
      resto al frontend. Desplegado el 2026-07-21 en el VPS de entonces
      (Hetzner); hoy producción corre en el NAS (ver Hosting, arriba).

### Fase 3 — Capa de tienda ✅ COMPLETA (2026-07-22)
- [x] Selector tamaño/papel/marco en el flujo del editor con precios.
      Tamaño bloqueado a 30x40/50x70cm (los únicos vendibles) vía el
      sistema de layouts existente — WYSIWYG, sin recorte sorpresa al
      comprar. Nueva feature `src/features/checkout/` con `BuyModal`
      (póster/enmarcado + color de marco + precio en vivo desde
      `GET /catalog`) y `BuyFab`.
- [x] Descarga gratuita convertida en vista previa: PNG, 72dpi, marca de
      agua ("MAPAGRAMA — VISTA PREVIA"). PDF/SVG ya no son gratis.
- [x] Página de producto/landing (`/`) con ejemplos (Madrid/Barcelona/
      Gijón, fotos reales — ver entrada de diferenciación/mockups más
      abajo), pasos "cómo funciona" y precios. Router añadido
      (react-router-dom): `/` landing, `/crear` editor, `/pedido/gracias`
      y `/pedido/cancelado` (las dos últimas ya las usa el backend como
      redirect de Stripe).
- [x] Emails transaccionales — ya cubierto por Resend (Fase 2).
- [x] Legal ES: sistema de `LegalModal` ampliado a 4 documentos (aviso
      legal, privacidad, condiciones de venta, desistimiento), traducido
      al español, alojado en `designs.mapagrama.com/legal/*.md` (R2).
      Contenido real escrito con los datos conocidos del negocio,
      exención de desistimiento art. 103 LGDCU incluida explícitamente.
      **NIF real ya puesto** (verificado 2026-07-22 directamente en los
      documentos servidos desde R2). **El texto en sí sigue siendo un
      borrador de partida mío, no confirmado como revisado por un
      gestor/abogado** — pendiente de aclarar con el usuario si ya hubo
      esa revisión profesional antes de darlo por cerrado del todo.
- [x] Flujo de compra probado clic a clic en navegador real — cubierto por
      el pedido real end-to-end de Fase 4 (diseño → `BuyModal` → Stripe
      live → webhook → Gelato).
- [x] Tarjetas de ejemplo de la landing con fotos reales (Madrid/
      Barcelona/Gijón). Añadida además una segunda sección "En tu pared"
      con mockups del póster enmarcado en una habitación real (generados
      con Smartmockups — Gelato Mockup Studio no vale para esto sin tienda
      conectada), en `src/features/landing/ui/LandingPage.tsx` +
      `public/assets/examples/mockups/`.
- [x] Desplegado en el VPS de entonces (2026-07-22) y verificado en
      `mapagrama.com` real: `/`, `/crear`, `/pedido/gracias`,
      `/pedido/cancelado` y `/api/catalog` responden 200.
      **Hallazgo (solo de aquel VPS):** el Hetzner solo tiene ~1.9GB de RAM (no 4GB) y
      no tenía swap — el build de Docker moría por OOM (`SIGKILL`) al
      compilar el frontend con el bundle de MapLibre. Añadido un
      swapfile de 2GB persistente (`/etc/fstab`) como fix; con más
      código/dependencias futuras puede hacer falta revisar el tamaño
      del servidor.

### Fase 4 — Lanzamiento
- [x] Pedido real end-to-end de prueba (2026-07-22): diseño → `BuyModal` →
      Stripe live → webhook → Gelato. Encontrados y arreglados 2 bugs
      reales que dejaron el primer pedido atascado (pagado, sin llegar a
      Gelato) — recuperado a mano tras el fix, sin coste extra para el
      cliente:
      1. Esta cuenta de Stripe ya reporta la dirección de envío en
         `collected_information.shipping_details`, no en el campo legado
         `session.shipping_details` (vacío) — justo el riesgo que ya
         estaba anotado en el código. `toGelatoShippingAddress` ahora lee
         primero `collected_information`, con fallback al campo legado.
      2. El fallo anterior disparó un reintento de Stripe; para entonces
         `markDesignPurchased` ya había movido el archivo de `pending/` a
         `purchased/`, así que el reintento fallaba con `NoSuchKey` al
         no encontrar el origen. Ahora comprueba primero si el destino
         ya existe y lo trata como hecho.
- [x] Referencia de pedido legible en `/pedido/gracias` (2026-07-22):
      antes mostraba el `session_id` de Stripe en crudo (formato demasiado
      parecido a una API key). Nuevo endpoint `GET /orders/by-session/:id`
      en `mapagrama-api` + `useOrderReference` (poll corto en el frontend,
      ya que el webhook de Stripe que crea el pedido es async) — muestra
      el mismo código corto que ya usa el email de confirmación.
- [x] TLS "Full (strict)" entre Cloudflare y el VPS de entonces (2026-07-22; hoy
      el tráfico llega por el túnel): nginx
      sirve HTTPS con un certificado de origen de Cloudflare (15 años,
      `mapagrama-api/ssl/`, gitignored, montado por volumen — nunca en la
      imagen ni en git), puerto 80 redirige a 443. **Incidente en el
      proceso:** desplegar el redirect 80→443 *antes* de confirmar el
      cambio de modo en el dashboard de Cloudflare tumbó la web entera con
      un bucle de redirects (Cloudflare en modo "Flexible" siempre habla
      con el origen por HTTP, así que el redirect del origen a HTTPS
      creaba un bucle infinito) — status 60-90 segundos hasta el fix
      (revertir el redirect, servir contenido normal en :80). Solo se
      reactivó el redirect una vez confirmado el cambio a Full (strict).
      Lección: con Cloudflare de por medio, cualquier cambio de
      comportamiento en el puerto 80 del origen depende del modo SSL/TLS
      configurado en el dashboard, no solo de la config de nginx.
- [x] Backups diarios de la base de pedidos (2026-07-22): cron en el VPS de entonces
      (`0 3 * * *`) ejecuta `bun run backup:db` dentro del contenedor
      `api`, que hace `PRAGMA wal_checkpoint` (la db usa WAL, así que un
      copiado en frío del fichero puede perder escrituras recientes),
      comprime y sube a un bucket R2 **separado y privado**
      (`mapagrama-backups`, sin dominio público — el bucket de diseños sí
      lo tiene y no es sitio para backups con emails de clientes). Probado
      con una subida real.
- [x] Firma del webhook de Gelato (2026-07-22): Gelato no firma el cuerpo
      con HMAC como Stripe — el dashboard deja configurar una cabecera
      HTTP con un secreto compartido por webhook
      (`X-Gelato-Webhook-Secret`, verificado con `timingSafeEqual` en
      `routes/webhooks/gelato.ts`). **Hallazgo importante:** no existía
      ningún webhook de Gelato registrado hasta ahora — el código que
      procesa `printed/shipped/delivered` llevaba desde la Fase 2 sin
      recibir tráfico real, así que ningún pedido había recibido esos
      emails de seguimiento (solo el de confirmación inicial, que va por
      Stripe). Ya registrado y probado con el webhook de prueba del
      dashboard de Gelato.
- [x] Diferenciación (2026-07-22): sección "Por qué Mapagrama" en la
      landing (`src/features/landing/ui/LandingPage.tsx`). Deliberadamente
      sin nombrar a Mapiful/Grafomap — la publicidad comparativa citando
      competidor tiene requisitos legales estrictos en ES/UE — en su lugar,
      claims propios verificables (investigado: Mapiful ~45$ con temas de
      color predefinidos y producción en varios países; Grafomap ~49$ con
      ~100 combinaciones cerradas de tema×color): personalización real por
      hexadecimal (no plantillas cerradas), producción en España, precio
      desde 29€ (por debajo del ~45-50€ habitual del sector).
- [x] SEO local (2026-07-22): 10 páginas estáticas pre-renderizadas por
      ciudad española (Madrid, Barcelona, Valencia, Sevilla, Zaragoza,
      Málaga, Bilbao, Gijón, Murcia, Vigo) en `/mapa/<slug>/` — HTML real
      servido directo por nginx (no la SPA), con título/descripción/OG
      específicos por ciudad, generadas por
      `scripts/generate-city-pages.mjs` a partir de `scripts/city-data.mjs`
      (wired a `bun run build`, o `bun run seo:cities` suelto).
      `sitemap.xml` se genera del mismo script. Enlazadas desde la landing
      y entre sí. De paso corregido: `index.html` seguía con meta
      tags/JSON-LD en inglés pese a que el contenido real ya está en
      español — traducido, `lang="es"`.

### Fase 5 — SEO y adquisición ✅ COMPLETA (2026-07-22)

- [x] Google Search Console + Bing Webmaster (2026-07-22): dominio
      verificado en ambos, sitemap enviado y procesado en Search Console
      (12/12 páginas descubiertas), Bing importado directo desde Search
      Console. Bing aún en proceso de indexar (normal, tarda más).
- [x] Escalar a 70 ciudades (2026-07-22): las 52 capitales de provincia
      + ~18 grandes municipios adicionales, cada una con un párrafo
      propio (`blurb` en `src/data/cities.ts`) tejido en el hero y la
      meta description — no solo cambia el nombre de la ciudad, para
      no parecer un patrón doorway-page a ojos de un buscador.
      Refactor de paso: la lista de ciudades vivía duplicada a mano en
      `scripts/city-data.mjs` y en `LandingPage.tsx` — movida a
      `src/data/cities.ts` (dato puro sin código Node-specific, bun
      puede importar `.ts` directo), una sola fuente de verdad para
      la app Vite y el script de generación.
      **Pendiente del usuario:** reenviar el sitemap actualizado en
      Search Console (ahora 72 URLs, antes 12).
- [x] Script de render automático (2026-07-22):
      `scripts/render-city-posters.mjs`, imagen hero + og:image real por
      ciudad (las 70) generada con el motor propio del editor, no un
      mockup. Automatiza `bun run dev` con `puppeteer-core` controlando
      el Edge del sistema en headless, deep-linkeando cada ciudad y
      llamando a `window.mapagramaExportFullAsync` (nueva variante del
      bridge dev-only en `DevExportBridge.tsx` que devuelve el blob en
      base64 en vez de disparar una descarga real). **Playwright con su
      modo de lanzamiento por pipe nunca consiguió conectar por CDP en
      este entorno** (confirmado con curl que el handshake WebSocket
      funciona bien a nivel de red — el problema era específico del
      cliente de Playwright bajo Bun) — `puppeteer-core` con
      `--remote-debugging-port` + polling HTTP sí funcionó, primera
      pasada completa sin fallos (70/70). `scripts/process-examples.mjs`
      redimensiona los PNG de 300dpi a los JPEG/WebP que de verdad se
      sirven. Scripts nuevos: `bun run render:cities`,
      `bun run process:examples`.
- [x] Deep-link: `/mapa/<slug>/` → `/crear?lat=&lon=&city=&country=` con
      el mapa centrado en esa ciudad (2026-07-22, ver Fase 4 — incluyó
      arreglar una condición de carrera real donde el mapa volvía a
      Madrid nada más cargar).
- [x] Schema.org (2026-07-22): Product/AggregateOffer y FAQPage (con
      sección FAQ visible en la landing que coincide palabra por
      palabra con el JSON-LD — Google exige que el schema no esté solo
      oculto) en `LandingPage.tsx`; BreadcrumbList en cada página de
      ciudad (`scripts/generate-city-pages.mjs`).
- [x] Google Merchant Center (2026-07-22): feed real en
      `GET /api/product-feed.txt` (`mapagrama-api/src/routes/productFeed.ts`,
      generado en vivo desde `CATALOG`, mismo patrón que `/catalog` —
      Merchant Center lo vuelve a leer solo, sin subida manual).
      Configurado: España/Español, envío gratuito (confirmado en el
      código de checkout que no se cobra envío aparte — ya va incluido
      en el precio), solo devoluciones de productos defectuosos (no
      "cambió de opinión" — coherente con la exención de desistimiento
      del art. 103 LGDCU que ya redactamos), sin cambios, URL de
      política = `designs.mapagrama.com/legal/withdrawal.md`.
      **Gap conocido:** no hay foto real de marco dorado — esas
      variantes usan la foto del póster sin marco en el feed en vez de
      un marco que no existe todavía. Actualizar cuando exista un
      mockup dorado real.
- [x] Landings de intención de regalo (2026-07-22): /regalo-aniversario,
      /regalo-pareja, /regalo-mudanza — mismo patrón HTML estático que
      las páginas de ciudad (no rutas SPA), contenido propio por
      ocasión (no una plantilla con una palabra cambiada), en
      `src/data/giftIntents.ts`. Enlazadas desde una sección nueva en
      la landing (no en el footer global — ese footer compartido
      también aparece dentro del editor de pago, donde estos enlaces
      no pintan nada) y entre sí.
- [x] Pinterest Business (2026-07-22): cuenta creada, dominio verificado
      (`<meta name="p:domain_verify">` en `index.html`). Catálogo de
      productos enviado reutilizando el mismo feed de Merchant Center
      (`https://mapagrama.com/api/product-feed.txt`) — resultó que
      Pinterest pide casi las mismas columnas que Google (solo faltaba
      `product_type`, ya añadido), así que es un feed único para las
      dos plataformas. Primeros 15 pines creados (12 ciudades variadas +
      las 3 páginas de regalo), usando las imágenes ya generadas y
      copys preparados para cada uno.
- [x] Contenido ampliado para Pinterest (2026-08-07): un póster por cada
      una de las 70 ciudades de `src/data/cities.ts`, rotando entre los
      8 estilos curados de `src/data/styles.ts` (ciudad `i` → estilo
      `i % 8`) para que el tablero muestre variedad de personalización
      real en vez de 70 imágenes idénticas en Midnight Blue. Mismo
      pipeline de render real que `render-city-posters.mjs`
      (`window.mapagramaExportFullAsync`, no un mockup) — script nuevo
      `scripts/render-pinterest-posters.mjs` (`bun run render:pinterest`,
      acepta un límite opcional para probar con pocas ciudades primero).
      **Esquina doblada como protección anti-copia:** cada imagen final
      lleva un efecto "dog-ear" en la esquina inferior derecha (sombra +
      degradado tipo papel + marca de agua "MAPAGRAMA.COM" en diagonal,
      compuesto vía Sharp/SVG) — práctica ya usada por otras webs de
      mapas para que la imagen no sirva como archivo limpio reutilizable
      ni siquiera a baja resolución. Prototipado primero sobre una sola
      imagen y revisado visualmente antes de aplicarlo a las 70. Script
      nuevo `scripts/process-pinterest.mjs` (`bun run process:pinterest`).
      Salida en `assets-src/pinterest(-final)/` — gitignored igual que
      el resto de `assets-src/`, es contenido de marketing generado, no
      parte de la app servida ni del feed de producto (que debe seguir
      mostrando fotos de producto limpias, sin marca de agua). **Subida
      a Pinterest pendiente del usuario** — acción manual en su
      dashboard, mismo patrón que los primeros 15 pines.
- [x] Técnico (2026-07-22): cache-control 1h en `/mapa/*` (nginx.conf —
      no es 1y/immutable como `/assets/` porque no lleva hash de
      contenido en la URL), imágenes de ejemplo/mockups en WebP con
      fallback JPEG, canonical ya presente en cada página de ciudad
      desde que se crearon, confirmado que React Router no tiene
      ninguna ruta `/mapa/*` (cero riesgo de duplicar con las páginas
      estáticas).

### Fase 6 — Conversión y retención

- [x] Analítica de embudo (2026-07-24): eventos landing → /crear →
      BuyModal → checkout → pago. Decisión: **Cloudflare Zaraz**, no Umami
      autoalojado (cero infra nueva en el VPS de 1.9GB) ni GA4 (el fork
      traía un wrapper de gtag.js + Consent Mode v2 sin usar — nunca tuvo
      un `VITE_GA_MEASUREMENT_ID` real — eliminado en vez de activarlo,
      para no tener que montar un banner de cookies real). Zaraz es
      cookieless e inyectado automáticamente en el edge de Cloudflare al
      activarlo por zona, sin `<script>` en `index.html`. **Sustituido:** desde
      el 2026-12-15 la analítica es Umami Cloud (`deploy/analytics/README.md`).
      - `mapagrama/src/core/analytics/zarazAnalytics.ts` sustituye a
        `gtagAnalytics.ts` (borrado) detrás del mismo
        `trackEvent`/`setUserProperty` que ya usaban `useSessionAnalytics`
        (`app_open`), `useExport` (`poster_exported`,
        `time_to_first_export`, `export_failed`) y `useCheckout`
        (`poster_purchase_exported` en el instante de crear la sesión de
        checkout, `purchase_failed`) — instrumentación ya existente,
        simplemente estaba enviando a un gtag inerte. Añadidos
        `landing_view` (`LandingPage.tsx`) y `buy_modal_opened`
        (`BuyModal.tsx`, al abrir el modal).
      - `mapagrama-api`: tabla `events` (`db.ts`, `logEvent`/`queryFunnel`),
        endpoint `POST /events` (`routes/events.ts`) — destino al que
        apunta la Action de Zaraz para los pasos cliente. Protegido con un
        secreto (`EVENTS_INGEST_SECRET`) que viaja como query param
        (`?secret=`), no como header — la UI real del tool "HTTP Request"
        de Zaraz no expone headers custom, solo Endpoint + Method, así que
        el endpoint acepta el secreto y el nombre del evento por header
        *o* por query string (`?secret=...&name=...`). El paso
        `purchase_completed` se registra directo en `logEvent()` desde
        `webhooks/stripe.ts` (server-side, no necesita rebote por Zaraz).
        Script `bun run funnel:report [días]` — conteos por evento y día,
        pensado para consultarlo por SSH, no un dashboard.
      - **Configuración real en el dashboard de Zaraz** (más simple de lo
        planeado inicialmente): no hace falta un Trigger+Action por
        evento. Una única Action sobre el tool "HTTP Request", con
        Desencadenar activadores = solo `All Tracks` (dispara con
        cualquier `zaraz.track()`, cualquier nombre — quitado `Pageview`,
        que no lleva nombre de evento), Endpoint =
        `https://mapagrama.com/api/events?secret=<secreto>&name=` +
        variable `{{ Nombre del evento }}` insertada al final vía el
        selector "+", Method `POST`, "Include Event Properties" activado
        (así las propiedades de cada `trackEvent(name, params)` —
        `variant_id`, `price_cents`, `reason`, `layout`, `format`... —
        viajan en el body y quedan guardadas en `props` sin código
        adicional). Esta única Action cubre automáticamente cualquier
        evento nuevo que se añada en el futuro con solo llamar a
        `trackEvent()`, sin volver a tocar el dashboard.
        **Ojo (2026-12-27):** las propiedades no llegan; `props` guarda solo
        `{"__includeClient":true}` y el detalle está en Umami Cloud. Por eso
        un fallo de compra envía también su paso en el nombre:
        `purchase_failed_render`, `_upload` o `_payment`.
      - **Verificado en producción** con una visita real (móvil,
        incógnito): `landing_view` → `app_open` → `buy_modal_opened` →
        `poster_purchase_exported` registrados correctamente en la tabla
        `events`, embudo completo hasta el arranque del checkout.
- [x] Recuperación de carritos (2026-07-24): webhook
      `checkout.session.expired` → email Resend con imagen del diseño
      (designId en R2, aún en `pending/` porque nunca se pagó) y enlace que
      recrea la sesión de checkout. El "a las 24h" sale gratis: es el
      tiempo de expiración por defecto de una Checkout Session de Stripe,
      no hay que programar nada aparte — el webhook ya dispara solo a esa
      hora.
      - `mapagrama-api/src/routes/webhooks/stripe.ts`: `handleExpired()`
        nuevo, ramifica antes del filtro que solo dejaba pasar
        `checkout.session.completed`. Solo puede recuperar sesiones donde
        el cliente llegó a escribir su email antes de abandonar — si cerró
        la pestaña antes de eso, Stripe no guarda nada que enlazar, no hay
        nada que recuperar por email en ese caso.
      - **Suscripción del webhook actualizada en Stripe** (vía API, no
        dashboard): el endpoint solo tenía `checkout.session.completed`
        habilitado — añadido `checkout.session.expired` sin tocar nada más
        (`enabled_events` ahora incluye ambos).
      - `mapagrama-api/src/routes/checkout.ts`: lógica de creación de
        sesión extraída a `createSessionFor()`, reutilizada por
        `POST /checkout` (compra normal) y la nueva
        `GET /checkout/resume/:sessionId` (enlace del email — lee los
        metadatos de la sesión expirada, crea una sesión nueva para el
        mismo diseño/variante y redirige 302 directo a Stripe, sin pasar
        por el frontend).
      - Eventos nuevos en la tabla `events` (mismo sistema del ítem
        anterior): `cart_recovery_email_sent`, `cart_recovery_clicked`.
      - Verificado: typecheck limpio, `GET /checkout/resume/` con un id
        inválido devuelve 410 como se espera. La verificación real de
        principio a fin (email disparado a las 24h de un carrito real
        abandonado) queda pendiente de que ocurra de forma orgánica — no
        se puede forzar sin esperar el tiempo real de expiración de Stripe.
      - **Bug de seguridad detectado y arreglado antes de desplegar** (el
        usuario lo señaló al revisar el plan): la primera versión mandaba
        en el email el archivo real de `pending/` — el PNG a 300dpi sin
        marca de agua, exactamente el mismo que se manda a imprenta. El
        enlace de recuperación habría regalado el archivo de calidad de
        imprenta gratis a quien tuviera el email. Arreglado con una
        variante nueva: `useExport.ts` gana el quality `"email-preview"`
        (baja resolución + marca de agua, igual que la vista previa
        gratuita, pero sin contar contra el límite de descargas gratis ni
        disparar su analítica — es un artefacto interno del checkout, no
        una acción del usuario). `useCheckout.ts` la genera y sube en
        segundo plano tras la compra (best-effort, nunca bloquea el pago
        si falla) a `POST /designs/:designId/preview` →
        `pendingPreviewKey()` en R2 (`pending/{designId}-preview.png`,
        clave distinta a la del archivo de compra). El email usa esa
        clave, nunca `pendingKey()`.
- [x] Captura de email (2026-07-24): banner "-10% primer pedido" en la
      landing → cupón Stripe generado al vuelo → lista propia (tabla
      `email_signups` en SQLite + `bun run emails:export` a CSV). RGPD:
      checkbox de consentimiento sin marcar por defecto, obligatorio,
      con enlace a la política de privacidad.
      - `mapagrama-api/src/lib/discount.ts`: coupon `welcome10` (10%,
        `duration: once`) creado de forma perezosa e idempotente
        (retrieve-or-create, sin script de setup aparte). Cada alta de
        email recibe su propio Promotion Code de un solo uso
        (`MAPA10-XXXXXX`, `max_redemptions: 1`) — trazable/revocable
        individualmente en el dashboard de Stripe, a diferencia de un
        código único compartido. Reenviar el mismo email devuelve el
        mismo código ya emitido en vez de crear uno nuevo cada vez
        (`findEmailSignupByEmail`).
      - `POST /email-signups` (`routes/emailSignups.ts`) exige
        `consent: true` explícito en el body — no hay fallback de
        "interés legítimo" para un código de descuento de marketing.
      - `routes/checkout.ts`: `allow_promotion_codes: true` en la sesión
        de Stripe — el cliente introduce el código en la propia página de
        Stripe, sin tener que enhebrarlo por el frontend/BuyModal.
      - `src/features/landing/ui/EmailCaptureBanner.tsx`: banner
        descartable bajo el hero de la landing (no popup con exit-intent,
        menos intrusivo), recuerda el descarte/alta en localStorage vía
        `localStorageCache` — no vuelve a aparecer una vez descartado o
        completado. Eventos `email_capture_shown/submitted/dismissed`
        sumados a la analítica de embudo del ítem 1.
      - Verificado en producción: alta real crea un Promotion Code válido
        en Stripe (`livemode: true`, ligado al coupon `welcome10`,
        `max_redemptions: 1`), reenviar el mismo email devuelve el mismo
        código sin duplicar.
- [x] Email post-entrega (2026-07-24): +6 días desde `delivered_at`
      (mitad de la ventana 5-7 días pedida), pide reseña + foto por
      respuesta directa al email (no hay formulario web — de momento el
      fundador lee las respuestas a mano y las añade a `reviews.ts`, ver
      abajo). Incentivo: cupón Stripe `returning15` (-15%, un código de
      un solo uso por pedido, mismo patrón que `welcome10`).
      - `orders.delivered_at`/`review_email_sent_at` nuevos (migración
        `ALTER TABLE` idempotente en `db.ts` — la tabla ya existía en
        producción). `setOrderStatus` estampa `delivered_at` la primera
        vez que ve status `delivered` (COALESCE, no se pisa en reentregas
        del webhook).
      - `bun run emails:review` (`sendReviewEmails.ts`), cron diario a
        las 9:00 en el VPS de entonces (mismo patrón que el backup de las 3:00).
      - `replyTo: contacto@mapagrama.com` explícito (es la dirección con
        reenvío real configurado en Cloudflare Email Routing — `orders@`,
        el remitente, puede que no reciba correo entrante).
      - Probado en producción: migración aplicada a la tabla real
        (pedido existente sigue `in_transit`, `delivered_at` null),
        `bun run emails:review` corre limpio y no envía nada todavía
        (correcto, ningún pedido cumple la condición aún).
- [~] Sección de reseñas/fotos reales de clientes en la landing (con
      permiso explícito de uso de imagen) — el componente ya existe
      (`ReviewsSection.tsx` + `src/data/reviews.ts`, Fase 7.5) pero está
      vacío: no hay reseñas reales todavía. El email post-entrega de
      arriba es el mecanismo que las va a generar; cuando lleguen
      respuestas reales, añadirlas a mano a `reviews.ts`.
- [x] Alerta por email si un webhook de Stripe/Gelato falla repetidamente
      (2026-07-24, `mapagrama-api`). `webhooks/stripe.ts` y
      `webhooks/gelato.ts` capturan cualquier excepción del handler (R2/
      Gelato caídos, dirección de envío ausente, etc.) y la registran
      como evento `webhook_failed_<source>` en la tabla `events` — antes
      se perdía en un 500 genérico sin dejar rastro, exactamente el tipo
      de fallo silencioso que dejó un pedido real atascado en Fase 4.
      Script nuevo `bun run alerts:check` (cron cada 15 min en el VPS de entonces,
      mismo patrón que `backup:db`/`emails:review`): si hay 2+ fallos
      del mismo origen en 30 minutos, manda un email a
      `contacto@mapagrama.com` (la dirección con reenvío real
      configurado), con cooldown de 60 min para no repetir el aviso
      mientras el incidente sigue abierto. Probado de extremo a extremo
      en local con 2 fallos `webhook_failed_stripe` sembrados a mano:
      dispara el email real vía Resend en la primera pasada, el
      cooldown suprime correctamente el aviso duplicado en la segunda.
      **Incidente real el mismo día:** esa prueba local mandó un email
      de "webhook de stripe fallando" de verdad a `contacto@mapagrama.com`
      — `RESEND_API_KEY` es la misma clave real en todos los `.env`
      (local y VPS), no hay clave de pruebas separada, así que aunque
      los datos sembrados eran locales, el envío por Resend no lo era.
      Confirmado contra la base de datos real de producción que no
      había ningún fallo genuino. Arreglado con un guard por dominio en
      `checkWebhookHealth.ts`: si `PUBLIC_API_URL` no contiene
      `mapagrama.com`, el script solo imprime lo que habría enviado en
      vez de llamar a Resend — verificado localmente (imprime "DRY RUN",
      no manda nada) y en el VPS (sigue enviando de verdad, sin el aviso
      de dry-run).
- [x] Monitor de uptime externo (2026-07-24): cuenta en UptimeRobot
      (tier gratuito), dos monitores — `mapagrama.com` y
      `/api/catalog` — con alertas por email. Configurado por el
      usuario directamente en el dashboard de UptimeRobot (fuera del
      alcance de Claude: requiere crear la cuenta de terceros). Con
      esto se cierra el ítem de Fase 6 junto con la alerta de webhooks
      fallando de más arriba — ambas mitades de "monitor externo +
      alerta de webhooks" completas.

### SEO técnico pendiente (auditoría externa, 2026-07-24)

Revisión de otro asistente (Fable) sobre el estado del repo/producción.
Dos hallazgos ya corregidos, uno queda pendiente a propósito:

- [x] `main` (rama por defecto del repo público) estaba 50 commits por
      detrás de lo desplegado — solo tenía el rebranding inicial de Fase 1.
      Riesgo real de cumplimiento AGPL-3.0: quien clonara el repo por
      defecto no veía el código correspondiente a lo que corre en
      producción. Sincronizado con un merge de `feat/debrand-mapagrama` →
      `main` y `git push`.
- [x] `<title>` cambiado de "Mapagrama: Pósters de mapas personalizados" a
      "Póster de mapa personalizado de tu ciudad | Mapagrama" (keyword
      transaccional primero — así se busca, nadie busca "mapagrama"
      todavía por marca). Mismo cambio en `og:title`/`twitter:title` por
      consistencia. `<meta name="keywords">` eliminada (Google la ignora
      desde 2009, solo sirve para revelar la estrategia SEO a quien mire
      el código fuente).
      **Revisado de nuevo (2026-07-24):** la primera versión sonaba a
      trabalenguas ("Póster de mapa personalizado de tu ciudad"). Cambiado
      a **"Tu ciudad en un póster de mapa personalizado"** — orden más
      natural (sujeto primero), mantiene "mapa personalizado" intacto (la
      keyword real, la que la gente busca) en vez de la alternativa más
      simple que se barajó ("Póster de tu ciudad totalmente
      personalizable"), que la eliminaba. Mismo cambio en `<title>`,
      `og:title`, `twitter:title` e `<h1>` de `LandingPage.tsx`. El
      eyebrow de encima del H1 también cambió, de "Tu ciudad, convertida
      en un póster." (ahora redundante con el H1 nuevo) a "El mapa de un
      lugar que significa algo." — enlaza mejor con el ángulo de regalo
      ya presente en `/regalo-*`.
- [ ] **Pre-renderizado de la landing** (decidido explícitamente aplazar,
      2026-07-24): el `<body>` de `/` está vacío hasta que React monta —
      el `<head>` (title/description/OG/JSON-LD) ya es HTML estático real
      y no depende de JS, que es lo que más pesa para el snippet de
      búsqueda de Google. El hueco real es para bots que no ejecutan JS.
      Movido a Fase 7.5 (último ítem de esa rama) — mismo cambio, ahora
      con plan y contexto de conversión alrededor en vez de suelto.

### Fase 7 — Catálogo y ticket medio (preparación Q4)

Propuesta externa (Fable), reordenada aquí por impacto/dependencias: lo
que afecta a todo el tráfico actual va primero, la investigación de
producto nuevo en Gelato después (misma llamada a `orders:quote` sirve
para los dos formatos, mejor hacerlo junto), y lo atado a fecha límite
de Q4 al final — con margen real para no llegar tarde a diciembre.

- [x] 6-8 temas preset + landing SEO por estilo (2026-07-24). El editor
      ya traía ~27 temas con nombre del fork original
      (`src/data/themes.json` + `additional_themes.json`) — no hacía
      falta crear presets nuevos, el trabajo real era curar 8 para darles
      página propia: **Midnight Blue** (el look insignia de la marca),
      Terracota, Carrara, Noir, Bosque, Océano, Atardecer, Blueprint
      (`src/data/styles.ts`, mismo patrón dual Vite+bun que
      `cities.ts`/`giftIntents.ts`).
      - `/estilo/<slug>/` estático (`stylePageHtml()` en
        `generate-city-pages.mjs`, mismo patrón que las páginas de
        ciudad/regalo) — el CTA hace deep-link a `/crear` con el tema
        pre-seleccionado, reutilizando el soporte de `?theme=` construido
        en Fase 7.5 para el render batch. Verificado con Puppeteer contra
        producción: el deep-link de estilo aplica el tema correcto en el
        editor real (`/crear?...&theme=noir` → "Noir" seleccionado).
      - Imagen de cada página: Gijón renderizada en ese tema
        (`render-style-examples.mjs` extendido a los 8, ya no solo los 3
        que salían en la landing — importa `STYLES` en vez de una lista
        aparte, una sola fuente de verdad).
      - La fila "Un mapa, infinitos estilos" de la landing (Fase 7.5)
        pasa de 3 tarjetas mudas a las 8 completas, cada una enlazando a
        su página — es la superficie de descubrimiento interna hacia las
        8 páginas nuevas.
      - `nginx.conf`: bloque `/estilo/` con el mismo cache de 1h que
        `/mapa/`.
- [x] Upsell en BuyModal (2026-07-24): upgrade a enmarcado + segunda
      ciudad -20%.
      - **Upgrade a enmarcado:** nudge inline en `BuyModal.tsx` cuando
        `kind === "poster"` — calcula el delta real hacia la variante
        enmarcada (madera natural) del mismo layout y ofrece cambiar con
        un clic. Sencillo, sin cambios de backend.
      - **Segunda ciudad -20%** (la pieza grande — decisión explícita del
        usuario de ir por la versión completa, un solo carrito/checkout
        con 2 artículos, no un cupón para volver luego):
        - `secondCityExporter.ts`: renderiza un segundo póster completo
          (mismo tema/tamaño/tipografía, otra ciudad) en un mapa
          MapLibre **offscreen independiente** — nunca toca el mapa
          visible ni el `PosterContext` del diseño que el cliente está
          editando, así un fallo aquí no puede estropear su sesión
          activa. Mismo patrón que `mapExporter.ts`'s
          `captureMapAsCanvas`, reutilizando `mapStyle`/`effectiveTheme`
          ya resueltos por `usePosterContext()` en vez de reconstruirlos.
        - Zoom de la segunda ciudad: `distanceToZoom()` con la misma
          `distanceMeters` del diseño original pero la latitud de la
          ciudad nueva (afecta la proyección Mercator) — mismo "nivel de
          zoom" percibido, no los mismos píxeles exactos.
        - `BuyModal.tsx`: checkbox + buscador de ciudad (reutiliza
          `useLocationAutocomplete`, el mismo hook del buscador
          principal del editor) — variante idéntica a la principal
          (mismo tamaño/marco), solo cambia el precio (-20%).
        - Backend: `lib/gelato.ts` generalizado de un `productUid`/
          `fileUrl` sueltos a `items: GelatoOrderItem[]` — los 2 pósters
          van en **un solo pedido/envío de Gelato**, no dos paquetes
          separados. `orders.design_id_2`/`variant_id_2` nuevos
          (migración `ALTER TABLE` idempotente). `POST /checkout` acepta
          `secondItem?` opcional y añade una segunda `line_item` de
          Stripe al 80% del precio. El webhook mueve ambos diseños de
          `pending/` a `purchased/` en R2, crea un único pedido Gelato
          con los 2 `items`, registra `purchase_completed` dos veces
          (una por artículo, para que `funnel:report` cuente bien los
          ingresos) y el email de confirmación lista ambos productos.
          La recuperación de carrito abandonado (`checkout.session.
          expired`) solo recupera el artículo principal — simplificación
          aceptada, no es un bug.
        - `window.mapagramaExportSecondCityAsync(lat, lon, city,
          country)` añadido a `DevExportBridge.tsx` (dev-only, mismo
          patrón que `mapagramaExportFullAsync`) — permite probar el
          render de la segunda ciudad de forma aislada, sin backend ni
          Stripe. Así se verificó (Barcelona, resultado visual correcto)
          antes de tocar producción.
        - **Verificado con una sesión Stripe real en producción** (creada
          y luego expirada vía API sin pagar, sin navegar a Stripe): 2
          `line_items` (29,00€ + 23,20€ = 52,20€, el -20% exacto),
          metadata con `designId`/`designId2`/`variantId`/`variantId2`
          completos. El webhook de expiración no disparó ningún email
          (sesión sin `customer_details`, como se espera al no haber
          llegado a la página de Stripe).
- [x] Línea de texto personalizable bajo coordenadas (2026-07-24):
      `form.dedicationText` nuevo (input "Dedication (optional)" en
      `TypographySection.tsx`, 40 caracteres, junto a los campos de
      ciudad/país mostrados). Se dibuja en cursiva entre las coordenadas
      y la atribución OSM — `TEXT_DEDICATION_Y_RATIO = 0.9475` nueva en
      `textLayout.ts`, a propósito sin mover `TEXT_ATTRIBUTION_Y_RATIO`
      (0.965): la atribución obligatoria no se toca, la dedicatoria se
      encaja en el hueco que ya había entre coordenadas y atribución.
      Implementado en paralelo en las dos rutas de render que ya existían
      separadas — `typography.ts` (canvas, exports) y
      `PosterTextOverlay.tsx` (DOM, preview en vivo) — y enhebrado por
      todos los sitios que ya pasaban `showPosterText`/`includeCredits`:
      `useExport.ts` (las dos ramas, PNG y SVG), `layeredSvgExporter.ts`,
      `secondCityExporter.ts` (la segunda ciudad del upsell hereda la
      misma dedicatoria, mismo criterio que tema/tamaño/tipografía) y el
      bridge de pruebas `mapagramaExportSecondCityAsync`. Sin límite de
      ancho por medición en el canvas (igual que país/coordenadas, que
      tampoco lo tienen) — el máximo de 40 caracteres del input es la
      única protección contra desbordamiento, aceptado como límite
      razonable para una dedicatoria corta tipo "Ana & Marc, 14.06.2024".
      Verificado con un render real (Barcelona): la dedicatoria aparece
      correctamente en cursiva, sin tapar ni desplazar la atribución OSM.
**Revisión (2026-07-24):** en vez de construir el lienzo a ciegas
(2+ SKUs, mockups, quotes, pruebas de calidad — coste real siendo un
equipo de una persona — sin ninguna señal de demanda), se valida primero
con una puerta falsa. Y sobre "empujar el de más margen": no es el que
más margen deja por unidad, es margen × conversión — mientras no haya
datos suficientes, se preselecciona el default correcto en vez de
añadir más productos.

- [x] BuyModal: Enmarcado 30x40 preseleccionado por defecto (antes
      "Póster") con badge "Más vendido", reordenado primero en el
      toggle. El botón de "Póster" pasa a llamarse "Solo póster" — dejar
      claro que es la opción básica, no una alternativa neutra. Razón:
      el enmarcado 30x40 es el mejor margen×conversión conocido (~49%
      neto, producción en España) — preseleccionar el default correcto
      mueve más dinero que añadir productos nuevos. El nudge "¿lo
      prefieres enmarcado?" ya construido en el ítem anterior se sigue
      mostrando igual, solo que ahora aparece menos (solo si el cliente
      cambia manualmente a "Solo póster").
- [x] Puerta falsa "Lienzo (canvas) — próximamente" en BuyModal
      (`CanvasWaitlistCard.tsx`): botón que despliega un mini-formulario
      de email + consentimiento RGPD, reutilizando `POST
      /email-signups` de Fase 6 (nuevo campo opcional `source` —
      `"canvas_waitlist"` además del `"banner"` por defecto — para no
      mezclar el conteo con las altas del banner de la landing). Cada
      alta dispara un evento propio `canvas_interest_captured` además
      del `email_captured` general, para poder contar la demanda real
      sin ambigüedad vía `funnel:report`. También regala el cupón
      `welcome10` como cualquier otra alta — sin coste extra de
      integración, y da un motivo para comprar algo ya existente
      mientras esperan.
      **Pendiente de decisión (revisar en 3-4 semanas):** con `bun run
      funnel:report 30` dentro del contenedor `api`, comparar
      `canvas_interest_captured` contra `buy_modal_opened` — si ronda el
      10-15% o más, vale la pena construir el lienzo de verdad; si nadie
      lo toca, la Fase entera queda descartada sin haber gastado tiempo
      en catálogo/mockups/pruebas de calidad.
- [x] Formato 70x100 — **investigado, decisión pendiente del usuario, sin
      tocar catálogo todavía** (2026-07-24). UIDs reales verificados
      contra la Product Catalog API (`flat_700x1000-mm-28x40-inch_200-
      gsm-80lb-uncoated_4-0_ver` y su equivalente `framed_poster_...`
      en madera natural) y quote real con `orders:quote` a una
      dirección de Madrid:
      - **Póster suelto:** 20,28€ + 8,89-10,67€ envío ≈ 29,17-30,95€,
        **producción en España**. A un PVP de 59€ (mismo precio que el
        enmarcado 30x40 actual) deja ~27,9€ margen neto (~47%) — pasa
        el criterio de margen (>25€) con holgura y sin necesidad de
        inventar un precio nuevo.
      - **Enmarcado (madera natural):** 73,19€ + 19,30€ envío (DPD
        internacional) ≈ 92,49€, **producción en Francia**. A 89€ (el
        precio del enmarcado 50x70 actual) el margen sería *negativo* —
        necesitaría venderse a ~129-139€ para superar los 25€ de
        margen, un precio fuera del rango actual del catálogo (tope hoy:
        89€). Francia cuenta como "UE cercana" por el propio criterio
        (no lo descarta el criterio de producción), pero es una decisión
        de precio nueva, no algo que el criterio resuelva solo — el
        usuario prefirió no decidir todavía.
- [ ] Lienzo (canvas) 30x40/50x70 vía Gelato — integración real
      condicionada al resultado de la puerta falsa de arriba. No
      empezar sin datos de demanda.
- [ ] Tarjeta regalo digital (Stripe) con diseño imprimible en PDF.
      Fecha límite: lista en octubre como muy tarde (la compra de
      regalo de Navidad empieza a subir desde entonces).
- [ ] Calendario Q4: fechas límite de envío navideño de Gelato ES/DE
      visibles en la web desde el 1 de noviembre. Último a propósito —
      Gelato no suele publicar sus cortes reales con mucha antelación,
      mejor confirmar cerca de la fecha que adivinar ahora.

### Fase 7.5 — Landing v2 (conversión) ✅ COMPLETA (2026-07-24)

Propuesta externa (Fable). Rama `feat/landing-v2`, rollback = revert del
merge. Ficheros principales: `src/features/landing/ui/LandingPage.tsx`,
`src/styles/landing.css`, `scripts/generate-city-pages.mjs`. Las 10 tareas
se hicieron y desplegaron en orden, verificando cada una en producción
antes de pasar a la siguiente.

- [x] **Hero con producto:** `landing-hero` pasa a grid 2 columnas
      (`landing-hero-copy` / `landing-hero-media`) con el mockup de Madrid
      de `/assets/examples/mockups/`; en móvil (`@media max-width:768px`)
      se apila con `max-height: 40vh`. `<link rel="preload" as="image"
      type="image/webp" fetchpriority="high">` en `index.html` apuntando
      al mismo webp — es lo que de verdad mueve la prioridad de fetch, no
      el atributo `fetchPriority` en el `<img>` (quitado: React 18 en
      runtime no lo reconoce en camelCase y la versión lowercase que sí
      escribe en el DOM no la aceptan los tipos de `@types/react` v19
      instalados — desajuste de versión pre-existente en el proyecto).
- [x] **Franja de confianza:** `<p class="landing-trust-strip">` entre
      hero y `EmailCaptureBanner`, margin negativo para pegarla al hero
      sin heredar el gap de 64px del layout de la página.
- [x] **`EmailCaptureBanner` reubicado:** de justo tras el hero a justo
      antes de FAQ.
- [x] **Ejemplos + mockups fusionados:** una sola sección con
      `landing-example-pair` (mockup+póster lado a lado por tarjeta) y una
      fila nueva "Un mapa, infinitos estilos" con Gijón en 3 temas reales
      del sistema (`midnight_blue`, `terracotta`, `carrara` — "claro" es
      Carrara, mármol blanco, el tema claro más neutro del catálogo).
      Para generarlos hizo falta soporte nuevo de `theme` en el deep-link
      (`cityDeepLink.ts` + `useGeolocation.ts`, `?theme=<id>` además de
      `lat/lon/city/country`) — reutilizable directamente por el
      `/estilo/<slug>` de Fase 7. Script nuevo
      `scripts/render-style-examples.mjs` (`bun run render:styles`),
      mismo pipeline real (puppeteer + `bun run dev` + el motor propio)
      que `render-city-posters.mjs`; `process:examples` ya existente los
      recoge sin cambios. Nota pendiente del usuario: el mockup de Madrid
      ahora aparece dos veces (hero + esta sección) por límite de assets
      (solo 3 mockups reales existen) — aceptado, no bloqueante.
- [x] **Sección de reseñas:** `src/data/reviews.ts` (fuente única,
      `REVIEWS: Review[]`, vacío por defecto — nunca testimonios
      inventados) + `ReviewsSection.tsx`, no renderiza nada con <2
      entradas; la ventana de compra enseña la más reciente
      (`LatestReview.tsx`). La API manda cada reseña a contacto@: copiar a
      `reviews.ts` las que tengan permiso, la más nueva primero y también
      las malas. `aggregateRating` en `PRODUCT_SCHEMA` solo desde 3.
      **Ahora mismo no hay reseñas reales cargadas** (tienda con 2 días de
      vida) — la sección existe pero no se ve hasta que se añadan datos
      reales a `reviews.ts`.
- [x] **Jerarquía H1:** eyebrow `<p class="landing-hero-eyebrow">Tu
      ciudad, convertida en un póster.</p>` + `<h1>Póster de mapa
      personalizado de tu ciudad</h1>` (el `<title>`/meta ya estaban
      hechos desde el punto anterior de esta sesión).
- [x] **Lista de ciudades colapsada:** `landing-cities-list` dentro de
      `<details><summary>Ver todas las ciudades</summary>` — los 72 `<a>`
      siguen en el DOM siempre, solo cambia la visibilidad.
- [x] **CTA sticky móvil:** `StickyMobileCta.tsx`, `IntersectionObserver`
      sobre un `ref` al CTA real del hero — no un sentinel aparte. Se
      oculta en `/crear` de forma automática (el componente solo vive
      dentro de `LandingPage`, que solo se monta en `/`), no hizo falta
      lógica de ruta explícita.
- [x] **Pre-render de la landing** — la pieza grande, hecha con más
      cuidado del previsto porque `LandingPage` usa `<Link>` (necesita
      Router activo) e importa código que solo resuelve dentro del
      pipeline de Vite (`import.meta.env.VITE_*`, alias `@/`) — no se
      podía renderizar con un script suelto de Bun como los de ciudades.
      Solución real: build SSR de Vite aparte.
      - `src/entry-server.tsx`: `renderToStaticMarkup(<StaticRouter
        location="/"><LandingPage/></StaticRouter>)` — en react-router-dom
        v7 `StaticRouter` se re-exporta desde el entry principal, no
        existe el subpath `/server`.
      - `bun run build` ahora encadena 4 pasos: `generate-city-pages.mjs`
        → `vite build` (cliente) → `vite build --ssr
        src/entry-server.tsx --outDir dist-ssr` → `scripts/
        prerender-landing.mjs`, que copia el `dist/index.html` ya
        construido a `dist/app-shell.html` (shell vacío intacto) y solo
        *entonces* inyecta el HTML del SSR dentro del `#root` del
        `index.html` original.
      - `nginx.conf`: `location = /` (match exacto, máxima prioridad)
        sirve `index.html` con contenido real; `location /` (todo lo
        demás — `/crear`, `/pedido/gracias`, `/pedido/cancelado`) cae a
        `app-shell.html`, el shell vacío de siempre.
      - El cliente sigue haciendo `createRoot(...).render()`, no
        `hydrateRoot()` — **verificado con Puppeteer real** (local contra
        `vite preview` y luego contra producción) que esto reemplaza el
        HTML pre-renderizado por completo en el primer render sin
        duplicar nada (`root.children.length === 1` en ambas rutas) y sin
        errores de consola, incluso en el peor caso probado a propósito
        (servir por error el `index.html` con contenido de landing en la
        ruta `/crear` — React igualmente lo sustituye limpio por el
        editor real). En producción: `/` sirve el hero real en HTML
        crudo, `/crear`/`/pedido/gracias`/`/pedido/cancelado` siguen
        vacíos (verificado con `curl | grep 'class="landing-hero"'` → 1
        vs 0 en cada ruta) — el redirect de Stripe tras el pago no se vio
        afectado.
- [x] Automatización del push AGPL: `scripts/deploy-frontend.sh` (`bun
      run deploy`) — un solo comando comprueba todo antes de tocar nada
      (rama `main` sin cambios sin commitear, typecheck, pruebas y estado
      del NAS), hace `git push` de `main`, pone el repo del NAS en ese
      mismo commit, reconstruye `frontend`, comprueba la web y purga
      Cloudflare. Así lo publicado en GitHub coincide siempre con lo
      desplegado. (Hasta 2026-12 subía un tar por SSH al VPS.)

### Fase 7.6 — Rediseño visual del modal de compra (2026-07-24)

Petición del usuario con mockup adjunto: modal de compra más ancho, dos
columnas en escritorio (preview grande a la izquierda, opciones a la
derecha), marco realista dinámico al elegir "Enmarcado", vista
frontal/pared, sin botón "Done", una sola columna en móvil. Mantener
intactos tamaños/precios/descuento de segunda ciudad/flujo de compra.

- [x] **Componentes nuevos:** `src/features/checkout/domain/
      frameAssets.ts` (mapa centralizado color→asset, único sitio a
      tocar para cambiar fotos de marco en el futuro),
      `PosterFramePreview.tsx` (preview grande), `FrameColorCard.tsx`
      reescrito (miniatura real en vez de swatch de color plano).
      `PickerModal.tsx` ganó dos props no invasivas para otros
      consumidores: `wide` (modal ancho) y `footer` (slot de footer
      personalizado fuera del body con scroll — ver bug de layout más
      abajo).
- [x] **Marco realista con fotos reales, no CSS:** el usuario aportó
      fotografía real de producto a mitad de la tarea (`marco_madera/
      negro/dorado.png`, render de marco completo con hueco
      transparente + fotos de esquina para el selector + foto de una
      pared para "vista en pared") — sustituyó unas texturas SVG
      placeholder que se habían hecho de partida. El marco se compone
      con `border-image` sobre el `<img>` del póster: `border-image-
      slice: 7% 14% 12% 14%` (asimétrico a propósito — la sombra del
      render real cae más en la base que arriba, medido pixel a pixel
      con un escaneo de canal alfa antes de decidir el valor). Los PNG
      de marco tal cual los entregó el usuario **no tenían transparencia
      real** (fondo blanco liso de 254,254,254 renderizado como si
      fuera hueco) — se generó transparencia real con un script de
      "color-to-alpha" (`scripts` no versionado, uno de usar y tirar en
      el scratchpad de la sesión) antes de poder usarlos con
      `border-image`; sin ese paso el hueco del marco se veía como un
      rectángulo blanco sólido sobre el fondo oscuro de la app.
      Assets finales en `public/assets/frames/*.png` (marco completo,
      alpha real, ~300-500KB tras reescalar a 640px de ancho),
      `public/assets/frame-selectors/*.jpg` (foto de esquina real,
      fondo ya en el mismo azul marino de la marca — no necesitó
      procesado, solo reescalado a 220px/JPEG) y `public/assets/
      mockups/wall.jpg` (foto de salón real para "vista en pared",
      1100px/JPEG).
- [x] **Vista en pared:** ambiente fijo (la foto de salón de arriba)
      con el póster/marco superpuesto en posición y tamaño fijos vía
      CSS absoluto (no hay matching de perspectiva por diseño — el
      usuario aceptó explícitamente que fuera un "ambiente fijo").
- [x] **Bug de layout real (dos capas, ambas necesarias):**
      1. `.picker-modal--wide` no se aplicaba pese a estar en el CSS —
         el ancho ganador seguía siendo el de `.picker-modal` base
         porque la regla wide llegó a existir pero el modal seguía
         viéndose estrecho hasta confirmarlo visualmente con
         Puppeteer; la causa real era la nº 2.
      2. Sin `min-width: 0` en `.buy-modal-preview-col`/`-options-col`
         (hijos de un grid `1fr 1fr`), el tamaño intrínseco del
         `<img>` del thumbnail (grande, sin redimensionar) forzaba el
         ancho de la columna por encima del espacio disponible, y
         `overflow: hidden` del modal recortaba visualmente el póster
         en vez de dejarlo encoger — se veía como si el póster
         estuviera "con zoom" y cortado por los bordes. Confirmado con
         capturas de Puppeteer antes/después en escritorio y móvil
         (390-420px) — no se dio por bueno solo con la revisión visual
         en un tamaño.
- [x] **Footer fuera del área con scroll:** el precio total + botón de
      compra vivían dentro del body scrolleable del modal (igual que
      el resto de pasos). En móvil, con contenido suficiente para
      necesitar scroll, un intento inicial de fijarlo con `position:
      sticky` dentro del body scrolleable **se solapaba visualmente
      encima de los pasos "Presentación"/"Marco"** (un sticky no
      reserva hueco respecto a hermanos ya posicionados en el flujo
      normal, solo se ancla al viewport de scroll) — solución real: el
      nuevo prop `footer` de `PickerModal` saca el precio+CTA del
      `.picker-modal-body` scrolleable a un contenedor hermano fuera
      del scroll, visible siempre sin necesidad de sticky-hacks.
      Verificado en producción real (no solo local): el precio en vivo
      desde `/api/catalog` y el descuento de segunda ciudad (-20%)
      calculan correctamente dentro del nuevo layout.
- [x] Badge "Más vendido" del enmarcado 30x40 (Fase 7) corregido a
      "Recomendado" durante este rediseño — autocorrección: no hay
      datos de ventas reales que respalden "más vendido" (el único
      pedido real de la tienda fue un póster sin marco), "Recomendado"
      es una afirmación editorial defendible.
- [x] Copy del envío: el mockup del usuario decía "Envío gratis a
      partir de 50€" — descartado a propósito por inexacto, el
      checkout no cobra envío aparte en ningún caso (ya incluido en el
      precio, confirmado en el código) — el modal final dice "Envío
      incluido" sin condición.
- [x] Tamaño 70x100 se muestra en el selector pero deshabilitado
      ("Próximamente") — decisión ya tomada en el punto anterior de
      Fase 7 (investigado con `orders:quote` real, pendiente de precio
      final, no forma parte de este rediseño).
- [x] Verificado con Puppeteer en local y luego **en producción real**
      tras desplegar (`https://mapagrama.com/crear`, capturas en
      escritorio 1440px y móvil 400px): los 3 colores de marco
      cambian la preview al instante, vista frontal/pared, precio real
      59,00€ (enmarcado 30x40) y 47,20€ (segunda ciudad -20%)
      calculados correctamente contra el catálogo real.
- [x] **Ronda de corrección post-despliegue (2026-07-24), tras feedback
      real del usuario ("está algo roto"):**
      1. **Fotos de marco con transparencia real:** las 3 fotos
         originales (`marco_madera/negro/dorado.png`) no eran PNG con
         alpha de verdad — el "hueco" era un fondo blanco liso
         (~250,250,250) renderizado a propósito para parecer
         transparente. El color-to-alpha usado para generar
         transparencia real dejaba un halo de ruido visible sobre el
         fondo oscuro de la app (más notable en el marco negro) — eso
         es lo que el usuario vio como "roto". El usuario reexportó los
         3 PNG con canal alfa real (`Format32bppArgb`, alpha=0 de
         verdad en el hueco, confirmado programáticamente) — sustituyen
         a los anteriores sin ningún procesado, solo reescalado a
         640px de ancho.
      2. **Miniaturas del selector de marco desalineadas:** las 3 fotos
         `selector_*.png` (una foto de esquina distinta por color) no
         compartían el mismo encuadre/zoom entre sí — se notaba al
         verlas una junto a otra. Sustituidas por un recorte
         programático de la esquina superior izquierda de los propios
         `marco_*.png` (misma caja de recorte para los 3 colores, mismo
         lienzo 1086×1448) compuesto sobre el navy de `--item-bg` —
         ahora los 3 son pixel-consistentes entre sí por construcción,
         ya no dependen de que las 3 fotos originales se hayan tomado
         igual.
      3. **Bug real en `border-image-slice`:** el valor del lado
         inferior (7%) medía la distancia desde el borde inferior de
         la imagen hasta donde el margen transparente exterior termina,
         no hasta donde empieza el hueco central — con el PNG real
         (que sí tiene ~100px de margen transparente por debajo de la
         madera, cosa que el PNG viejo con color-to-alpha no tenía) ese
         7% caía casi entero dentro del margen vacío, dejando el borde
         inferior del marco visiblemente más fino que los otros tres al
         renderizarse. Corregido a 12% (verificado con un escaneo fino
         del canal alfa: el hueco empieza exactamente a 168px del borde
         inferior sobre 1448px de alto = 11,6%). Los otros tres lados
         no tenían este error — solo el inferior se midió mal la
         primera vez.
      4. **Recorte del texto "Impresión de alta calidad..." en
         resoluciones intermedias (769-1024px de ancho, altura de
         viewport ~950px):** la columna de preview (con `position:
         sticky`) podía ser más alta que el área visible con scroll del
         modal, recortando silenciosamente su última línea de texto sin
         ninguna pista visual de que hiciera falta hacer scroll —
         encontrado con medición real de `getBoundingClientRect()`, no
         solo revisión visual. Dos cambios: el breakpoint de una sola
         columna sube de 768px a 900px (por debajo de 900px todo el
         cuerpo del modal escrolea junto, sin este problema), y la
         altura máxima de la imagen en vista frontal baja de 50vh a
         42vh para dejar más margen en viewports bajos también por
         encima de los 900px.
      5. Como las fotos de marco reemplazan ficheros con el mismo
         nombre bajo `/assets/` (cache `immutable, max-age=1y` en
         Cloudflare — ver [[feedback-cloudflare-immutable-asset-cache]]),
         hizo falta una purga manual del usuario en el dashboard de
         Cloudflare para que la producción sirviera los ficheros
         nuevos — confirmado con `curl -I` (`cf-cache-status`/
         `Last-Modified`) antes y después de la purga. Van ya tres
         veces que este mismo patrón muerde un despliegue.

### Fase 7.7 — Rediseño de la landing con Hallmark (2026-08-07)

Petición del usuario: instalar el skill de diseño
[nutlope/hallmark](https://github.com/nutlope/hallmark) (`npx skills add
nutlope/hallmark`) y usarlo para mejorar la landing, probando primero en
dev antes de tocar producción. El instalador lo dejó en
`.agents/skills/hallmark/` (symlink a `.claude/skills/hallmark`,
project-scoped) — **no versionado**: el usuario decidió explícitamente
dejar fuera del repo público las herramientas del propio skill
(`.agents/`, `.hallmark/`, `AGENTS.md`, `skills-lock.json`, añadidos a
`.gitignore`), es tooling de desarrollo, no parte de la app servida.

- [x] **Escaneo previo (pre-flight) antes de tocar nada:** fuentes
      (Bebas Neue + Instrument Sans + Spline Sans Mono, Google Fonts
      `@import` en `base.css:1`), paleta (hex/rgba en `:root`, no
      OKLCH — navy `#080f18`, dorado `#c9a227`), sin librería de
      animación, sin escala de espaciado formal. Decisión explícita:
      preservar tipografía y la identidad "Midnight Blue" entera — el
      navy y el dorado no se sustituyen por nada nuevo, se convierten a
      OKLCH tal cual (`oklch(16.6% 0.022 253)` y
      `oklch(72.8% 0.138 90)`, calculados con conversión sRGB→OKLab
      real, no aproximados a ojo).
- [x] **Macroestructura: Photographic** (una de las 21 del catálogo de
      Hallmark) — "la imagen manda, el texto es anotación, mira antes
      de leer". Encaja con que el producto en sí es una foto (el
      póster en la pared). El usuario eligió explícitamente la versión
      "pura" del macrostructure frente a una adaptación más
      conservadora, sabiendo que tocaría el CTA del hero (de botón a
      link tipográfico), las cabeceras (sin centrar) y el ritmo de
      secciones.
      - Nav → **N6 Newspaper masthead** (wordmark centrado, línea de
        contexto arriba, doble regla). Footer (`FooterNote.tsx`) **sin
        tocar** — componente compartido con el resto del sitio, fuera
        del alcance de este rediseño.
      - Hero → **H6 Photographic fold**: foto real a sangre completa
        (el mismo mockup ya usado como LCP), texto+CTA superpuestos en
        una esquina en vez de la maquetación anterior a dos columnas.
      - Secciones "Por qué Mapagrama" y "Cómo funciona" pasan de
        tarjetas con icono (el patrón "3-feature row" que el propio
        skill marca como anti-patrón — gate 3) a listas con líneas
        finas divisorias.
      - FAQ y precios: mismo contenido exacto, cabeceras colgantes en
        vez de cajas con borde.
- [x] **Un bug real encontrado con capturas, no a ojo:** la etiqueta
      numerada de las fotos de ejemplo (`02 · Barcelona`) se posicionaba
      en la esquina inferior derecha de toda la figura mockup+póster —
      como el panel del póster (a la derecha) es más estrecho que el
      de la habitación (a la izquierda), la etiqueta acababa tapando el
      propio texto impreso del póster ("BARCELONA" cortado). Arreglado
      moviendo la etiqueta a la esquina inferior **izquierda**, que
      siempre cae sobre la foto de la habitación (fondo más simple, sin
      texto que tapar) — confirmado con capturas antes/después en
      escritorio y móvil.
- [x] **Verificado, no solo revisado a ojo, antes de dar por bueno el
      rediseño:**
      - El texto visible del FAQ coincide carácter a carácter con el
        `FAQPage` JSON-LD (comparación programática de los 5 items, no
        solo lectura visual).
      - Cero errores de consola del navegador.
      - `bun run build` completo (cliente + SSR + pre-renderizado) sin
        fallos — el HTML servido en `/` lleva el hero nuevo de verdad
        (`app-shell.html`, usado por el resto de rutas, confirmado que
        sigue vacío).
      - Sin scroll horizontal a 320px de ancho (el viewport más
        estrecho que exige la disciplina del skill).
      - CTA sticky móvil (`StickyMobileCta.tsx`, sin tocar su lógica)
        sigue activándose correctamente al salir el CTA del hero del
        viewport.
      - Todos los `href`/`trackEvent` de `LandingPage.tsx` intactos —
        solo se tocó la estructura visual, ningún componente hijo
        (`ReviewsSection.tsx`, `EmailCaptureBanner.tsx`,
        `StickyMobileCta.tsx`) se modificó, solo se les dio estilo
        nuevo reutilizando sus clases CSS existentes.
- [x] Aprobado por el usuario en dev (`bun run dev`) antes de comitear.
      Desplegado a producción y verificado con capturas reales contra
      `mapagrama.com` (no solo local) tras el despliegue — mismas
      comprobaciones (badges de foto, hero, FAQ) repetidas contra el
      sitio real.

## Convenciones de trabajo

- Idioma de código/comentarios: español en comentarios, inglés en
  identificadores.
- Commits pequeños y descriptivos. Antes de cambios grandes en el fork,
  rama nueva.
- No tocar la lógica del renderer salvo estilo de atribución — el motor
  ya funciona.
- Todo cambio de producción con pasos de rollback documentados.
