import type { PreviewViewMode } from "./PosterFramePreview";

const VIEWS: { mode: PreviewViewMode; label: string }[] = [
  { mode: "front", label: "De cerca" },
  { mode: "wall", label: "En la pared" },
];

interface PreviewViewToggleProps {
  viewMode: PreviewViewMode;
  onChange: (mode: PreviewViewMode) => void;
}

export default function PreviewViewToggle({ viewMode, onChange }: PreviewViewToggleProps) {
  return (
    <div className="buy-modal-view-toggle" role="group" aria-label="Modo de vista previa">
      {VIEWS.map(({ mode, label }) => (
        <button
          key={mode}
          type="button"
          className={viewMode === mode ? "is-selected" : ""}
          onClick={() => onChange(mode)}
          aria-pressed={viewMode === mode}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
