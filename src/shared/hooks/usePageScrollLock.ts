import { useEffect } from "react";

/**
 * Keeps the page still behind a modal or a sheet. Without it, a finger on a
 * part that doesn't scroll (a header, the buy button) moves the page instead.
 */
export function usePageScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return undefined;

    const elements = [document.documentElement, document.body];
    const previous = elements.map(({ style }) => [style.overflow, style.overscrollBehavior]);
    for (const { style } of elements) {
      style.overflow = "hidden";
      style.overscrollBehavior = "none";
    }

    return () => {
      elements.forEach(({ style }, index) => {
        [style.overflow, style.overscrollBehavior] = previous[index];
      });
    };
  }, [locked]);
}
