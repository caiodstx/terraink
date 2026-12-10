import { useEffect } from "react";

// Scroll reveal for [data-reveal] elements inside the landing. The hidden
// start state only applies once the root carries .reveal-ready (added
// here, client-side), so the prerendered HTML and no-JS visitors always
// see every section. Each element reveals once and is then unobserved.
export function useReveal(rootRef: React.RefObject<HTMLElement>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return undefined;

    const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const viewportBottom = window.innerHeight;
    // Anything already on screen at mount is marked revealed before the
    // hidden state kicks in, so nothing above the fold flickers.
    for (const el of targets) {
      if (el.getBoundingClientRect().top < viewportBottom) el.classList.add("is-in");
    }
    root.classList.add("reveal-ready");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    for (const el of targets) {
      if (!el.classList.contains("is-in")) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [rootRef]);
}
