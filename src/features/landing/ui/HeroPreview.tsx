import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { trackEvent } from "@/core/analytics";
import { STYLES, styleEditorPath, styleImage } from "@/data/styles";
import { FRAME_TEXTURE_URL } from "@/features/checkout/domain/frameAssets";
import type { FrameColor } from "@/features/checkout/domain/types";
import { exampleAvifSrcSet, HERO_IMAGE_SIZES } from "@/shared/utils/exampleImage";
import SegmentedControl from "./SegmentedControl";

// Background + main-road colour of each featured theme (from
// src/data/themes.json), drawn as a two-tone swatch.
export const STYLE_SWATCH: Record<string, [string, string]> = {
  realistic: ["#F5F1E7", "#6FB4DD"],
  midnight_blue: ["#0A1628", "#C99C37"],
  terracotta: ["#F5EDE4", "#A0522D"],
  carrara: ["#F4F1EA", "#3A3631"],
  noir: ["#000000", "#E8E8E8"],
  forest: ["#F0F4F0", "#3A5E4D"],
  ocean: ["#F0F8FA", "#14536A"],
  sunset: ["#FDF5F0", "#B84830"],
  blueprint: ["#1A3A5C", "#D8EEFA"],
};

// Gold is left out while Gelato has no stock (mapagrama-api/src/catalog.ts).
type FrameChoice = "none" | Exclude<FrameColor, "gold">;

const FRAME_OPTIONS: { value: FrameChoice; label: string }[] = [
  { value: "none", label: "Sin marco" },
  { value: "natural-wood", label: "Madera" },
  { value: "black", label: "Negro" },
];

const FRAME_CAPTION: Record<FrameChoice, string> = {
  none: "lámina sin marco",
  "natural-wood": "marco de madera natural",
  black: "marco negro",
};

export const DEFAULT_HERO_THEME = "midnight_blue";

// Time each style stays on screen while the hero rotates on its own.
const ROTATE_MS = 9000;

const imageBase = (themeId: string) =>
  `/assets/examples/${styleImage(STYLES.find((s) => s.themeId === themeId) ?? STYLES[0])}`;

// AVIF in three widths (the hero is 290 CSS px at most), WebP for browsers
// without AVIF. scripts/prerender-landing.mjs preloads the default theme
// with this same srcset and sizes.
function HeroSource({ themeId }: { themeId: string }) {
  return <source type="image/avif" srcSet={exampleAvifSrcSet(imageBase(themeId))} sizes={HERO_IMAGE_SIZES} />;
}

const preloaded = new Set<string>();

// Warms the cache on hover/focus so the swatch click swaps at once. A hidden
// <picture> (images still load under display:none) lets the browser pick
// the same format and width it will pick for the visible one; new Image()
// can only take one format.
function preload(themeId: string) {
  if (preloaded.has(themeId)) return;
  preloaded.add(themeId);
  const picture = document.createElement("picture");
  picture.hidden = true;
  const source = document.createElement("source");
  source.type = "image/avif";
  source.srcset = exampleAvifSrcSet(imageBase(themeId));
  source.sizes = HERO_IMAGE_SIZES;
  const img = document.createElement("img");
  img.alt = "";
  img.onload = img.onerror = () => picture.remove();
  img.src = `${imageBase(themeId)}.webp`;
  picture.append(source, img);
  document.body.append(picture);
}

// Each featured style on its own city and shape (src/data/styles.ts), shown
// in turn until the visitor picks one, so they can try the product before
// opening the editor. The CTA carries
// the chosen style and shape into /crear (readThemeParam, readShapeParam).
export default function HeroPreview() {
  const [themeId, setThemeId] = useState(DEFAULT_HERO_THEME);
  const [previousThemeId, setPreviousThemeId] = useState<string | null>(null);
  const [loadedThemeId, setLoadedThemeId] = useState(DEFAULT_HERO_THEME);
  const [frame, setFrame] = useState<FrameChoice>("natural-wood");
  // Rotates through the styles until the visitor picks one; hover or focus
  // only pauses it.
  const [autoplay, setAutoplay] = useState(true);
  const [paused, setPaused] = useState(false);
  // No window during prerender (entry-server.tsx); the client renders anew.
  const [reducedMotion] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  const style = STYLES.find((s) => s.themeId === themeId) ?? STYLES[0];
  const nextThemeId = STYLES[(STYLES.indexOf(style) + 1) % STYLES.length].themeId;
  const rotating = autoplay && !reducedMotion;

  function showTheme(next: string) {
    setPreviousThemeId(loadedThemeId);
    setThemeId(next);
  }

  function selectTheme(next: string) {
    setAutoplay(false);
    if (next === themeId) return;
    showTheme(next);
    trackEvent("landing_hero_style", { theme: next });
  }

  useEffect(() => {
    if (rotating) preload(nextThemeId);
  }, [rotating, nextThemeId]);

  const isFramed = frame !== "none";

  return (
    <div
      className="lp-hero-preview"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="lp-hero-stage">
        <div
          className={`lp-hero-frame${isFramed ? " is-framed" : ""}`}
          style={
            isFramed
              ? ({ "--frame-texture": `url(${FRAME_TEXTURE_URL[frame]})` } as React.CSSProperties)
              : undefined
          }
        >
          <div className={`lp-hero-poster${rotating ? " is-rotating" : ""}`}>
            {previousThemeId && previousThemeId !== themeId ? (
              <picture key={`prev-${previousThemeId}`}>
                <HeroSource themeId={previousThemeId} />
                <img
                  className="lp-hero-img is-under"
                  src={`${imageBase(previousThemeId)}.webp`}
                  alt=""
                  aria-hidden="true"
                />
              </picture>
            ) : null}
            <picture key={themeId}>
              <HeroSource themeId={themeId} />
              <img
                className={`lp-hero-img${loadedThemeId === themeId ? " is-loaded" : ""}`}
                src={`${imageBase(themeId)}.webp`}
                width={900}
                height={1200}
                // React 18 doesn't know fetchPriority; pass the raw attribute.
                {...{ fetchpriority: "high" }}
                alt={`Póster de mapa de ${style.city.name} en estilo ${style.name}`}
                onLoad={() => {
                  setLoadedThemeId(themeId);
                }}
              />
            </picture>
          </div>
        </div>
      </div>

      <div className="lp-hero-controls">
        <div className="lp-hero-status">
          <p className="lp-hero-caption" aria-live={autoplay ? "off" : "polite"}>
            {style.city.name} en {style.name}, {FRAME_CAPTION[frame]}
          </p>
          {/* WCAG 2.2.2: anything that moves on its own for more than 5 s
              needs a visible way to stop it. Hidden under reduced motion,
              where it never moves (landing.css). */}
          <div className="lp-hero-timer">
            <button
              type="button"
              className="lp-hero-play"
              aria-label={autoplay ? "Pausar" : "Reproducir"}
              title={autoplay ? "Pausar" : "Reproducir"}
              onClick={() => setAutoplay(!autoplay)}
            >
              <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                {autoplay ? (
                  <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" />
                ) : (
                  <path d="M3 1.2v9.6L10.6 6z" />
                )}
              </svg>
            </button>
            {/* The fill is the timer: its animation's end moves to the next
                style, so pausing it pauses both and play resumes where it
                was. It starts once the current image has loaded, so each
                style gets its full time. */}
            <span className="lp-hero-progress" aria-hidden="true">
              {!reducedMotion && loadedThemeId === themeId ? (
                <span
                  key={themeId}
                  className="lp-hero-progress-fill"
                  style={{
                    animationDuration: `${ROTATE_MS}ms`,
                    animationPlayState: paused || !autoplay ? "paused" : "running",
                  }}
                  onAnimationEnd={() => showTheme(nextThemeId)}
                />
              ) : null}
            </span>
          </div>
        </div>

        <div className="lp-swatches" role="group" aria-label="Estilo del mapa">
          {STYLES.map(({ themeId: id, name }) => {
            const [bg, accent] = STYLE_SWATCH[id] ?? ["#ccc", "#333"];
            return (
              <button
                key={id}
                type="button"
                className="lp-swatch"
                aria-pressed={id === themeId}
                aria-label={name}
                title={name}
                onPointerEnter={() => preload(id)}
                onFocus={() => preload(id)}
                onClick={() => selectTheme(id)}
                style={{ "--sw-bg": bg, "--sw-accent": accent } as React.CSSProperties}
              />
            );
          })}
        </div>

        <SegmentedControl
          label="Marco"
          options={FRAME_OPTIONS}
          value={frame}
          onChange={(next) => {
            setFrame(next);
            trackEvent("landing_hero_frame", { frame: next });
          }}
          className="lp-segmented--small"
        />

        <Link
          to={styleEditorPath(style)}
          className="lp-link"
          onClick={() => trackEvent("landing_hero_style_cta", { theme: themeId })}
        >
          Empezar con {style.name}
        </Link>
      </div>
    </div>
  );
}
