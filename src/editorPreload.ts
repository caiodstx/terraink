import { TILE_ORIGIN } from "@/features/map/infrastructure/tileOrigin";

// The /crear editor, loaded with React.lazy (App.tsx). The landing starts
// that download when a link to /crear is pointed at, touched or focused,
// a few hundred ms before the click, and opens the connection to the tile
// server too. Not on page load: the editor is ~1 MB of JS, and most
// visitors of the landing never open it.
export const loadEditorRoute = () => import("./EditorRoute");

let started = false;

export function preloadEditorRoute(): void {
  if (started) return;
  started = true;

  const preconnect = document.createElement("link");
  preconnect.rel = "preconnect";
  preconnect.href = TILE_ORIGIN;
  // MapLibre fetches tiles without credentials; a preconnect without
  // crossorigin would open a connection those requests can't use.
  preconnect.crossOrigin = "anonymous";
  document.head.appendChild(preconnect);

  // A failure here is not reported: React.lazy imports it again on
  // navigation and shows the error there.
  loadEditorRoute().catch(() => {});
}

const EDITOR_LINK = 'a[href^="/crear"]';

/** Preloads the editor the first time a link to /crear is pointed at or focused. */
export function preloadEditorOnIntent(root: Document = document): () => void {
  const onIntent = (event: Event) => {
    if (!(event.target instanceof Element) || !event.target.closest(EDITOR_LINK)) return;
    preloadEditorRoute();
    stop();
  };
  const stop = () => {
    root.removeEventListener("pointerover", onIntent);
    root.removeEventListener("focusin", onIntent);
  };
  // pointerover also fires for a touch, just before pointerdown.
  root.addEventListener("pointerover", onIntent, { passive: true });
  root.addEventListener("focusin", onIntent);
  return stop;
}
