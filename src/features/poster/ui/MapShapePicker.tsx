import { mapShapeMaskPath, type MapShape } from "../domain/mapShape";

const SHAPES: { id: MapShape; label: string }[] = [
  { id: "full", label: "Completo" },
  { id: "circle", label: "Círculo" },
  { id: "frame", label: "Recuadro" },
];

interface MapShapePickerProps {
  selected: MapShape;
  onSelect: (shape: MapShape) => void;
}

export default function MapShapePicker({ selected, onSelect }: MapShapePickerProps) {
  return (
    <div className="map-shape-list" role="group" aria-label="Forma del mapa">
      {SHAPES.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          className={`layout-card map-shape-card${id === selected ? " is-selected" : ""}`}
          aria-pressed={id === selected}
          onClick={() => onSelect(id)}
        >
          <span className="layout-card-name">{label}</span>
          <svg className="map-shape-symbol" viewBox="0 0 30 40" aria-hidden="true">
            <rect className="map-shape-symbol-map" width="30" height="40" />
            <path
              className="map-shape-symbol-paper"
              d={mapShapeMaskPath(id, 30, 40) ?? ""}
              fillRule="evenodd"
            />
            <path className="map-shape-symbol-text" d="M9 34H21M11.5 36.5H18.5" />
          </svg>
        </button>
      ))}
    </div>
  );
}
