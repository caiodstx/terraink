import type { FrameColor } from "../domain/types";
import { FRAME_COLOR_LABEL } from "../domain/frameAssets";
import { FRAME_PROFILE } from "../domain/posterPreview";

interface FrameColorCardProps {
  frameColor: FrameColor;
  isSelected: boolean;
  soldOut?: boolean;
  onClick: () => void;
}

export default function FrameColorCard({
  frameColor,
  isSelected,
  soldOut = false,
  onClick,
}: FrameColorCardProps) {
  const className = ["buy-modal-frame-card", isSelected ? "is-selected" : "", soldOut ? "is-sold-out" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      className={className}
      onClick={onClick}
      aria-pressed={isSelected}
      aria-label={soldOut ? `${FRAME_COLOR_LABEL[frameColor]}, agotado` : FRAME_COLOR_LABEL[frameColor]}
    >
      <span
        className="buy-modal-frame-card-swatch"
        aria-hidden="true"
        style={{
          backgroundImage: `url(${FRAME_PROFILE[frameColor].image})`,
        }}
      />
      <span className="buy-modal-frame-card-name">{FRAME_COLOR_LABEL[frameColor]}</span>
      {soldOut ? <span className="buy-modal-frame-card-tag">Agotado</span> : null}
    </button>
  );
}
