import {
  DISPLAY_PALETTE_KEYS,
  type ThemeOption,
  type ThemeColorKey,
} from "../domain/types";

interface ThemeCardProps {
  themeOption: ThemeOption | null;
  onClick?: () => void;
  isSelected?: boolean;
  showFullPalette?: boolean;
}

export default function ThemeCard({
  themeOption,
  onClick,
  isSelected = false,
  showFullPalette = false,
}: ThemeCardProps) {
  if (!themeOption) {
    return null;
  }

  const majorPaletteKeys: ThemeColorKey[] = showFullPalette
    ? DISPLAY_PALETTE_KEYS
    : [
        "ui.text",
        "map.land",
        "map.roads.major",
        "map.roads.minor_high",
        "map.roads.minor_mid",
      ];
  const majorPaletteIndices = majorPaletteKeys
    .map((key) => DISPLAY_PALETTE_KEYS.indexOf(key))
    .filter((index) => index >= 0);
  const palette = (() => {
    if (!Array.isArray(themeOption.palette)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const index of majorPaletteIndices) {
      const color = themeOption.palette[index];
      if (color && !seen.has(color)) {
        seen.add(color);
        result.push(color);
      }
    }
    return result;
  })();
  const className = ["theme-card", isSelected ? "is-selected" : ""]
    .filter(Boolean)
    .join(" ");

  const colorOf = (key: ThemeColorKey) =>
    Array.isArray(themeOption.palette)
      ? themeOption.palette[DISPLAY_PALETTE_KEYS.indexOf(key)]
      : undefined;

  // Compact card (the default list): a tiny "poster" in the style's own
  // colours — land, water and the main roads — so people see the look at a
  // glance instead of reading five flat colour bars.
  if (!showFullPalette) {
    const land = colorOf("map.land") ?? colorOf("ui.bg");
    const water = colorOf("map.water");
    const road = colorOf("map.roads.major") ?? colorOf("ui.text");
    const roadMinor = colorOf("map.roads.minor_high") ?? road;
    return (
      <button
        type="button"
        className={`${className} theme-card--compact`}
        onClick={onClick}
        aria-pressed={isSelected}
        aria-label={themeOption.name}
      >
        <span className="theme-card-mini" aria-hidden="true" style={{ backgroundColor: land }}>
          <span className="theme-card-mini-water" style={{ backgroundColor: water }} />
          <span className="theme-card-mini-road" style={{ backgroundColor: roadMinor }} />
          <span className="theme-card-mini-road theme-card-mini-road--major" style={{ backgroundColor: road }} />
        </span>
        <span className="theme-card-name">{themeOption.name}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className={className}
      onClick={onClick}
      aria-pressed={isSelected}
      aria-label={themeOption.name}
    >
      <div
        className={[
          "theme-card-palette",
          showFullPalette ? "theme-card-palette--full" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-hidden="true"
      >
        {palette.map((color, index) => (
          <span
            key={`${themeOption.id}-${color}-${index}`}
            className="theme-card-swatch"
            style={{ backgroundColor: color }}
            title={color}
          />
        ))}
      </div>
      <span className="theme-card-name-shadow" aria-hidden="true" />
      <p className="theme-card-name">{themeOption.name}</p>
    </button>
  );
}
