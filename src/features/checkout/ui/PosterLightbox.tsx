import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { createPortal } from "react-dom";
import { CloseIcon, MinusIcon, PlusIcon } from "@/shared/ui/Icons";
import { clampView, FIT, zoomAt, type ZoomView } from "../domain/zoom";
import PosterFramePreview, { type PosterFramePreviewProps, type PreviewViewMode } from "./PosterFramePreview";
import PreviewViewToggle from "./PreviewViewToggle";

const TAP_SCALE = 2.5;
// A finger moves a little on every tap.
const TAP_SLOP_PX = 8;

interface PosterLightboxProps extends PosterFramePreviewProps {
  onChangeView: (mode: PreviewViewMode) => void;
  onClose: () => void;
}

type Point = { x: number; y: number };

/** Full-screen preview: tap or wheel to zoom, pinch with two fingers, drag to move. */
export default function PosterLightbox({ onChangeView, onClose, ...preview }: PosterLightboxProps) {
  const [view, setView] = useState<ZoomView>(FIT);
  const stageRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const travelled = useRef(0);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    // Captured, so that Escape closes this and not the purchase window under it.
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      onClose();
    }
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      opener?.focus();
    };
  }, [onClose]);

  function stageSize() {
    const { clientWidth, clientHeight } = stageRef.current!;
    return { width: clientWidth, height: clientHeight };
  }

  function fromCentre(clientX: number, clientY: number): Point {
    const box = stageRef.current!.getBoundingClientRect();
    return { x: clientX - box.left - box.width / 2, y: clientY - box.top - box.height / 2 };
  }

  function handlePointerDown(event: PointerEvent) {
    event.currentTarget.setPointerCapture(event.pointerId);
    if (pointers.current.size === 0) travelled.current = 0;
    pointers.current.set(event.pointerId, fromCentre(event.clientX, event.clientY));
  }

  function handlePointerMove(event: PointerEvent) {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    const now = fromCentre(event.clientX, event.clientY);
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    pointers.current.set(event.pointerId, now);
    travelled.current += Math.hypot(now.x - before.x, now.y - before.y);

    if (other) {
      const spread = Math.hypot(now.x - other.x, now.y - other.y) / Math.hypot(before.x - other.x, before.y - other.y);
      const middle = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
      if (Number.isFinite(spread)) setView((v) => zoomAt(v, v.scale * spread, middle, stageSize()));
    } else {
      setView((v) => clampView({ ...v, x: v.x + now.x - before.x, y: v.y + now.y - before.y }, stageSize()));
    }
  }

  function handlePointerUp(event: PointerEvent) {
    const point = pointers.current.get(event.pointerId);
    pointers.current.delete(event.pointerId);
    if (!point || event.type === "pointercancel" || pointers.current.size > 0) return;
    if (travelled.current < TAP_SLOP_PX) toggleZoom(point);
  }

  function handleWheel(event: WheelEvent) {
    const point = fromCentre(event.clientX, event.clientY);
    const factor = Math.exp(-event.deltaY / 400);
    setView((v) => zoomAt(v, v.scale * factor, point, stageSize()));
  }

  function toggleZoom(point: Point) {
    setView((v) => (v.scale > 1 ? FIT : zoomAt(v, TAP_SCALE, point, stageSize())));
  }

  const isZoomed = view.scale > 1;

  return createPortal(
    <div className="poster-lightbox" role="dialog" aria-modal="true" aria-label="Vista previa en grande">
      <div
        ref={stageRef}
        className={`poster-lightbox-stage${isZoomed ? " is-zoomed" : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
      >
        <div
          className="poster-lightbox-picture"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        >
          <PosterFramePreview {...preview} />
        </div>
      </div>
      <button ref={closeRef} type="button" className="poster-lightbox-button is-close" onClick={onClose} aria-label="Cerrar la vista en grande">
        <CloseIcon aria-hidden="true" />
      </button>
      <div className="poster-lightbox-bar">
        <PreviewViewToggle
          viewMode={preview.viewMode}
          onChange={(mode) => {
            setView(FIT);
            onChangeView(mode);
          }}
        />
        <button
          type="button"
          className="poster-lightbox-button"
          onClick={() => toggleZoom({ x: 0, y: 0 })}
          aria-label={isZoomed ? "Alejar" : "Acercar"}
        >
          {isZoomed ? <MinusIcon aria-hidden="true" /> : <PlusIcon aria-hidden="true" />}
        </button>
      </div>
    </div>,
    document.body,
  );
}
