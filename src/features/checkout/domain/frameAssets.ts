import type { FrameColor } from "./types";

// Photos of the empty frames with a transparent margin, for the landing's
// poster. The purchase window uses the trimmed ones in posterPreview.ts.
export const FRAME_TEXTURE_URL: Record<FrameColor, string> = {
  "natural-wood": "/assets/frames/natural-wood.png",
  black: "/assets/frames/black.png",
  white: "/assets/frames/white.png",
};

export const FRAME_COLOR_LABEL: Record<FrameColor, string> = {
  "natural-wood": "Madera natural",
  black: "Negro",
  white: "Blanco",
};
