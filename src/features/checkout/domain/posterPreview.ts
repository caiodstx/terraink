import type { FrameColor } from "./types";

export interface RoomScene {
  image: string;
  /** Size of the photo, in pixels. */
  width: number;
  height: number;
  /** Centimetres of wall across the photo, worked out from the furniture. */
  widthCm: number;
  /** Where the centre of the poster hangs, 0-1 of the photo. */
  posterX: number;
  posterY: number;
}

// The lamp is taken as 48 cm tall. To change the room: the photo, its size,
// how wide the wall is and where the poster hangs.
export const ROOM: RoomScene = {
  image: "/assets/mockups/wall.jpg",
  width: 1100,
  height: 1375,
  widthCm: 143,
  posterX: 0.54,
  posterY: 0.4,
};

const percent = (value: number) => `${Number((value * 100).toFixed(3))}%`;

/** CSS box of a poster (in cm, without the frame) hanging in the room, at its real size. */
export function posterInRoom(room: RoomScene, poster: { width: number; height: number }) {
  return {
    left: percent(room.posterX),
    top: percent(room.posterY),
    width: percent(poster.width / room.widthCm),
  };
}

export interface FrameProfile {
  /** Photo of the whole frame, cut at its outer edge: no margin around it. */
  image: string;
  /** Thickness of the frame in that photo, inner lip included. */
  bandPx: number;
  /** The same on the real product: Gelato's 12 mm (wood) or 10 mm (aluminium) plus the lip. */
  bandCm: number;
  /** Painted under the photo, whose pieces leave hairline gaps when scaled. */
  color: string;
}

export const FRAME_PROFILE: Record<FrameColor, FrameProfile> = {
  "natural-wood": { image: "/assets/frames/natural-wood-trim.webp", bandPx: 35, bandCm: 1.45, color: "#a97c4e" },
  black: { image: "/assets/frames/black-trim.webp", bandPx: 44, bandCm: 1.35, color: "#262626" },
  gold: { image: "/assets/frames/gold-trim.webp", bandPx: 32, bandCm: 1.2, color: "#b98f48" },
};
