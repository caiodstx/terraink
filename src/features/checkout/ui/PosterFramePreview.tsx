import type { CSSProperties } from "react";
import { FRAME_PROFILE, posterInRoom, ROOM } from "../domain/posterPreview";
import type { FrameColor, PosterKind } from "../domain/types";

export type PreviewViewMode = "front" | "wall";

export interface PosterFramePreviewProps {
  thumbnailUrl: string | null;
  kind: PosterKind;
  frameColor: FrameColor;
  viewMode: PreviewViewMode;
  /** Size of the poster in centimetres. */
  size: { width: number; height: number };
}

/**
 * The customer's design, framed or not, on its own or hanging in the room.
 * Fills its container, so the purchase window and the full-screen view
 * share it. Everything is sized from the poster's real centimetres.
 */
export default function PosterFramePreview({
  thumbnailUrl,
  kind,
  frameColor,
  viewMode,
  size,
}: PosterFramePreviewProps) {
  const frame = kind === "framed" ? FRAME_PROFILE[frameColor] : null;
  const inRoom = viewMode === "wall";

  const poster = (
    <div
      className={`mockup-poster${frame ? " is-framed" : ""}`}
      style={
        {
          "--ratio": size.width / size.height,
          ...(frame
            ? {
                "--frame-image": `url(${frame.image})`,
                "--frame-slice": frame.bandPx,
                "--frame-width": frame.bandCm / size.width,
                "--frame-color": frame.color,
              }
            : {}),
          ...(inRoom ? posterInRoom(ROOM, size) : {}),
        } as CSSProperties
      }
    >
      {thumbnailUrl ? (
        <img src={thumbnailUrl} alt="Tu diseño" draggable={false} />
      ) : (
        <span className="mockup-loading">Generando vista previa…</span>
      )}
      <span className="mockup-poster-edge" aria-hidden="true" />
    </div>
  );

  if (!inRoom) return <div className="mockup-stage">{poster}</div>;
  return (
    <div className="mockup-stage is-wall">
      <div
        className="mockup-room"
        style={
          {
            "--room-ratio": ROOM.width / ROOM.height,
            "--poster-x": ROOM.posterX,
            "--poster-y": ROOM.posterY,
            backgroundImage: `url(${ROOM.image})`,
          } as CSSProperties
        }
      >
        {poster}
      </div>
      <span className="mockup-note">Tamaño aproximado</span>
    </div>
  );
}
