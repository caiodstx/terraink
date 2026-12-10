import { useEffect, useLayoutEffect, useRef, useState } from "react";

// useLayoutEffect warns under renderToStaticMarkup (the landing is
// prerendered); measuring only matters in the browser anyway.
const useIsoLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}

// Segmented control with a sliding indicator: one absolutely positioned
// element moved with transform (never left/width transitions), measured
// from the active button. The first measurement is applied with the
// transition disabled so the indicator doesn't fly in from x=0 on mount.
export default function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className = "",
}: SegmentedControlProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ x: number; w: number } | null>(null);
  const [animated, setAnimated] = useState(false);

  useIsoLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;

    const measure = () => {
      const active = track.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      if (!active) return;
      setIndicator({ x: active.offsetLeft, w: active.offsetWidth });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [value, options.length]);

  useIsoLayoutEffect(() => {
    if (!indicator || animated) return undefined;
    const frame = requestAnimationFrame(() => setAnimated(true));
    return () => cancelAnimationFrame(frame);
  }, [indicator, animated]);

  return (
    <div
      ref={trackRef}
      className={`lp-segmented ${className}`.trim()}
      role="group"
      aria-label={label}
    >
      {indicator ? (
        <span
          aria-hidden="true"
          className={`lp-segmented-indicator${animated ? " is-animated" : ""}`}
          // Fixed 100px box scaled to the active option's width: position
          // and size both change through transform only.
          style={{
            transform: `translateX(${indicator.x}px) scaleX(${indicator.w / 100})`,
          }}
        />
      ) : null}
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="lp-segmented-option"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
