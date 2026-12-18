/**
 * Type definitions for coordtransform.
 * Coordinates are decimal degrees in `[longitude, latitude]` order.
 */

export type Coordinate = [number, number];

export interface ChinaBounds {
  readonly minLng: 73.66;
  readonly maxLng: 135.05;
  readonly minLat: 3.86;
  readonly maxLat: 53.55;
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

/** Convert WGS-84 to GCJ-02. Points outside the coarse China box are unchanged. */
export function wgs84togcj02(lng: number | string, lat: number | string): Coordinate;

/**
 * Convert GCJ-02 to WGS-84 using the historical one-step approximation.
 * Measured residual over the China box: mean ≈ 0.82 m, max ≈ 4.8 m.
 * Use `gcj02towgs84Exact` for tighter results.
 */
export function gcj02towgs84(lng: number | string, lat: number | string): Coordinate;

/**
 * Convert GCJ-02 to WGS-84 with fixed-point iteration.
 * @param maxIterations Default 10.
 * @param tolerance Stop threshold in degrees, default 1e-9.
 */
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

/** True when the point lies outside the coarse China bounding box. */
export function out_of_china(lng: number | string, lat: number | string): boolean;

export const constants: Constants;

declare const coordtransform: {
  bd09togcj02: typeof bd09togcj02;
  gcj02tobd09: typeof gcj02tobd09;
  wgs84togcj02: typeof wgs84togcj02;
  gcj02towgs84: typeof gcj02towgs84;
  gcj02towgs84Exact: typeof gcj02towgs84Exact;
  wgs84tobd09: typeof wgs84tobd09;
  bd09towgs84: typeof bd09towgs84;
  out_of_china: typeof out_of_china;
  constants: Constants;
};

export default coordtransform;
export as namespace coordtransform;
