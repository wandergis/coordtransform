/**
 * Type definitions for coordtransform.
 * Coordinates are decimal degrees in `[longitude, latitude]` order.
 */

export type Coordinate = [number, number];

export interface ChinaBounds {
  readonly minLng: number;
  readonly maxLng: number;
  readonly minLat: number;
  readonly maxLat: number;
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
  readonly source: {
    readonly name: string;
    readonly url: string;
    readonly adcode: number;
    readonly sha256: string;
  };
}

export interface Constants {
  readonly PI: number;
  readonly X_PI: number;
  readonly KRASOVSKY_A: number;
  readonly KRASOVSKY_EE: number;
  readonly CHINA_BOUNDS: ChinaBounds;
}

/** Convert BD-09 to GCJ-02. */
export function bd09togcj02(bdLng: number | string, bdLat: number | string): Coordinate;

/** Convert GCJ-02 to BD-09. */
export function gcj02tobd09(lng: number | string, lat: number | string): Coordinate;

/** Convert WGS-84 to GCJ-02. Points outside the adaptive China grid are unchanged. */
export function wgs84togcj02(lng: number | string, lat: number | string): Coordinate;

/**
 * Convert GCJ-02 to WGS-84 using the historical one-step approximation.
 * Measured residual over the China grid: mean ≈ 0.92 m, max ≈ 4.25 m.
 * Use `gcj02towgs84Iterative` for tighter results.
 */
export function gcj02towgs84Approx(lng: number | string, lat: number | string): Coordinate;

/**
 * Convert GCJ-02 to WGS-84 with fixed-point iteration.
 * @param maxIterations Default 10.
 * @param tolerance Stop threshold in degrees, default 1e-9.
 */
export function gcj02towgs84Iterative(
  lng: number | string,
  lat: number | string,
  maxIterations?: number,
  tolerance?: number
): Coordinate;

/** @deprecated Use `gcj02towgs84Approx`. */
export function gcj02towgs84(lng: number | string, lat: number | string): Coordinate;

/** @deprecated Use `gcj02towgs84Iterative`. */
export function gcj02towgs84Exact(
  lng: number | string,
  lat: number | string,
  maxIterations?: number,
  tolerance?: number
): Coordinate;

/** Convert WGS-84 to BD-09 through GCJ-02. */
export function wgs84tobd09(lng: number | string, lat: number | string): Coordinate;

/** Convert BD-09 to WGS-84 through GCJ-02, using the one-step inverse. */
export function bd09towgs84(lng: number | string, lat: number | string): Coordinate;

/** True when the point lies outside the adaptive China grid. */
export function out_of_china(lng: number | string, lat: number | string): boolean;

/** True when the point is covered by the adaptive China grid (DataV boundary + nine-dash fill). */
export function isInChina(lng: number | string, lat: number | string): boolean;

/** Alias of isInChina. */
export function contains(lng: number | string, lat: number | string): boolean;

/** Inverse of isInChina. */
export function isOutOfChina(lng: number | string, lat: number | string): boolean;

/** Adaptive China grid metadata. */
export function getGridInfo(): ChinaGridInfo;

export const constants: Constants;

declare const coordtransform: {
  bd09togcj02: typeof bd09togcj02;
  gcj02tobd09: typeof gcj02tobd09;
  wgs84togcj02: typeof wgs84togcj02;
  gcj02towgs84Approx: typeof gcj02towgs84Approx;
  gcj02towgs84Iterative: typeof gcj02towgs84Iterative;
  gcj02towgs84: typeof gcj02towgs84;
  gcj02towgs84Exact: typeof gcj02towgs84Exact;
  wgs84tobd09: typeof wgs84tobd09;
  bd09towgs84: typeof bd09towgs84;
  out_of_china: typeof out_of_china;
  isInChina: typeof isInChina;
  contains: typeof contains;
  isOutOfChina: typeof isOutOfChina;
  getGridInfo: typeof getGridInfo;
  constants: Constants;
};

export default coordtransform;
export as namespace coordtransform;
