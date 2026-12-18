/**
 * coordtransform
 *
 * Coordinate conversion between WGS-84, GCJ-02 (Mars / 国测局坐标) and
 * BD-09 (Baidu). All public functions take and return decimal degrees in
 * `[longitude, latitude]` order.
 *
 * The GCJ-02 algorithm is a de facto reverse-engineered implementation; it is
 * not published as an official formula. See docs/parameters.md for the
 * constants, their sources and the known limitations.
 *
 * Created by Wandergis on 2015-07-08.
 * Updated for the 2.2.0 open-source maintenance release.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    // AMD. Register as an anonymous module.
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    // CommonJS / Node.js.
    module.exports = factory();
  } else {
    // Browser global.
    root.coordtransform = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Constants
  // ---------------------------------------------------------------------------

  /** π, kept at the precision used by the de facto GCJ-02 implementations. */
  // eslint-disable-next-line no-loss-of-precision -- historical literal; it rounds to the same double as Math.PI
  var PI = 3.1415926535897932384626;

  /**
   * BD-09 uses a scaled degree unit: 3000 / 180 times π.
   * Unit: radians per (BD-09 degree unit). Value: 52.35987755982988.
   */
  var X_PI = (PI * 3000.0) / 180.0;

  /** Krasovsky 1940 ellipsoid semi-major axis, metres (EPSG:7024). */
  var KRASOVSKY_A = 6378245.0;

  /** Krasovsky 1940 first eccentricity squared, e² = 2f - f², f = 1 / 298.3. */
  // eslint-disable-next-line no-loss-of-precision -- historical literal; it rounds to the nearest double
  var KRASOVSKY_EE = 0.00669342162296594323;

  /**
   * Coarse China bounding box used by the de facto GCJ-02 implementation.
   * The interval is open: points exactly on an edge are treated as outside.
   * Unit: decimal degrees. This box includes parts of neighbouring countries;
   * it is a fast pre-filter, not a national border. See docs/parameters.md.
   */
  var CHINA_BOUNDS = {
    minLng: 73.66,
    maxLng: 135.05,
    minLat: 3.86,
    maxLat: 53.55
  };

  // ---------------------------------------------------------------------------
  // Input helpers
  // ---------------------------------------------------------------------------

  /**
   * Coerce a coordinate component to a number. The original library used the
   * unary plus operator; keeping it preserves string-input compatibility.
   * Invalid input becomes NaN, matching the historical behaviour.
   * @param {number|string} value
   * @returns {number}
   */
  function toNumber(value) {
    return +value;
  }

  // ---------------------------------------------------------------------------
  // BD-09 <-> GCJ-02
  // ---------------------------------------------------------------------------

  /**
   * Convert BD-09 to GCJ-02.
   * Formula source: de facto BD-09 implementation, no public official spec.
   * @param {number|string} bdLng BD-09 longitude, decimal degrees.
   * @param {number|string} bdLat BD-09 latitude, decimal degrees.
   * @returns {[number, number]} `[lng, lat]` in GCJ-02, decimal degrees.
   */
  function bd09togcj02(bdLng, bdLat) {
    var lng = toNumber(bdLng);
    var lat = toNumber(bdLat);
    var x = lng - 0.0065;
    var y = lat - 0.006;
    var z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * X_PI);
    var theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * X_PI);
    var gcjLng = z * Math.cos(theta);
    var gcjLat = z * Math.sin(theta);
    return [gcjLng, gcjLat];
  }

  /**
   * Convert GCJ-02 to BD-09.
   * @param {number|string} lng GCJ-02 longitude, decimal degrees.
   * @param {number|string} lat GCJ-02 latitude, decimal degrees.
   * @returns {[number, number]} `[lng, lat]` in BD-09, decimal degrees.
   */
  function gcj02tobd09(lng, lat) {
    var gcjLng = toNumber(lng);
    var gcjLat = toNumber(lat);
    var z = Math.sqrt(gcjLng * gcjLng + gcjLat * gcjLat) + 0.00002 * Math.sin(gcjLat * X_PI);
    var theta = Math.atan2(gcjLat, gcjLng) + 0.000003 * Math.cos(gcjLng * X_PI);
    var bdLng = z * Math.cos(theta) + 0.0065;
    var bdLat = z * Math.sin(theta) + 0.006;
    return [bdLng, bdLat];
  }

  // ---------------------------------------------------------------------------
  // WGS-84 <-> GCJ-02
  // ---------------------------------------------------------------------------

  /**
   * Latitude offset term, in the metre-like unit used by the de facto GCJ-02
   * algorithm. Callers subtract the reference point (105°E, 35°N) first.
   * @param {number} lng Longitude difference from 105°E, degrees.
   * @param {number} lat Latitude difference from 35°N, degrees.
   * @returns {number}
   */
  function transformlat(lng, lat) {
    var x = toNumber(lng);
    var y = toNumber(lat);
    var ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
    ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
    ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
    return ret;
  }

  /**
   * Longitude offset term, in the metre-like unit used by the de facto GCJ-02
   * algorithm. Callers subtract the reference point (105°E, 35°N) first.
   * @param {number} lng Longitude difference from 105°E, degrees.
   * @param {number} lat Latitude difference from 35°N, degrees.
   * @returns {number}
   */
  function transformlng(lng, lat) {
    var x = toNumber(lng);
    var y = toNumber(lat);
    var ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
    ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
    ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
    return ret;
  }

  /**
   * Test whether a point is outside the coarse China bounding box.
   * Points outside receive no GCJ-02 offset (identity conversion).
   * @param {number|string} lng Longitude, decimal degrees.
   * @param {number|string} lat Latitude, decimal degrees.
   * @returns {boolean} `true` when the point is outside the box.
   */
  function out_of_china(lng, lat) {
    var x = toNumber(lng);
    var y = toNumber(lat);
    return !(
      x > CHINA_BOUNDS.minLng &&
      x < CHINA_BOUNDS.maxLng &&
      y > CHINA_BOUNDS.minLat &&
      y < CHINA_BOUNDS.maxLat
    );
  }

  /**
   * Convert WGS-84 to GCJ-02.
   * The ellipsoid metres-to-degrees conversion uses the meridional radius of
   * curvature M and the prime-vertical radius N; see docs/parameters.md.
   * @param {number|string} lng WGS-84 longitude, decimal degrees.
   * @param {number|string} lat WGS-84 latitude, decimal degrees.
   * @returns {[number, number]} `[lng, lat]` in GCJ-02, decimal degrees.
   */
  function wgs84togcj02(lng, lat) {
    var wgsLng = toNumber(lng);
    var wgsLat = toNumber(lat);
    if (out_of_china(wgsLng, wgsLat)) {
      return [wgsLng, wgsLat];
    }

    var dlat = transformlat(wgsLng - 105.0, wgsLat - 35.0);
    var dlng = transformlng(wgsLng - 105.0, wgsLat - 35.0);
    var radlat = (wgsLat / 180.0) * PI;
    var magic = Math.sin(radlat);
    magic = 1 - KRASOVSKY_EE * magic * magic;
    var sqrtmagic = Math.sqrt(magic);
    dlat = (dlat * 180.0) / (((KRASOVSKY_A * (1 - KRASOVSKY_EE)) / (magic * sqrtmagic)) * PI);
    dlng = (dlng * 180.0) / ((KRASOVSKY_A / sqrtmagic) * Math.cos(radlat) * PI);
    var gcjLat = wgsLat + dlat;
    var gcjLng = wgsLng + dlng;
    return [gcjLng, gcjLat];
  }

  /**
   * Convert GCJ-02 to WGS-84 using the historical one-step approximation:
   * `wgs = 2 * gcj - forward(wgs = gcj)`. It is fast but leaves a residual
   * (measured mean ≈ 0.82 m, P95 ≈ 2.2 m, max ≈ 4.8 m over the China box).
   * Use `gcj02towgs84Exact` when sub-metre consistency matters. The default
   * is unchanged for backward compatibility.
   * @param {number|string} lng GCJ-02 longitude, decimal degrees.
   * @param {number|string} lat GCJ-02 latitude, decimal degrees.
   * @returns {[number, number]} `[lng, lat]` in WGS-84, decimal degrees.
   */
  function gcj02towgs84(lng, lat) {
    var gcjLng = toNumber(lng);
    var gcjLat = toNumber(lat);
    if (out_of_china(gcjLng, gcjLat)) {
      return [gcjLng, gcjLat];
    }

    var dlat = transformlat(gcjLng - 105.0, gcjLat - 35.0);
    var dlng = transformlng(gcjLng - 105.0, gcjLat - 35.0);
    var radlat = (gcjLat / 180.0) * PI;
    var magic = Math.sin(radlat);
    magic = 1 - KRASOVSKY_EE * magic * magic;
    var sqrtmagic = Math.sqrt(magic);
    dlat = (dlat * 180.0) / (((KRASOVSKY_A * (1 - KRASOVSKY_EE)) / (magic * sqrtmagic)) * PI);
    dlng = (dlng * 180.0) / ((KRASOVSKY_A / sqrtmagic) * Math.cos(radlat) * PI);
    var gcjLatFromWgs = gcjLat + dlat;
    var gcjLngFromWgs = gcjLng + dlng;
    return [gcjLng * 2 - gcjLngFromWgs, gcjLat * 2 - gcjLatFromWgs];
  }

  /**
   * Convert GCJ-02 to WGS-84 with fixed-point iteration. This is a numerical
   * inverse of `wgs84togcj02`, accurate to the requested tolerance in degrees.
   * The GCJ-02 formula has no closed-form inverse.
   * @param {number|string} lng GCJ-02 longitude, decimal degrees.
   * @param {number|string} lat GCJ-02 latitude, decimal degrees.
   * @param {number} [maxIterations=10] Maximum fixed-point iterations.
   * @param {number} [tolerance=1e-9] Stop when both axes change by less than
   *   this many degrees (1e-9° ≈ 0.1 mm).
   * @returns {[number, number]} `[lng, lat]` in WGS-84, decimal degrees.
   */
  function gcj02towgs84Exact(lng, lat, maxIterations, tolerance) {
    var gcjLng = toNumber(lng);
    var gcjLat = toNumber(lat);
    if (out_of_china(gcjLng, gcjLat)) {
      return [gcjLng, gcjLat];
    }

    var maxIter = maxIterations === undefined ? 10 : Math.max(1, Math.floor(+maxIterations));
    var tol = tolerance === undefined ? 1e-9 : Math.max(0, +tolerance);
    var wgsLng = gcjLng;
    var wgsLat = gcjLat;

    for (var i = 0; i < maxIter; i += 1) {
      var projected = wgs84togcj02(wgsLng, wgsLat);
      var dLng = projected[0] - gcjLng;
      var dLat = projected[1] - gcjLat;
      var nextLng = wgsLng - dLng;
      var nextLat = wgsLat - dLat;
      // Do not leave the China box; outside it the forward transform is identity.
      if (out_of_china(nextLng, nextLat)) {
        break;
      }
      wgsLng = nextLng;
      wgsLat = nextLat;
      if (Math.abs(dLng) <= tol && Math.abs(dLat) <= tol) {
        break;
      }
    }
    return [wgsLng, wgsLat];
  }

  // ---------------------------------------------------------------------------
  // Convenience conversions
  // ---------------------------------------------------------------------------

  /**
   * Convert WGS-84 to BD-09 through GCJ-02.
   * @param {number|string} lng WGS-84 longitude, decimal degrees.
   * @param {number|string} lat WGS-84 latitude, decimal degrees.
   * @returns {[number, number]} `[lng, lat]` in BD-09, decimal degrees.
   */
  function wgs84tobd09(lng, lat) {
    var gcj = wgs84togcj02(lng, lat);
    return gcj02tobd09(gcj[0], gcj[1]);
  }

  /**
   * Convert BD-09 to WGS-84 through GCJ-02, using the historical one-step
   * inverse. For a tighter inverse use `bd09togcj02` + `gcj02towgs84Exact`.
   * @param {number|string} lng BD-09 longitude, decimal degrees.
   * @param {number|string} lat BD-09 latitude, decimal degrees.
   * @returns {[number, number]} `[lng, lat]` in WGS-84, decimal degrees.
   */
  function bd09towgs84(lng, lat) {
    var gcj = bd09togcj02(lng, lat);
    return gcj02towgs84(gcj[0], gcj[1]);
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  var coordtransform = {
    bd09togcj02: bd09togcj02,
    gcj02tobd09: gcj02tobd09,
    wgs84togcj02: wgs84togcj02,
    gcj02towgs84: gcj02towgs84,
    gcj02towgs84Exact: gcj02towgs84Exact,
    wgs84tobd09: wgs84tobd09,
    bd09towgs84: bd09towgs84,
    out_of_china: out_of_china,
    constants: Object.freeze({
      PI: PI,
      X_PI: X_PI,
      KRASOVSKY_A: KRASOVSKY_A,
      KRASOVSKY_EE: KRASOVSKY_EE,
      CHINA_BOUNDS: Object.freeze({
        minLng: CHINA_BOUNDS.minLng,
        maxLng: CHINA_BOUNDS.maxLng,
        minLat: CHINA_BOUNDS.minLat,
        maxLat: CHINA_BOUNDS.maxLat
      })
    })
  };

  return coordtransform;
});
