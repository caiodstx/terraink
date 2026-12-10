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

## 1. Levantar Umami

```sh
cd deploy/analytics
cp .env.example .env          # y rellena los dos secretos (openssl rand -hex 32)
docker compose up -d
docker compose logs -f umami  # espera a "ready"
```

Umami queda solo en `127.0.0.1:7300` del NAS. No abras puertos en el router.

## 2. Publicarlo con el túnel de Cloudflare

En Zero Trust → Networks → Tunnels → tu túnel → *Public Hostname*:

- Subdominio `stats`, dominio `mapagrama.com`
- Servicio `http://localhost:7300`

Entra en `https://stats.mapagrama.com`. El usuario inicial es `admin` y la
contraseña `umami`. **Cámbiala lo primero.** Si quieres, protege el
dashboard con Cloudflare Access (*Applications → Self-hosted*, ruta
`stats.mapagrama.com`, *excluyendo* `/script.js` y `/api/send`, que tienen
que seguir siendo públicos para que lleguen los datos).

## 3. Conectarlo a la web

1. En Umami: *Settings → Websites → Add website* → `mapagrama.com`. Copia el
   **Website ID**.
2. En el `.env` del `docker-compose.yml` principal de la web:

   ```env
   UMAMI_WEBSITE_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
   UMAMI_SCRIPT_URL=https://stats.mapagrama.com/script.js
   ```
3. `docker compose up -d` en la web. No hace falta reconstruir la imagen:
   nginx inserta la etiqueta de Umami en todo el HTML que sirve (landing,
   `/crear`, páginas de ciudad, regalo y estilo) al arrancar. Sin esas
   variables no inserta nada.

Comprobación: abre la web, mira *Realtime* en Umami.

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

Los datos de Umami son pocos pero no se pueden regenerar. Programa una
tarea diaria en el NAS:

```sh
docker exec mapagrama-umami-db pg_dump -U umami umami | gzip > /ruta/backups/umami-$(date +%F).sql.gz
find /ruta/backups -name 'umami-*.sql.gz' -mtime +30 -delete
```

## 8. Privacidad y textos legales

Umami no usa cookies ni guarda IPs. Calcula un hash con la IP y el
navegador, con una sal que rota cada día. Por eso no hace falta banner de
consentimiento. Aun así, **la política de privacidad debe nombrarlo**:
"Usamos Umami, una herramienta de analítica open source alojada en
nuestros propios servidores, que no utiliza cookies ni almacena datos
personales". Revisa el texto legal antes de activarlo.

## Cuando migres a la VPS

Copia este directorio, restaura el `pg_dump` y cambia el destino del túnel.
Ese es el momento de añadir GlitchTip para los errores con stack trace y,
si la API crece, OpenTelemetry.
