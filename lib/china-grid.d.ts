/**
 * Optional point-in-China predicate backed by an adaptive bbox quadtree
 * generated from DataV GeoAtlas country boundary data (GCJ-02).
 */

export interface ChinaGridSource {
  readonly name: string;
  readonly url: string;
  readonly adcode: number;
  readonly sha256: string;
}

export interface NineDashFillInfo {
  readonly included: boolean;
  readonly source: string;
  readonly url: string;
  readonly sha256: string;
  readonly note: string;
}

export interface ChinaGridInfo {
  readonly version: number;
  readonly type: 'china-bbox-grid';
  readonly coordinateSystem: 'GCJ-02';
  readonly bbox: [number, number, number, number];
  readonly maxDepth: number;
  readonly decimals: number;
  readonly cellSizeDegrees: [number, number];
  readonly internalNodeCount: number;
  readonly leafCount: number;
  readonly insideLeafCount: number;
  readonly boundaryLeafCount: number;
  readonly leafDepthCounts: Record<string, number>;
  readonly nineDashFill: NineDashFillInfo | null;
  readonly source: ChinaGridSource;
}

/**
 * Test whether a point is covered by the adaptive China bbox grid.
 * Input coordinates use the DataV source coordinate system (GCJ-02) and
 * decimal degrees in [longitude, latitude] form.
 */
export function isInChina(lng: number | string, lat: number | string): boolean;

/** Alias of `isInChina`. */
export function contains(lng: number | string, lat: number | string): boolean;

/** Inverse of `isInChina`. */
export function isOutOfChina(lng: number | string, lat: number | string): boolean;

/** Metadata describing the embedded grid, including source checksum. */
export function getGridInfo(): ChinaGridInfo;

declare const chinaGrid: {
  isInChina: typeof isInChina;
  contains: typeof contains;
  isOutOfChina: typeof isOutOfChina;
  getGridInfo: typeof getGridInfo;
};

export default chinaGrid;
