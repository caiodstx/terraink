# Caché de HTML en Cloudflare

La web corre en el NAS, detrás de un Cloudflare Tunnel. Toda petición que
llega al NAS suma latencia (TTFB), y si el NAS se reinicia la web cae. La
landing (`/`) y las páginas SEO (`/mapa/*`, `/estilo/*`, `/regalo-*`,
`/envios-y-devoluciones/`) son iguales para todos los visitantes, así que
Cloudflare las sirve desde su caché.

Esto tiene tres piezas:

1. **Cabeceras de origen** (`nginx.conf`, ya en el repo):
   `Cloudflare-CDN-Cache-Control` le dice a Cloudflare cuánto guardar cada
   página. Cloudflare la quita antes de responder al navegador, que sigue con
   su propio `Cache-Control`, más corto.

   | Ruta | En Cloudflare | En el navegador |
   |---|---|---|
   | `/` | 1 h | `no-cache` (siempre revalida) |
   | páginas SEO | 1 día | 1 h |

   En los dos casos, `stale-while-revalidate=86400` (al caducar responde con
   la copia guardada y la renueva en segundo plano) y
   `stale-if-error=604800` (si el origen falla, sigue sirviendo la última
   copia hasta 7 días).

2. **Una Cache Rule** en el panel de Cloudflare (abajo). Sin ella no pasa
   nada: Cloudflare nunca guarda HTML por defecto, mande lo que mande el
   origen.

3. **Purga en cada despliegue**: `scripts/purge-cloudflare-cache.sh`.

## 1. Cache Rule «HTML en el borde»

Panel de Cloudflare → mapagrama.com → **Caching → Cache Rules → Create rule**.

- **Rule name:** `HTML en el borde`
- **If incoming requests match… → Custom filter expression → Edit expression:**

  ```
  (http.host in {"mapagrama.com" "www.mapagrama.com"} and (http.request.uri.path eq "/" or starts_with(http.request.uri.path, "/mapa/") or starts_with(http.request.uri.path, "/estilo/") or starts_with(http.request.uri.path, "/regalo-") or starts_with(http.request.uri.path, "/envios-y-devoluciones/")))
  ```

  Quedan fuera, a propósito: `/crear`, `/pedido/*`, `/opinion`, `/api/*`
  (pagos, webhooks), `/u/*` (analítica), `sitemap.xml` y `robots.txt`.

- **Cache eligibility:** `Eligible for cache`
- **Edge TTL:** `Use cache-control header if present, bypass cache if not`
  (si un día faltara la cabecera, la página no se guarda en vez de
  guardarse con un TTL inventado).
- **Browser TTL:** `Respect origin TTL`
- **Serve stale content while revalidating:** activado.
- **Cache key → Query string:** `Ignore query string`, si el plan lo
  permite. Así `/?utm_source=…` usa la misma copia que `/` en vez de ir al
  NAS por cada variante (las páginas leen la query desde el navegador).

**Deploy** la regla.

## 2. Token para purgar

Panel → icono de perfil → **My Profile → API Tokens → Create Token →
Create Custom Token**:

- **Token name:** `mapagrama purga de caché`
- **Permissions:** `Zone` · `Cache Purge` · `Purge`
- **Zone Resources:** `Include` · `Specific zone` · `mapagrama.com`
- Nada más (sin IP filtering ni TTL, o con los que prefieras).

El **Zone ID** está en la página *Overview* de mapagrama.com, columna
derecha, sección *API*.

Guarda los dos valores en el `.env` del stack del NAS
(`/zettos/pool/1/homelab/stacks/mapagrama/.env`, ya con permisos 0600), que
es de donde los lee el script:

```
CLOUDFLARE_ZONE_ID=…
CLOUDFLARE_API_TOKEN=…
```

## 3. Despliegue

`bun run deploy` ya purga al terminar. A mano, en el NAS, después de
`docker compose up -d frontend …` y de comprobar que la web responde:

```sh
cd <repo de producción>
scripts/purge-cloudflare-cache.sh --dry-run   # opcional: ver qué URL purga
scripts/purge-cloudflare-cache.sh             # todas las páginas del sitemap, en los dos hosts
```

`--all` purga la zona entera (también imágenes y bundles). Úsalo una vez
tras activar la regla: el borde guarda todavía copias antiguas de algunos
archivos de nombre fijo (`/assets/seo-landing.css`, `/assets/examples/*`)
con la cabecera `immutable` de una configuración anterior.

## Comprobar que funciona

```sh
curl -sI https://mapagrama.com/mapa/madrid/ | grep -iE "cf-cache-status|^age|cache-control"
```

- Primera petición tras purgar: `cf-cache-status: MISS`; las siguientes:
  `HIT`, con `age` creciendo.
- La respuesta **no** debe mostrar `Cloudflare-CDN-Cache-Control` (Cloudflare
  la consume) y sí `Cache-Control: public, max-age=3600, must-revalidate`.
- `/crear` y `/api/...` deben seguir con `DYNAMIC`.

Mientras una copia esté vigente (1 h la landing, 1 día las páginas SEO),
Cloudflare la sirve aunque el NAS esté apagado: no le pregunta al origen.

**Pendiente de verificar:** pasado ese plazo, si `stale-if-error` cubre también la caída del
túnel (NAS apagado o `cloudflared` parado). Ese error lo genera Cloudflare
(530/1033), no el origen, y no está garantizado que sirva la copia
caducada. Se comprueba parando `cloudflared` unos segundos y pidiendo una
página que ya esté en caché.
