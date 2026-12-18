/**
 * Optional point-in-China predicate backed by an adaptive bbox quadtree
 * generated from DataV GeoAtlas country boundary data (GCJ-02).
 */

/**
 * Test whether a point is covered by the adaptive China bbox grid.
 * Input coordinates use the DataV source coordinate system (GCJ-02) and
 * decimal degrees in [longitude, latitude] form.
 */
export function isInChina(lng: number | string, lat: number | string): boolean;

/** Alias of `isInChina`. */
export function contains(lng: number | string, lat: number | string): boolean;

declare const chinaGrid: {
  isInChina: typeof isInChina;
  contains: typeof contains;
};

export default chinaGrid;
