# Analítica y visibilidad open source (en el NAS)

Qué medir, con qué y cuánto pesa. Pensado para un NAS modesto que también
sirve la web y la API. Todo es open source y nada pone cookies.

## El stack, de más a menos importante

| Pieza | Para qué | Dónde | Coste en el NAS |
|---|---|---|---|
| **Umami** + PostgreSQL | Visitas, páginas, origen del tráfico, embudo de compra, errores JS | NAS (este directorio) | ~200-300 MB RAM, CPU casi nula |
| **Uptime Kuma** | Avisarte si la web o la API se caen | **Fuera del NAS** (ver abajo) | 0 |
| Cloudflare (ya lo tienes) | Caché en el borde y analítica de tráfico bruto | Cloudflare | 0 |
| GlitchTip (opcional, más adelante) | Errores con stack trace, de front y API | Mejor en la futura VPS | ~1 GB RAM: **no ahora** |

**Por qué no OpenTelemetry/Grafana/Prometheus ahora:** son la herramienta
correcta para varios servicios con tráfico serio. Con una web y una API en
un NAS, montar colector + base de series + Grafana se come más RAM que la
propia tienda y no responde a la pregunta que importa hoy: *¿cuánta gente
llega, dónde se queda y cuántos compran?* Eso lo responde Umami. Cuando
migres a la VPS, OpenTelemetry en la API (Hono) es el siguiente paso
natural.

## 0. Desde el 2026-12-15: Umami Cloud

La analítica está en **Umami Cloud** (plan Hobby). El panel se abre en
https://cloud.umami.is. El Umami propio del NAS (apartados 1-3 y 7) queda
como histórico del 10 al 15 de diciembre.

- La web sigue cargando el tracker desde su propio dominio. La etiqueta es
  `<script src="/u/script.js" data-website-id="817cd6af-…" data-host-url="/u">`,
  y el nginx de entrada (`mapagrama-api/nginx/locations.conf`) reenvía
  `/u/script.js` a `cloud.umami.is` y `/u/api/send` a `gateway.umami.is`.
  Así los bloqueadores que filtran `umami.is` no se comen las visitas.
- La IP del visitante viaja en `X-Forwarded-For`, tomada de
  `CF-Connecting-IP`. Sin ella, todas las visitas saldrían con la IP del NAS.
- El servicio `frontend` lleva `UMAMI_WEBSITE_ID`, `UMAMI_SCRIPT_URL=/u/script.js`
  y `UMAMI_HOST_URL=/u`. En el NAS, la plantilla `nginx.conf` se monta desde
  el repo, así que no hace falta reconstruir la imagen para cambiarla.
- Volcado final del Umami propio: `stacks/mapagrama-analytics/final/umami-final-2026-12-15.sql.gz`.

## 1-3. Cómo estaba montado en el NAS (2026-12-10, sustituido)

- Stack `mapagrama-analytics` en `/zettos/pool/1/homelab/stacks/`: el
  `docker-compose.yml` de este directorio adaptado (Umami **3.5.1** fijado,
  PostgreSQL en `./db`, copia diaria con `pg_dump` en `./backups`). Umami se
  une además a la red `mapagrama_default` de la web.
- **Mismo dominio, sin hostname nuevo en Cloudflare:** el nginx de entrada
  (`mapagrama-api/nginx/locations.conf`) publica solo
  `https://mapagrama.com/u/script.js` y `/u/api/send` hacia
  `mapagrama-umami:3000`. El panel no se publica: se abre en la red local o
  por Tailscale en el puerto `7300` del NAS (`http://<IP-del-NAS>:7300`). Como el tracker sale del
  propio dominio, los bloqueadores lo filtran menos.
- La contraseña de `admin` ya no es la de por defecto: está en `admin.txt`
  del stack (permisos 600). Pásala a tu gestor de contraseñas.
- En el `compose.yaml` de la web, el servicio `frontend` lleva:

  ```yaml
  - UMAMI_WEBSITE_ID=<id de la web en Umami>
  - UMAMI_SCRIPT_URL=/u/script.js
  ```

  Para apagar la analítica basta con quitar esas dos líneas y
  `docker compose up -d frontend` (no hace falta reconstruir la imagen).
- `CLIENT_IP_HEADER=cf-connecting-ip`: Umami usa la IP real que pasa
  cloudflared solo para el hash diario anónimo y el país.

## 4. Qué se mide

Las páginas vistas, incluidos los cambios de ruta de la app, las cuenta el
script de Umami. Además, cada `trackEvent()` de la app llega a Umami, y
también a Zaraz mientras lo mantengas:

| Evento | Cuándo |
|---|---|
| `landing_view` | Se ve la landing |
| `sticky_cta_click` | Clic en el CTA fijo de la landing |
| `app_open` | Se abre el editor `/crear` |
| `poster_exported` / `export_failed` | Descarga de la vista previa |
| `buy_modal_opened` | Se abre el modal de compra |
| `frame_upsell_clicked` | Se elige enmarcado |
| `poster_purchase_exported` | Clic en "Finalizar compra" (empieza el pago) |
| `purchase_failed` | Error antes de llegar a Stripe |
| `purchase_completed` | Vuelve de Stripe pagado (`/pedido/gracias`), una vez por sesión |
| `checkout_cancelled` | Vuelve de Stripe sin pagar (`/pedido/cancelado`) |
| `email_capture_*` | Formulario de email |
| `js_error` | Error de JavaScript: mensaje, archivo y ruta (máx. 5 por página, sin datos personales) |

**El embudo que hay que montar** (*Umami → Reports → Funnel*, ventana de 1
día):

1. Página `/` o `/mapa/*` → 2. evento `app_open` → 3. `buy_modal_opened` →
4. `poster_purchase_exported` → 5. `purchase_completed`

El paso en el que más se cae gente es el que hay que atacar primero.

Otros informes útiles:

- *Reports → Goals* con `purchase_completed`.
- *Events → js_error*, para ver si algo se rompe en algún navegador.

## 5. Avisos de caída: Uptime Kuma, **fuera del NAS**

Un monitor en la misma máquina que vigila no puede avisarte de que esa
máquina se ha caído, que es justo el fallo más probable de un NAS
doméstico (corte de luz, reinicio, el túnel cae). Opciones, de mejor a
peor:

- Uptime Kuma en otro equipo que esté siempre encendido: una Raspberry Pi,
  otro PC, o la VPS cuando vuelvas a ella.
  `docker run -d --restart=unless-stopped -p 3001:3001 -v uptime-kuma:/app/data louislam/uptime-kuma:1`
- Si no hay otro equipo: Uptime Kuma en el NAS, pero con un *push monitor*
  externo de respaldo. También sirven las notificaciones de salud del
  túnel en Cloudflare (*Notifications → Tunnel health*), que son gratis.

Monitores recomendados (cada 5 minutos, aviso por Telegram o email):

- `https://mapagrama.com/`: HTTP 200 y que contenga "Mapagrama".
- `https://mapagrama.com/crear`: HTTP 200.
- La API: `GET /api/catalog` devuelve 200 y JSON.
- El certificado: aviso 14 días antes de caducar.

## 6. Caché: que el NAS trabaje lo mínimo

Ya hecho en `nginx.conf` (esta rama):

- `/assets/*-<hash>.js|css` (bundles de Vite): 1 año, `immutable`.
- El resto de `/assets/` (imágenes de ejemplo, `seo-landing.css`, logos):
  1 día + `stale-while-revalidate`. **Antes también era `immutable` 1
  año**, así que un cambio en esos archivos no llegaba nunca a quien ya
  hubiera visitado la web. Después del primer despliegue, haz *Purge
  Everything* en Cloudflare una vez.
- Páginas SEO (`/mapa/`, `/estilo/`, `/regalo-*`, `/envios-y-devoluciones/`):
  1 hora.
- HTML de la landing y la app: `no-cache` (revalida; un despliegue se ve
  al instante).
- Las cabeceras de seguridad ahora también salen en `/assets/`, `/mapa/` y
  `/estilo/`. Antes se perdían ahí.

En Cloudflare (*Caching → Cache Rules*):

1. **Cachear las páginas SEO en el borde:** si el *URI Path* empieza por
   `/mapa/`, `/estilo/` o `/regalo-`, o es igual a
   `/envios-y-devoluciones/` → *Eligible for cache*, *Edge TTL: use cache
   control header*. Por defecto Cloudflare no cachea HTML; con esta regla
   la mayoría de visitas desde Google no llegan al NAS.
2. **No cachear nunca:** `/api/*`, `/crear`, `/pedido/*` → *Bypass cache*.
3. *Speed → Optimization*: Brotli activado. Desactiva *Rocket Loader*,
   porque reordena scripts y puede romper el editor.

## 7. Copias de seguridad

Los datos de Umami son pocos pero no se pueden regenerar. El servicio
`umami-backup` del stack hace un `pg_dump` al día en `./backups`
(`umami-AAAA-MM-DD.sql.gz`, unos KB cada uno). No se borran solas: limpia
de vez en cuando si quieres.

## 8. Privacidad y textos legales

Umami no usa cookies ni guarda IPs. Calcula un hash con la IP y el
navegador, con una sal que rota cada día. Por eso no hace falta banner de
consentimiento. Aun así, **la política de privacidad debe nombrarlo**:
"Usamos Umami, una herramienta de analítica open source alojada en
nuestros propios servidores, que no utiliza cookies ni almacena datos
personales". Hecho: la política de privacidad lo nombra desde el
2026-12-10 (`legal/privacy.md` en R2; la versión anterior está en
`legal/archive/`).

**Actualizada el 2026-12-15 por el paso a Umami Cloud:** nombra a Umami
Cloud y a Umami Software como encargado, con los datos en la UE, y explica
que la IP se recibe pero no se guarda. La versión del 10/12 está en
`legal/archive/privacy-2026-12-10.md`.

## Cuando migres a la VPS

Copia este directorio, restaura el `pg_dump` y cambia el destino del túnel.
Ese es el momento de añadir GlitchTip para los errores con stack trace y,
si la API crece, OpenTelemetry.
