#!/usr/bin/env node
'use strict';

/**
 * Build a compact adaptive bbox grid for point-in-China tests from a DataV
 * GeoAtlas country boundary snapshot.
 *
 * Algorithm:
 *  - Start from the country MultiPolygon boundary and its bbox.
 *  - Recursively split cells whose interior is crossed by any boundary edge.
 *  - Cells with no crossing edge are uniform: keep one leaf if its centre is
 *    inside the polygon, discard it if outside.
 *  - Cells still crossed at maxDepth are kept as boundary leaves. This is an
 *    outer approximation: no false negatives, with false positives limited to
 *    the boundary cells at maxDepth.
 *
 * Usage:
 *   node scripts/build-china-grid.js [--input=path] [--max-depth=5]
 *     [--out-json=path] [--out-js=path]
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DEFAULT_INPUT = path.join(ROOT, 'data', 'source', 'datav-100000.json');
const DEFAULT_SEA_FILL = path.join(ROOT, 'data', 'source', 'south-china-sea-fill.geojson');
const DEFAULT_OUT_JSON = path.join(ROOT, 'data', 'china-bbox-grid.json');
const DEFAULT_OUT_JS = path.join(ROOT, 'lib', 'china-grid.js');
const DEFAULT_SOURCE_URL = 'https://geo.datav.aliyun.com/areas_v3/bound/100000.json';

function parseArgs(argv) {
  const args = {};
  for (const raw of argv) {
    if (!raw.startsWith('--')) continue;
    const index = raw.indexOf('=');
    if (index === -1) args[raw.slice(2)] = 'true';
    else args[raw.slice(2, index)] = raw.slice(index + 1);
  }
  return args;
}

function loadCountryGeometry(inputPath) {
  const geojson = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  const features = geojson.type === 'FeatureCollection' ? geojson.features : [geojson];
  const feature =
    features.find((item) => item.properties && String(item.properties.adcode) === '100000') ||
    features.find((item) => item.geometry && item.geometry.type !== 'Point') ||
    features[0];
  if (!feature || !feature.geometry) throw new Error(`No polygon feature found in ${inputPath}`);
  const geometry = feature.geometry;
  if (geometry.type !== 'MultiPolygon' && geometry.type !== 'Polygon') {
    throw new Error(`Unsupported geometry type: ${geometry.type}`);
  }
  return geometry;
}

function loadSeaFillGeometry(inputPath) {
  const geojson = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  const features = geojson.type === 'FeatureCollection' ? geojson.features : [geojson];
  const feature = features.find((item) => item.geometry) || features[0];
  if (!feature || !feature.geometry) throw new Error(`No polygon feature found in ${inputPath}`);
  const geometry = feature.geometry;
  if (geometry.type !== 'MultiPolygon' && geometry.type !== 'Polygon') {
    throw new Error(`Unsupported sea fill geometry type: ${geometry.type}`);
  }
  return geometry;
}

function mergeGeometries(geometries) {
  const coordinates = [];
  for (const geometry of geometries) {
    if (!geometry) continue;
    if (geometry.type === 'MultiPolygon') coordinates.push(...geometry.coordinates);
    else if (geometry.type === 'Polygon') coordinates.push(geometry.coordinates);
    else throw new Error(`Unsupported geometry type: ${geometry.type}`);
  }
  return { type: 'MultiPolygon', coordinates };
}

function normalizePolygons(geometry) {
  const raw = geometry.type === 'MultiPolygon' ? geometry.coordinates : [geometry.coordinates];
  return raw.map((polygon) => {
    if (!Array.isArray(polygon) || polygon.length === 0) {
      throw new Error('Invalid polygon in GeoJSON');
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const ring of polygon) {
      for (const point of ring) {
        if (point[0] < minX) minX = point[0];
        if (point[0] > maxX) maxX = point[0];
        if (point[1] < minY) minY = point[1];
        if (point[1] > maxY) maxY = point[1];
      }
    }
    return { rings: polygon, bbox: [minX, minY, maxX, maxY] };
  });
}

function pointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function createPointInChina(polygons) {
  return function pointInChina(x, y) {
    for (const polygon of polygons) {
      const b = polygon.bbox;
      if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
      let inside = false;
      for (const ring of polygon.rings) {
        if (pointInRing(x, y, ring)) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  };
}

function createEdges(polygons) {
  const edges = [];
  for (const polygon of polygons) {
    for (const ring of polygon.rings) {
      for (let i = 0; i < ring.length; i += 1) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        if (a[0] === b[0] && a[1] === b[1]) continue;
        edges.push({
          x1: a[0],
          y1: a[1],
          x2: b[0],
          y2: b[1],
          minX: Math.min(a[0], b[0]),
          minY: Math.min(a[1], b[1]),
          maxX: Math.max(a[0], b[0]),
          maxY: Math.max(a[1], b[1])
        });
      }
    }
  }
  return edges;
}

function edgeBboxOverlaps(edge, bounds) {
  return !(
    edge.maxX < bounds[0] ||
    edge.minX > bounds[2] ||
    edge.maxY < bounds[1] ||
    edge.minY > bounds[3]
  );
}

/** Liang-Barsky segment vs closed rectangle intersection. */
function segmentIntersectsRect(edge, bounds) {
  let t0 = 0;
  let t1 = 1;
  const dx = edge.x2 - edge.x1;
  const dy = edge.y2 - edge.y1;
  const p = [-dx, dx, -dy, dy];
  const q = [edge.x1 - bounds[0], bounds[2] - edge.x1, edge.y1 - bounds[1], bounds[3] - edge.y1];
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return true;
}

function roundTo(value, decimals) {
  const scale = 10 ** decimals;
  if (value < 0) return -Math.round(-value * scale) / scale;
  return Math.round(value * scale) / scale;
}

function roundBboxOutward(bbox, decimals) {
  const scale = 10 ** decimals;
  return [
    Math.floor(bbox[0] * scale) / scale,
    Math.floor(bbox[1] * scale) / scale,
    Math.ceil(bbox[2] * scale) / scale,
    Math.ceil(bbox[3] * scale) / scale
  ];
}

function buildChinaGrid(geometry, options = {}) {
  const maxDepth = options.maxDepth === undefined ? 5 : options.maxDepth;
  const decimals = options.decimals === undefined ? 4 : options.decimals;
  if (!Number.isInteger(maxDepth) || maxDepth < 1) {
    throw new TypeError('maxDepth must be an integer >= 1');
  }
  const polygons = normalizePolygons(geometry);
  const pointInChina = createPointInChina(polygons);
  const allEdges = createEdges(polygons);
  const rawBbox = [Infinity, Infinity, -Infinity, -Infinity];
  for (const polygon of polygons) {
    rawBbox[0] = Math.min(rawBbox[0], polygon.bbox[0]);
    rawBbox[1] = Math.min(rawBbox[1], polygon.bbox[1]);
    rawBbox[2] = Math.max(rawBbox[2], polygon.bbox[2]);
    rawBbox[3] = Math.max(rawBbox[3], polygon.bbox[3]);
  }
  const bbox = roundBboxOutward(rawBbox, decimals);

  const children = [];
  const leafDepthCounts = {};
  let insideLeafCount = 0;
  let boundaryLeafCount = 0;

  function allocateNode() {
    const index = children.length / 4;
    children.push(-1, -1, -1, -1);
    return index;
  }

  function recordLeaf(depth, kind) {
    leafDepthCounts[depth] = (leafDepthCounts[depth] || 0) + 1;
    if (kind === 'boundary') boundaryLeafCount += 1;
    else insideLeafCount += 1;
    return 0;
  }

  function buildChild(bounds, depth, edges) {
    const actual = [];
    for (const edge of edges) {
      if (segmentIntersectsRect(edge, bounds)) actual.push(edge);
    }
    if (actual.length === 0) {
      const cx = (bounds[0] + bounds[2]) / 2;
      const cy = (bounds[1] + bounds[3]) / 2;
      return pointInChina(cx, cy) ? recordLeaf(depth, 'inside') : -1;
    }
    if (depth >= maxDepth) return recordLeaf(depth, 'boundary');

    const index = allocateNode();
    const midX = (bounds[0] + bounds[2]) / 2;
    const midY = (bounds[1] + bounds[3]) / 2;
    const childBounds = [
      [bounds[0], bounds[1], midX, midY],
      [midX, bounds[1], bounds[2], midY],
      [bounds[0], midY, midX, bounds[3]],
      [midX, midY, bounds[2], bounds[3]]
    ];
    for (let k = 0; k < 4; k += 1) {
      const kb = childBounds[k];
      const nextEdges = actual.filter((edge) => edgeBboxOverlaps(edge, kb));
      children[index * 4 + k] = buildChild(kb, depth + 1, nextEdges);
    }
    return index;
  }

  // Root is always node 0; its children are at depth 1.
  allocateNode();
  const midX = (bbox[0] + bbox[2]) / 2;
  const midY = (bbox[1] + bbox[3]) / 2;
  const rootChildren = [
    [bbox[0], bbox[1], midX, midY],
    [midX, bbox[1], bbox[2], midY],
    [bbox[0], midY, midX, bbox[3]],
    [midX, midY, bbox[2], bbox[3]]
  ];
  for (let k = 0; k < 4; k += 1) {
    const kb = rootChildren[k];
    const edges = allEdges.filter((edge) => edgeBboxOverlaps(edge, kb));
    children[k] = buildChild(kb, 1, edges);
  }

  return {
    version: 1,
    type: 'china-bbox-grid',
    coordinateSystem: 'GCJ-02',
    bbox,
    maxDepth,
    decimals,
    cellSizeDegrees: [
      roundTo((bbox[2] - bbox[0]) / 2 ** maxDepth, decimals),
      roundTo((bbox[3] - bbox[1]) / 2 ** maxDepth, decimals)
    ],
    internalNodeCount: children.length / 4,
    leafCount: insideLeafCount + boundaryLeafCount,
    insideLeafCount,
    boundaryLeafCount,
    leafDepthCounts,
    children,
    nineDashFill: options.nineDashFill || null
  };
}

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function renderUmd(data, sourceInfo) {
  const info = {
    ...data,
    source: sourceInfo
  };
  const infoJson = JSON.stringify(info);
  return `/**
 * Generated by scripts/build-china-grid.js. Do not edit by hand.
 *
 * Adaptive bounding-box quadtree for point-in-China tests, built from
 * ${sourceInfo.name} (${sourceInfo.url}) plus the derived nine-dash-line
 * interior fill.
 * Coordinate system: ${info.coordinateSystem}. Outer approximation at maxDepth ${info.maxDepth}.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.coordtransformChina = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var GRID = ${infoJson};

  function toNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
    if (typeof value === 'string') {
      if (value.trim() === '') return NaN;
      var parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : NaN;
    }
    return NaN;
  }

  function isInChina(lng, lat) {
    var x = toNumber(lng);
    var y = toNumber(lat);
    if (Number.isNaN(x) || Number.isNaN(y)) return false;
    var b = GRID.bbox;
    if (!(x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3])) return false;
    var minX = b[0];
    var minY = b[1];
    var maxX = b[2];
    var maxY = b[3];
    var node = 0;
    for (var depth = 0; depth < GRID.maxDepth; depth += 1) {
      var midX = (minX + maxX) / 2;
      var midY = (minY + maxY) / 2;
      var east = x >= midX;
      var north = y >= midY;
      var slot = node * 4 + (east ? (north ? 3 : 1) : (north ? 2 : 0));
      var child = GRID.children[slot];
      if (child === 0) return true;
      if (child === -1) return false;
      if (east) minX = midX;
      else maxX = midX;
      if (north) minY = midY;
      else maxY = midY;
      node = child;
    }
    return true;
  }

  function getGridInfo() {
    return {
      version: GRID.version,
      type: GRID.type,
      coordinateSystem: GRID.coordinateSystem,
      bbox: GRID.bbox.slice(),
      maxDepth: GRID.maxDepth,
      decimals: GRID.decimals,
      cellSizeDegrees: GRID.cellSizeDegrees.slice(),
      internalNodeCount: GRID.internalNodeCount,
      leafCount: GRID.leafCount,
      insideLeafCount: GRID.insideLeafCount,
      boundaryLeafCount: GRID.boundaryLeafCount,
      leafDepthCounts: Object.assign({}, GRID.leafDepthCounts),
      nineDashFill: GRID.nineDashFill ? Object.assign({}, GRID.nineDashFill) : null,
      source: {
        name: GRID.source.name,
        url: GRID.source.url,
        adcode: GRID.source.adcode,
        sha256: GRID.source.sha256
      }
    };
  }

  return {
    isInChina: isInChina,
    contains: isInChina,
    getGridInfo: getGridInfo
  };
});
`;
}

function renderIndexGridBlock(grid, sourceInfo) {
  const info = { ...grid, source: sourceInfo, children: grid.children.join(',') };
  return `  // >>> CHINA GRID DATA (generated by scripts/build-china-grid.js)
  // prettier-ignore
  var CHINA_GRID = ${JSON.stringify(info)};
  // <<< CHINA GRID DATA`;
}

function updateIndexGrid(indexPath, grid, sourceInfo) {
  const source = fs.readFileSync(indexPath, 'utf8');
  const startMarker = '  // >>> CHINA GRID DATA';
  const endMarker = '  // <<< CHINA GRID DATA';
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  if (start === -1 || end === -1) {
    throw new Error(`China grid markers not found in ${indexPath}`);
  }
  const next =
    source.slice(0, start) +
    renderIndexGridBlock(grid, sourceInfo) +
    source.slice(end + endMarker.length);
  fs.writeFileSync(indexPath, next);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const inputPath = path.resolve(args.input || DEFAULT_INPUT);
  const outJson = path.resolve(args['out-json'] || DEFAULT_OUT_JSON);
  const outJs = path.resolve(args['out-js'] || DEFAULT_OUT_JS);
  const indexPath = path.resolve(args['index-js'] || path.join(ROOT, 'index.js'));
  const seaFillPath = path.resolve(args['sea-fill'] || DEFAULT_SEA_FILL);
  const maxDepth = args['max-depth'] === undefined ? 5 : Number(args['max-depth']);
  const decimals = args.decimals === undefined ? 4 : Number(args.decimals);

  const countryGeometry = loadCountryGeometry(inputPath);
  const seaFillGeometry = loadSeaFillGeometry(seaFillPath);
  const geometry = mergeGeometries([countryGeometry, seaFillGeometry]);
  const nineDashFill = {
    included: true,
    source: 'Derived from DataV 100000_JD dashes + simplified northern closure',
    url: args['sea-fill-url'] || 'data/source/south-china-sea-fill.geojson',
    sha256: sha256(seaFillPath),
    note: 'Outer fill polygon closes the nine-dash line with a simplified northern coastline; cartographic approximation, not an official boundary.'
  };
  const grid = buildChinaGrid(geometry, { maxDepth, decimals, nineDashFill });
  const sourceInfo = {
    name: 'DataV GeoAtlas (country 100000.json + nine-dash fill)',
    url: args['source-url'] || DEFAULT_SOURCE_URL,
    adcode: 100000,
    fetchedAt: args['fetched-at'] || '2026-12-18',
    sha256: sha256(inputPath)
  };
  const output = { ...grid, source: sourceInfo };

  fs.mkdirSync(path.dirname(outJson), { recursive: true });
  fs.mkdirSync(path.dirname(outJs), { recursive: true });
  fs.writeFileSync(outJson, `${JSON.stringify(output, null, 2)}\n`);
  fs.writeFileSync(outJs, renderUmd(grid, sourceInfo));
  updateIndexGrid(indexPath, grid, sourceInfo);

  console.log(
    `built china bbox grid: depth=${maxDepth} internalNodes=${grid.internalNodeCount} leaves=${grid.leafCount} ` +
      `(inside=${grid.insideLeafCount}, boundary=${grid.boundaryLeafCount})`
  );
  console.log(`wrote ${path.relative(process.cwd(), outJson)}`);
  console.log(`wrote ${path.relative(process.cwd(), outJs)}`);
  console.log(`updated ${path.relative(process.cwd(), indexPath)}`);
}

if (require.main === module) main();

module.exports = {
  buildChinaGrid,
  roundTo,
  roundBboxOutward,
  loadCountryGeometry,
  loadSeaFillGeometry,
  mergeGeometries,
  normalizePolygons,
  createPointInChina,
  segmentIntersectsRect,
  renderUmd,
  renderIndexGridBlock,
  updateIndexGrid
};
