# Formas de mapa y estilo Realista: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Elegir la forma del mapa (completo, círculo, recuadro) con cualquier estilo, y un estilo nuevo «Realista».

**Architecture:** Una función pura da el hueco de cada forma y un trazado SVG que usan tanto la vista previa (`<path>`) como el lienzo (`Path2D`). El mapa vivo se centra en el hueco con el `padding` de MapLibre; la exportación lee el centro del póster en vez del centro del mapa. El estilo colorea `landcover` por clase solo si el tema lo pide.

**Tech Stack:** React 18, TypeScript, MapLibre GL 5, bun test. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-20-formas-y-realista-design.md`

## Global Constraints

- `full` por defecto y sin cambios visibles en los estilos y diseños actuales.
- Atribución de OSM intacta.
- Textos de la interfaz en español; commits en inglés.

## Review Focus

- Diseño guardado sin `mapShape`: se abre como `full` (Tarea 1).
- Póster 50x70, con otra proporción: la forma no toca el texto ni los bordes (Tarea 1).
- Mapa girado: la ciudad sigue en el centro de la forma también en el archivo (Tarea 2).
- Segunda ciudad: centrada en la forma, no en el póster (Tarea 2).
- Cambiar de forma no debe renombrar la ciudad (Tarea 2, a mano en el navegador).

### Task 1: Forma y recorte

**Files:** Create `src/features/poster/domain/mapShape.ts`, `src/features/poster/ui/MapShapeMask.tsx`, `tests/mapShape.test.ts`. Modify `posterReducer.ts`, `PosterContext.tsx`, `poster/domain/types.ts`, `renderer/{index,layers}.ts`, `layeredSvgExporter.ts`, `PreviewPanel.tsx`, `preview.css`.

**Produces:** `type MapShape = "full" | "circle" | "frame"`; `mapShapeBox(shape, width, height): {x,y,width,height} | null`; `mapShapeMaskPath(shape, width, height): string | null`; `applyShapeMask(ctx, width, height, shape, color)`; `PosterForm.mapShape`; `ExportOptions.mapShape?`.

- [ ] Prueba: en 30x40 y 50x70, `full` da `null`; el círculo es redondo y centrado en horizontal; ambas formas dejan margen y acaban por encima del título.
- [ ] Prueba: un diseño guardado sin `mapShape` se restaura como `full`.
- [ ] Implementar. Círculo: diámetro 0,84 del ancho, centro a 0,42 del alto. Recuadro: margen 0,08 del ancho, base a 0,795 del alto.
- [ ] La máscara va encima de rutas y marcadores y debajo del texto. Con forma no hay difuminados.
- [ ] `bun test`, `tsc`, commit.

### Task 2: La ciudad en el centro de la forma

**Files:** Modify `mapShape.ts`, `MapPreview.tsx`, `PreviewPanel.tsx`, `exportUtils.ts`, `secondCityExporter.ts`, `useExport.ts`, `useCheckout.ts`, `DevExportBridge.tsx`; Test `tests/mapShape.test.ts`.

**Produces:** `mapShapeCenterY(shape, width, height): number` (fracción del alto, 0,5 en `full`); `SecondCityExportParams.mapShape`; `MapPreview` recibe `centerY?: number`.

- [ ] Prueba: con cada forma, `secondCityView` proyecta la ciudad en el centro del hueco.
- [ ] Vista previa: `map.setPadding({ bottom: alto * (1 - 2 * centerY) })`, también al cambiar de tamaño, sin avisar como si el usuario hubiera movido el mapa.
- [ ] `resolveExportRenderParams`: centro = `map.unproject` del centro del contenedor.
- [ ] `bun test`, `tsc`, commit.

### Task 3: Selector

**Files:** Create `src/features/poster/ui/MapShapePicker.tsx`. Modify `MapSettingsSection.tsx`, `SettingsPanel.tsx`, `DesktopNavBar.tsx`, `MobileNavBar.tsx`, `forms.css`.

- [ ] Tres botones con dibujo y `aria-pressed` («Completo», «Círculo», «Recuadro») encima de «Tamaño». La sección pasa a llamarse «Formato».
- [ ] Commit.

### Task 4: Estilo Realista

**Files:** Modify `themes.json`, `theme/domain/types.ts`, `themeRepository.ts`, `maplibreStyle.ts`; Test `tests/realisticTheme.test.ts`.

**Produces:** `ThemeMapColors.landcoverByClass?: Record<string, string>`.

- [ ] Prueba: `realistic` pinta `sand` distinto de la vegetación; el resto de temas conserva el color único de antes.
- [ ] Implementar, commit.

### Task 5: Comprobación real

- [ ] Servidor de desarrollo; Valencia en las tres formas y 30x40 y 50x70; escritorio y móvil; mapa girado; segunda ciudad; archivo final comparado con la vista previa.
- [ ] `bun test`, `tsc`, `build`.
