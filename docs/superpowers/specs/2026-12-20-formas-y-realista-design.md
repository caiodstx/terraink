# Formas de mapa y estilo Realista

Aprobado por el usuario el 2026-12-20.

## Qué y por qué

Pósters con el mapa recortado en una forma y el texto debajo, y un estilo
con colores naturales. El usuario espera que conviertan mejor que el mapa a
página completa.

## Qué incluye

- **Forma** (`mapShape`), independiente del estilo: `full` (lo de siempre, por
  defecto), `circle` y `frame` (rectángulo vertical, no cuadrado exacto: enseña
  más mapa).
- **Estilo «Realista»**: agua azul, parques y bosque verdes, playa color arena,
  cultivos en su tono y calles suaves sobre fondo claro.
- El mismo resultado en vista previa, modal de compra, segunda ciudad, PNG a
  300 ppp, PDF y SVG. La ciudad elegida queda en el centro de la forma.

## Qué no incluye

- Estilo de solo edificios: los datos de edificios solo existen de cerca (hay
  en z14, no en z12).
- Imágenes nuevas para la portada y página /estilo/realista.
- Cambios en el bloque de texto, en la dedicatoria o en la atribución de OSM.

## Enfoques

1. **Tapar el mapa con el color de fondo, con un hueco (elegido).** El mapa
   sigue dibujándose a página completa; la exportación por trozos no cambia.
2. Dibujar un mapa más pequeño: obliga a rehacer la exportación a 300 ppp y en
   el papel no se nota la diferencia.

## Restricciones

- La atribución de OSM no se mueve ni se toca (ODbL).
- Los diseños guardados antes de este cambio se abren como `full`.
- Los demás estilos no cambian ni un color.
