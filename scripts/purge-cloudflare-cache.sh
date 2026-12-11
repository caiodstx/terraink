#!/usr/bin/env bash
# Purges Cloudflare's edge copy of every HTML page after a deploy.
#
# Since the "HTML en el borde" Cache Rule (docs/cloudflare-cache.md), the
# landing and the SEO pages are served from Cloudflare's cache, not from the
# NAS. Without this purge a deploy would only show up when those copies
# expire (1 h for "/", 1 day for the rest).
#
# Usage, on the NAS, right after `docker compose up -d frontend`:
#   scripts/purge-cloudflare-cache.sh            # every page in the sitemap
#   scripts/purge-cloudflare-cache.sh --all      # the whole zone (assets too)
#   scripts/purge-cloudflare-cache.sh --dry-run  # list the URLs, purge nothing
#
# Needs CLOUDFLARE_ZONE_ID and CLOUDFLARE_API_TOKEN (a token with only the
# "Zone > Cache Purge > Purge" permission on mapagrama.com). They are read
# from the environment or, failing that, from the stack's .env file
# (MAPAGRAMA_STACK_ENV, default below), which is already private (0600).
set -euo pipefail

SITE="https://mapagrama.com"
HOSTS=("mapagrama.com" "www.mapagrama.com")
STACK_ENV="${MAPAGRAMA_STACK_ENV:-/zettos/pool/1/homelab/stacks/mapagrama/.env}"
# Cloudflare's limit for purge-by-URL on the Free plan.
BATCH=30
DRY_RUN=0
[[ "${1:-}" == "--dry-run" ]] && DRY_RUN=1

if [[ -z "${CLOUDFLARE_ZONE_ID:-}" || -z "${CLOUDFLARE_API_TOKEN:-}" ]] && [[ -r "$STACK_ENV" ]]; then
  # Only these two keys: don't source the whole file into this shell.
  CLOUDFLARE_ZONE_ID="${CLOUDFLARE_ZONE_ID:-$(sed -n 's/^CLOUDFLARE_ZONE_ID=//p' "$STACK_ENV" | tr -d '"'"'"'\r')}"
  CLOUDFLARE_API_TOKEN="${CLOUDFLARE_API_TOKEN:-$(sed -n 's/^CLOUDFLARE_API_TOKEN=//p' "$STACK_ENV" | tr -d '"'"'"'\r')}"
fi
if (( ! DRY_RUN )); then
  : "${CLOUDFLARE_ZONE_ID:?Falta CLOUDFLARE_ZONE_ID (entorno o $STACK_ENV)}"
  : "${CLOUDFLARE_API_TOKEN:?Falta CLOUDFLARE_API_TOKEN (entorno o $STACK_ENV)}"
fi

purge() {
  local body="$1" response
  response="$(curl -sS -X POST \
    "https://api.cloudflare.com/client/v4/zones/${CLOUDFLARE_ZONE_ID}/purge_cache" \
    -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
    -H "Content-Type: application/json" \
    --data "$body")"
  if ! grep -q '"success":[[:space:]]*true' <<<"$response"; then
    echo "Cloudflare rechazó la purga: $response" >&2
    exit 1
  fi
}

if [[ "${1:-}" == "--all" ]]; then
  purge '{"purge_everything":true}'
  echo "Purgada toda la zona."
  exit 0
fi

# Page paths from the live sitemap (served from the origin, it is not in
# the HTML cache rule), plus "/" written with its slash, which is how
# Cloudflare keys the landing.
mapfile -t paths < <(
  {
    echo "/"
    curl -fsS "$SITE/sitemap.xml" | grep -o '<loc>[^<]*</loc>' |
      sed -e 's#</\{0,1\}loc>##g' -e "s#^$SITE##"
  } | sed 's#^$#/#' | sort -u
)
if (( ${#paths[@]} < 2 )); then
  echo "El sitemap no ha devuelto páginas; no se purga nada." >&2
  exit 1
fi

urls=()
for host in "${HOSTS[@]}"; do
  for path in "${paths[@]}"; do
    urls+=("https://${host}${path}")
  done
done

if (( DRY_RUN )); then
  printf '%s\n' "${urls[@]}"
  echo "(dry-run) ${#urls[@]} URL, $(( (${#urls[@]} + BATCH - 1) / BATCH )) llamadas a la API."
  exit 0
fi

for ((i = 0; i < ${#urls[@]}; i += BATCH)); do
  chunk=("${urls[@]:i:BATCH}")
  json="$(printf '"%s",' "${chunk[@]}")"
  purge "{\"files\":[${json%,}]}"
done
echo "Purgadas ${#urls[@]} URL (${#paths[@]} páginas × ${#HOSTS[@]} hosts)."
