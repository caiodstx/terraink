import type { MarkerProjectionInput } from "@/features/markers/domain/types";
import { TILE_SIZE_PX } from "@/core/config";

function latLonToWorld(lat: number, lon: number, zoom: number) {
  const worldSize = TILE_SIZE_PX * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);

  return {
    x: ((lon + 180) / 360) * worldSize,
    y:
      (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * worldSize,
    worldSize,
  };
}

export function projectMarkerToCanvas(
  lat: number,
  lon: number,
  input: MarkerProjectionInput,
) {
  const center = latLonToWorld(input.centerLat, input.centerLon, input.zoom);
  const point = latLonToWorld(lat, lon, input.zoom);

  let dx = point.x - center.x;
  const dy = point.y - center.y;
  const halfWorld = point.worldSize / 2;

  if (dx > halfWorld) dx -= point.worldSize;
  if (dx < -halfWorld) dx += point.worldSize;

  const angle = (-input.bearingDeg * Math.PI) / 180;
  const cosAngle = Math.cos(angle);
  const sinAngle = Math.sin(angle);

  const rotatedX = dx * cosAngle - dy * sinAngle;
  const rotatedY = dx * sinAngle + dy * cosAngle;

  return {
    x: input.canvasWidth / 2 + rotatedX,
    y: input.canvasHeight / 2 + rotatedY,
  };
}

/** The reverse: coordinates of a point of the canvas. */
export function unprojectFromCanvas(
  x: number,
  y: number,
  input: MarkerProjectionInput,
): { lat: number; lon: number } {
  const center = latLonToWorld(input.centerLat, input.centerLon, input.zoom);
  const rotatedX = x - input.canvasWidth / 2;
  const rotatedY = y - input.canvasHeight / 2;

  const angle = (input.bearingDeg * Math.PI) / 180;
  const worldX = center.x + rotatedX * Math.cos(angle) - rotatedY * Math.sin(angle);
  const worldY = center.y + rotatedX * Math.sin(angle) + rotatedY * Math.cos(angle);

  return {
    lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * worldY) / center.worldSize))) * 180) / Math.PI,
    lon: (worldX / center.worldSize) * 360 - 180,
  };
}
