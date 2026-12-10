# syntax=docker/dockerfile:1

FROM oven/bun:1-alpine AS build
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run build

FROM nginx:1.29-alpine AS runtime
RUN apk upgrade --no-cache
WORKDIR /usr/share/nginx/html

# nginx.conf is a template: the image's entrypoint substitutes the env vars
# below into it at start-up. Empty defaults = no analytics tag injected.
ENV UMAMI_WEBSITE_ID=""     UMAMI_SCRIPT_URL=""
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist ./

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
