import type { PosterKind } from "./types";

/** What the purchase opens on: /crear?formato=digital comes from the pages about the file. */
export function initialPosterKind(search: string): PosterKind {
  return new URLSearchParams(search).get("formato") === "digital" ? "digital" : "framed";
}
