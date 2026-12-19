#!/usr/bin/env bash
# Publishes the main branch: pushes it to GitHub (AGPL-3.0: the source of
# what runs in production must be public), brings the production checkout on
# the NAS to the same commit, rebuilds the `frontend` service there, checks
# the live site and purges Cloudflare's HTML copies.
#
# Run it from your computer, on main: bun run deploy
#
# This repo is public, so where the NAS is comes from the environment:
#   MAPAGRAMA_NAS_SSH      user@host
#   MAPAGRAMA_NAS_SSH_KEY  private key file
#   MAPAGRAMA_NAS_REPO     absolute path of the production checkout of this repo
#   MAPAGRAMA_NAS_STACK    absolute path of the folder whose compose file runs
#                          the site (services `frontend` and `nginx`) and
#                          whose .env has the Cloudflare keys
#
# Nothing changes anywhere until every check has passed.
set -euo pipefail
cd "$(dirname "$0")/.."

SITE="https://mapagrama.com"

: "${MAPAGRAMA_NAS_SSH:?Falta MAPAGRAMA_NAS_SSH (usuario@servidor)}"
: "${MAPAGRAMA_NAS_SSH_KEY:?Falta MAPAGRAMA_NAS_SSH_KEY (fichero de la clave privada)}"
: "${MAPAGRAMA_NAS_REPO:?Falta MAPAGRAMA_NAS_REPO (ruta del repo de producción en el NAS)}"
: "${MAPAGRAMA_NAS_STACK:?Falta MAPAGRAMA_NAS_STACK (ruta en el NAS de la carpeta con el compose de la web)}"

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

# Git Bash on Windows rewrites /paths when it starts a program such as bun.
for path in "$MAPAGRAMA_NAS_REPO" "$MAPAGRAMA_NAS_STACK"; do
  [[ "$path" == /* ]] || fail "«$path» no es una ruta absoluta del NAS. En Git Bash, lanza «bash scripts/deploy-frontend.sh» en vez de «bun run deploy»."
done

# Runs the bash code of its standard input on the NAS, with the repo, the
# stack and its own arguments as $1, $2, $3…
on_nas() {
  ssh -i "$MAPAGRAMA_NAS_SSH_KEY" -o BatchMode=yes -o ConnectTimeout=10 "$MAPAGRAMA_NAS_SSH" \
    "$(printf '%q ' bash -s -- "$MAPAGRAMA_NAS_REPO" "$MAPAGRAMA_NAS_STACK" "$@")"
}

echo "== comprobaciones en este equipo =="
[[ -r "$MAPAGRAMA_NAS_SSH_KEY" ]] || fail "No se puede leer la clave $MAPAGRAMA_NAS_SSH_KEY"
[[ "$(git branch --show-current)" == "main" ]] || fail "Publica desde main: es la rama que queda pública en GitHub."
[[ "$(git remote get-url origin)" == *github.com* ]] || fail "El remoto origin no es GitHub: el código publicado tiene que quedar allí."
# The build and the tests rewrite the generated pages of public/: not a change of yours.
pending="$(git status --porcelain -- . ':!public/mapa' ':!public/estilo' ':!public/regalo-*' \
  ':!public/envios-y-devoluciones' ':!public/sitemap.xml')"
[[ -z "$pending" ]] || fail "Hay cambios sin commit:"$'\n'"$pending"
bun run typecheck
bun test

echo "== comprobaciones en el NAS =="
nas_head="$(on_nas <<'REMOTE'
set -euo pipefail
repo="$1" stack="$2"
fail() { echo "ERROR (NAS): $*" >&2; exit 1; }

cd "$repo" || fail "no existe el repo de producción $repo"
[[ "$(git branch --show-current)" == "main" ]] || fail "el repo de producción no está en main"
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || fail "el repo de producción tiene cambios sin commit"
git ls-remote --exit-code origin main >/dev/null || fail "el repo de producción no llega a su remoto origin"

cd "$stack" || fail "no existe la carpeta del stack $stack"
docker info >/dev/null 2>&1 || fail "este usuario no puede usar docker"
services="$(docker compose config --services)"
for service in frontend nginx; do
  grep -qx "$service" <<<"$services" || fail "el compose de $stack no tiene el servicio $service"
  # Empty when the site runs from another folder's compose file.
  [[ -n "$(docker compose ps -q "$service")" ]] || fail "$service no está en marcha desde $stack: ¿es la carpeta correcta?"
done
context="$(docker compose config frontend | sed -n 's/^ *context: //p')"
[[ -n "$context" && "$(realpath "$context")" == "$(realpath "$repo")" ]] ||
  fail "frontend se construye desde «$context», no desde $repo"
for key in CLOUDFLARE_ZONE_ID CLOUDFLARE_API_TOKEN; do
  grep -q "^$key=." .env || fail "falta $key en $stack/.env (docs/cloudflare-cache.md)"
done

git -C "$repo" rev-parse HEAD
REMOTE
)"
git merge-base --is-ancestor "$nas_head" HEAD ||
  fail "El NAS tiene un commit que no está en tu main ($nas_head). Tráelo antes de publicar."

commit="$(git rev-parse HEAD)"
echo "== subiendo main a GitHub ($commit) =="
git push origin main

echo "== construyendo y arrancando en el NAS =="
bundle="$(on_nas "$commit" <<'REMOTE'
set -euo pipefail
repo="$1" stack="$2" commit="$3"
# Only the last line goes to standard output. Braces: bash reads it all
# before starting, so no command can swallow the rest of the script.
{
  git -C "$repo" fetch origin main >&2
  git -C "$repo" merge --ff-only "$commit" >&2

  cd "$stack"
  docker tag "$(docker inspect -f '{{.Image}}' "$(docker compose ps -q frontend)")" mapagrama-frontend:anterior
  docker compose build frontend >&2
  docker compose up -d --no-deps frontend >&2
  # nginx keeps the address of the old container until it reloads.
  docker compose exec -T nginx nginx -s reload >&2

  docker compose exec -T frontend cat /usr/share/nginx/html/app-shell.html |
    grep -o 'assets/index-[^"]*\.js' | sort -u | tail -n 1
  exit
}
REMOTE
)"

rollback="Para volver a la versión anterior, en el NAS y desde $MAPAGRAMA_NAS_STACK:
  docker tag mapagrama-frontend:anterior \"\$(docker inspect -f '{{.Config.Image}}' \"\$(docker compose ps -q frontend)\")\"
  docker compose up -d --no-deps frontend && docker compose exec nginx nginx -s reload
Después, git revert en main y publica otra vez, para que el código coincida."

echo "== comprobando $SITE =="
# /crear is never cached, so this goes through Cloudflare to the new container.
live=0
for _ in {1..10}; do
  html="$(curl -fsS --max-time 15 "$SITE/crear" || true)"
  if [[ -n "$bundle" && "$html" == *"$bundle"* ]]; then
    live=1
    break
  fi
  sleep 3
done
((live)) || fail "La web no sirve la versión nueva."$'\n'"$rollback"
curl -fsS --max-time 15 -o /dev/null "$SITE/api/catalog" || fail "La API no responde."$'\n'"$rollback"

echo "== purgando la caché de Cloudflare =="
on_nas <<'REMOTE' || fail "La web nueva está en marcha, pero la purga ha fallado: repite scripts/purge-cloudflare-cache.sh en el NAS."
MAPAGRAMA_STACK_ENV="$2/.env" bash "$1/scripts/purge-cloudflare-cache.sh"
REMOTE

echo "== publicado: $commit =="
echo "$rollback"
