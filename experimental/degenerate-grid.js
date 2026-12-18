'use strict';

/**
 * Experimental grid approximations of the GCJ-02 offset field.
 *
 * Two representations are provided:
 *  - createUniformGrid: regular bilinear grid (the classic NTv2-style method).
 *  - createAdaptiveGrid: quadtree that keeps a coarse cell when bilinear
 *    interpolation is within tolerance ("degenerate"/adaptive grid).
 *
 * This module is not part of the published package entry points. It exists to
 * reproduce the evaluation in docs/degenerate-grid.md.
 */

const coordtransform = require('../index.js');

const { CHINA_BOUNDS } = coordtransform.constants;
const DEG = Math.PI / 180;
const METERS_PER_DEG_LAT = 110540;
const METERS_PER_DEG_LNG_EQUATOR = 111320;

function metersPerDegreeLng(lat) {
  return METERS_PER_DEG_LNG_EQUATOR * Math.cos(lat * DEG);
}

/** Offset of GCJ-02 relative to WGS-84, in degrees, without the China-box shortcut. */
function exactOffset(lng, lat) {
  const eps = 1e-9;
  const x = Math.min(Math.max(lng, CHINA_BOUNDS.minLng + eps), CHINA_BOUNDS.maxLng - eps);
  const y = Math.min(Math.max(lat, CHINA_BOUNDS.minLat + eps), CHINA_BOUNDS.maxLat - eps);
  const gcj = coordtransform.wgs84togcj02(x, y);
  return [gcj[0] - x, gcj[1] - y];
}

function offsetErrorMeters(actual, expected, lat) {
  const dx = (actual[0] - expected[0]) * metersPerDegreeLng(lat);
  const dy = (actual[1] - expected[1]) * METERS_PER_DEG_LAT;
  return Math.hypot(dx, dy);
}

function outside(lng, lat, bounds) {
  return lng < bounds.minLng || lng > bounds.maxLng || lat < bounds.minLat || lat > bounds.maxLat;
}

function resolveBounds(bounds) {
  return {
    minLng: bounds && bounds.minLng !== undefined ? bounds.minLng : CHINA_BOUNDS.minLng,
    maxLng: bounds && bounds.maxLng !== undefined ? bounds.maxLng : CHINA_BOUNDS.maxLng,
    minLat: bounds && bounds.minLat !== undefined ? bounds.minLat : CHINA_BOUNDS.minLat,
    maxLat: bounds && bounds.maxLat !== undefined ? bounds.maxLat : CHINA_BOUNDS.maxLat
  };
}

/**
 * Regular latitude/longitude grid with bilinear interpolation.
 * @param {{step?: number, bounds?: object, float64?: boolean}} [options]
 */
function createUniformGrid(options = {}) {
  const step = options.step === undefined ? 0.1 : options.step;
  if (!(step > 0)) throw new TypeError('step must be greater than zero');
  const bounds = resolveBounds(options.bounds);
  const ArrayType = options.float64 ? Float64Array : Float32Array;
  const nx = Math.ceil((bounds.maxLng - bounds.minLng) / step) + 1;
  const ny = Math.ceil((bounds.maxLat - bounds.minLat) / step) + 1;
  const lngs = new Float64Array(nx);
  const lats = new Float64Array(ny);
  const dLng = new ArrayType(nx * ny);
  const dLat = new ArrayType(nx * ny);

  const start = performance.now();
  for (let i = 0; i < nx; i += 1) {
    lngs[i] = Math.min(bounds.minLng + i * step, bounds.maxLng);
  }
  for (let j = 0; j < ny; j += 1) {
    lats[j] = Math.min(bounds.minLat + j * step, bounds.maxLat);
    for (let i = 0; i < nx; i += 1) {
      const offset = exactOffset(lngs[i], lats[j]);
      const index = j * nx + i;
      dLng[index] = offset[0];
      dLat[index] = offset[1];
    }
  }
  const buildMs = performance.now() - start;

  function getOffset(lng, lat) {
    if (outside(lng, lat, bounds)) return [0, 0];
    let ix = Math.floor((lng - bounds.minLng) / step);
    let iy = Math.floor((lat - bounds.minLat) / step);
    if (ix > nx - 2) ix = nx - 2;
    if (iy > ny - 2) iy = ny - 2;
    if (ix < 0) ix = 0;
    if (iy < 0) iy = 0;
    const x0 = lngs[ix];
    const x1 = lngs[ix + 1];
    const y0 = lats[iy];
    const y1 = lats[iy + 1];
    const fx = Math.min(1, Math.max(0, (lng - x0) / (x1 - x0)));
    const fy = Math.min(1, Math.max(0, (lat - y0) / (y1 - y0)));
    const i00 = iy * nx + ix;
    const i10 = i00 + 1;
    const i01 = i00 + nx;
    const i11 = i01 + 1;
    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;
    return [
      dLng[i00] * w00 + dLng[i10] * w10 + dLng[i01] * w01 + dLng[i11] * w11,
      dLat[i00] * w00 + dLat[i10] * w10 + dLat[i01] * w01 + dLat[i11] * w11
    ];
  }

  function get(lng, lat) {
    const offset = getOffset(lng, lat);
    return [lng + offset[0], lat + offset[1]];
  }

  return {
    type: 'uniform',
    step,
    bounds,
    nx,
    ny,
    nodeCount: nx * ny,
    bytes: nx * ny * 2 * ArrayType.BYTES_PER_ELEMENT,
    buildMs,
    get,
    getOffset
  };
}

/**
 * Adaptive quadtree grid. A cell is kept as a leaf when bilinear interpolation
 * at the centre and four quarter points is within toleranceMeters.
 * @param {{toleranceMeters?: number, maxDepth?: number, maxLeaves?: number, bounds?: object}} [options]
 */
function createAdaptiveGrid(options = {}) {
  const toleranceMeters = options.toleranceMeters === undefined ? 1 : options.toleranceMeters;
  const maxDepth = options.maxDepth === undefined ? 12 : options.maxDepth;
  const maxLeaves = options.maxLeaves === undefined ? 1500000 : options.maxLeaves;
  const safetyFactor = options.safetyFactor === undefined ? 0.5 : options.safetyFactor;
  const bounds = resolveBounds(options.bounds);
  const start = performance.now();
  const leaves = [];
  let truncated = false;

  function makeNode(lng0, lat0, lng1, lat1, depth) {
    return { lng0, lat0, lng1, lat1, depth, children: null, corners: null };
  }

  function cellCorners(node) {
    return [
      exactOffset(node.lng0, node.lat0),
      exactOffset(node.lng1, node.lat0),
      exactOffset(node.lng0, node.lat1),
      exactOffset(node.lng1, node.lat1)
    ];
  }

  function bilinear(corners, tx, ty) {
    const w00 = (1 - tx) * (1 - ty);
    const w10 = tx * (1 - ty);
    const w01 = (1 - tx) * ty;
    const w11 = tx * ty;
    return [
      corners[0][0] * w00 + corners[1][0] * w10 + corners[2][0] * w01 + corners[3][0] * w11,
      corners[0][1] * w00 + corners[1][1] * w10 + corners[2][1] * w01 + corners[3][1] * w11
    ];
  }

  function cellError(node, corners) {
    const probes = [];
    for (let iy = 1; iy <= 3; iy += 1) {
      for (let ix = 1; ix <= 3; ix += 1) {
        probes.push([ix / 4, iy / 4]);
      }
    }
    let maxError = 0;
    for (const [tx, ty] of probes) {
      const lng = node.lng0 + (node.lng1 - node.lng0) * tx;
      const lat = node.lat0 + (node.lat1 - node.lat0) * ty;
      const approximated = bilinear(corners, tx, ty);
      const expected = exactOffset(lng, lat);
      maxError = Math.max(maxError, offsetErrorMeters(approximated, expected, lat));
    }
    return maxError;
  }

  const root = makeNode(bounds.minLng, bounds.minLat, bounds.maxLng, bounds.maxLat, 0);
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    const corners = cellCorners(node);
    node.corners = corners;
    const error = cellError(node, corners);
    const canSplit = node.depth < maxDepth && leaves.length + stack.length < maxLeaves;
    if (error <= toleranceMeters * safetyFactor || node.depth >= maxDepth) {
      leaves.push(node);
      continue;
    }
    if (!canSplit) {
      truncated = true;
      leaves.push(node);
      continue;
    }
    const midLng = (node.lng0 + node.lng1) / 2;
    const midLat = (node.lat0 + node.lat1) / 2;
    node.children = [
      makeNode(node.lng0, node.lat0, midLng, midLat, node.depth + 1),
      makeNode(midLng, node.lat0, node.lng1, midLat, node.depth + 1),
      makeNode(node.lng0, midLat, midLng, node.lat1, node.depth + 1),
      makeNode(midLng, midLat, node.lng1, node.lat1, node.depth + 1)
    ];
    // Push in reverse so the first child is visited first.
    for (let i = node.children.length - 1; i >= 0; i -= 1) stack.push(node.children[i]);
  }
  const buildMs = performance.now() - start;

  function findLeaf(lng, lat) {
    if (outside(lng, lat, bounds)) return null;
    let node = root;
    while (node.children) {
      const midLng = (node.lng0 + node.lng1) / 2;
      const midLat = (node.lat0 + node.lat1) / 2;
      const east = lng >= midLng;
      const north = lat >= midLat;
      if (east && north) node = node.children[3];
      else if (east) node = node.children[1];
      else if (north) node = node.children[2];
      else node = node.children[0];
    }
    return node;
  }

  function getOffset(lng, lat) {
    const leaf = findLeaf(lng, lat);
    if (!leaf) return [0, 0];
    const tx = (lng - leaf.lng0) / (leaf.lng1 - leaf.lng0);
    const ty = (lat - leaf.lat0) / (leaf.lat1 - leaf.lat0);
    return bilinear(leaf.corners, Math.min(1, Math.max(0, tx)), Math.min(1, Math.max(0, ty)));
  }

  function get(lng, lat) {
    const offset = getOffset(lng, lat);
    return [lng + offset[0], lat + offset[1]];
  }

  let maxDepthUsed = 0;
  for (const leaf of leaves) maxDepthUsed = Math.max(maxDepthUsed, leaf.depth);

  return {
    type: 'adaptive',
    toleranceMeters,
    safetyFactor,
    maxDepth,
    bounds,
    leafCount: leaves.length,
    maxDepthUsed,
    truncated,
    leaves,
    // Rough JavaScript-object overhead estimate; used only for the comparison table.
    bytes: leaves.length * 160,
    buildMs,
    get,
    getOffset
  };
}

module.exports = {
  createUniformGrid,
  createAdaptiveGrid,
  exactOffset,
  offsetErrorMeters
};
