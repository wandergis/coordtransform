#!/usr/bin/env node
'use strict';

/**
 * Build a fill polygon for the interior of the nine-dash line from DataV's
 * 100000_JD dashes.
 *
 * The nine-dash line is a dashed boundary line, not a closed polygon. To fill
 * the South China Sea area for the bbox grid, this script takes the centroid of
 * each dash in the DataV 100000_JD file and connects the centroids in order,
 * closing the northern side with a simplified coastline polyline. The result is
 * a cartographic approximation for coarse range filling, not an official
 * boundary.
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DEFAULT_INPUT = path.join(ROOT, 'data', 'source', 'datav-100000-JD.json');
const DEFAULT_OUTPUT = path.join(ROOT, 'data', 'source', 'south-china-sea-fill.geojson');

// Simplified northern closure from the last western dash, past Hainan and the
// Guangdong/Fujian coast, to the first eastern dash near Taiwan.
const NORTHERN_CLOSURE = [
  [109.7, 18.2],
  [110.7, 20.1],
  [113.6, 21.9],
  [116.8, 22.9],
  [119.6, 23.6],
  [120.9, 21.9],
  [122.1, 23.1]
];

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

function loadDashGeometry(filePath) {
  const geojson = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const features = geojson.type === 'FeatureCollection' ? geojson.features : [geojson];
  const feature =
    features.find((item) => item.properties && item.properties.adchar === 'JD') || features[0];
  if (!feature || !feature.geometry) throw new Error(`No nine-dash feature found in ${filePath}`);
  const geometry = feature.geometry;
  if (geometry.type !== 'MultiPolygon') {
    throw new Error(`Expected MultiPolygon nine-dash geometry, got ${geometry.type}`);
  }
  return geometry;
}

function ringCentroid(ring) {
  // Ignore the duplicated closing point when computing the centroid.
  const points =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.slice(0, -1)
      : ring;
  let sx = 0;
  let sy = 0;
  for (const point of points) {
    sx += point[0];
    sy += point[1];
  }
  return [sx / points.length, sy / points.length];
}

function round4(value) {
  return Number(value.toFixed(4));
}

function buildSeaFill(jdGeometry) {
  const centroids = jdGeometry.coordinates
    .map((polygon) => ringCentroid(polygon[0]))
    .map((point) => [round4(point[0]), round4(point[1])]);
  const closure = NORTHERN_CLOSURE.map((point) => [round4(point[0]), round4(point[1])]);
  const ring = [...centroids, ...closure, centroids[0]];
  return {
    type: 'Feature',
    properties: {
      name: '南海九段线范围内填充（派生）',
      adcode: '100000_JD_FILL',
      kind: 'derived-sea-fill',
      note: 'Centroids of the DataV 100000_JD dashes connected in order and closed with a simplified northern coastline; cartographic approximation, not an official boundary.',
      source: 'DataV GeoAtlas 100000_JD.json',
      closurePoints: closure
    },
    geometry: {
      type: 'Polygon',
      coordinates: [ring]
    }
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const input = path.resolve(args.input || DEFAULT_INPUT);
  const output = path.resolve(args.output || DEFAULT_OUTPUT);
  const fill = buildSeaFill(loadDashGeometry(input));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, `${JSON.stringify(fill, null, 2)}\n`);
  console.log(`built South China Sea fill: ${fill.geometry.coordinates[0].length} ring points`);
  console.log(`wrote ${path.relative(process.cwd(), output)}`);
}

if (require.main === module) main();

module.exports = { buildSeaFill, loadDashGeometry, ringCentroid, NORTHERN_CLOSURE };
