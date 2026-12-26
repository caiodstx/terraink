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
  /** Height kept in the middle when the photo is cropped: a bit under the poster, to show the furniture. */
  viewY: number;
}

// Cropped from a picture where the wall, floor to ceiling, is taken as 2.5 m
// tall; that makes the sideboard 1.5 m wide. The 50x70 hangs 15 cm above it.
export const ROOM: RoomScene = {
  image: "/assets/mockups/room.webp",
  width: 1311,
  height: 1639,
  widthCm: 175,
  posterX: 0.529,
  posterY: 0.534,
  viewY: 0.585,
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
  /** The same on the real product: Gelato's 12 mm plus the lip. */
  bandCm: number;
  /** Painted under the photo, whose pieces leave hairline gaps when scaled. */
  color: string;
}

export const FRAME_PROFILE: Record<FrameColor, FrameProfile> = {
  "natural-wood": { image: "/assets/frames/natural-wood-trim.webp", bandPx: 35, bandCm: 1.45, color: "#a97c4e" },
  black: { image: "/assets/frames/black-trim.webp", bandPx: 44, bandCm: 1.45, color: "#262626" },
  // Gelato has no photo we can use: this is the natural one, lightened.
  white: { image: "/assets/frames/white-trim.webp", bandPx: 35, bandCm: 1.45, color: "#ebe8e2" },
};
