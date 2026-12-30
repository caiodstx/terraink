# CLAUDE.md: web de Mapagrama

Tienda de pósters de mapas personalizados. Fork de [terraink](https://github.com/yousifamanuel/terraink) con
React 18, TypeScript, Vite y MapLibre GL. Se usa Bun. Los mapas son de OpenFreeMap, sin clave.

La API de pedidos es un servicio aparte y privado, y solo se habla con ella por HTTP.

## Comandos

- `bun run dev`, `bun run build`, `bun run typecheck`, `bun test`.
- `bun run seo:cities` genera las páginas de ciudades. `bun run render:cities`, sus pósters.
- `bun run deploy` publica `main`. Las variables que necesita están en la cabecera de `scripts/deploy-frontend.sh`.

## Dónde está cada cosa

- `src/core/config.ts`: tamaños, zoom y valores por defecto.
- `src/features/<nombre>/{domain,application,infrastructure,ui}`: una carpeta por función.
- `src/features/map/infrastructure/maplibreStyle.ts`: origen y estilo del mapa.
- `src/features/poster/infrastructure/renderer/`: dibujo del póster. `typography.ts` lleva los textos y la atribución.
- `src/features/export/`: exportación a PNG y SVG.
- `docs/cloudflare-cache.md`: caché del HTML. `deploy/analytics/README.md`: analítica.

## Legal: no negociable

1. **AGPL-3.0:** el código que está en producción tiene que estar publicado en este repositorio.
2. **Marca Terraink:** no se usa en la web, los metadatos, los archivos exportados ni el marketing (`TRADEMARK.md`).
3. **Atribución de OpenStreetMap:** obligatoria y legible en el póster. Se puede cambiar su estilo, no quitarla.

## Reglas

- Este repositorio es público: ni direcciones, ni usuarios, ni claves, ni costes.
- `/crear?diseno=<id>` lo puede escribir cualquiera. `savedDesign.ts` limpia iconos y colores antes de usarlos: no
  quitar esa limpieza.
- No tocar el motor de dibujo, salvo el estilo de la atribución.
- Comentarios en español e identificadores en inglés. Commits pequeños y ramas para los cambios grandes.
- Todo cambio en producción lleva escrito cómo se deshace.
