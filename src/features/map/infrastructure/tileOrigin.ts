// Host of the map tiles (OpenFreeMap). Kept apart from maplibreStyle.ts,
// without "@/" imports, so the landing bundle and the build scripts can
// import it for a preconnect without pulling in the map code.
export const TILE_ORIGIN = "https://tiles.openfreemap.org";
