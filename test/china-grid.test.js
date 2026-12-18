'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const chinaGrid = require('../lib/china-grid.js');
const {
  loadCountryGeometry,
  normalizePolygons,
  createPointInChina
} = require('../scripts/build-china-grid.js');

const SOURCE = require('node:path').join(__dirname, '..', 'data', 'source', 'datav-100000.json');

function makeRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('china grid exposes source, bbox and quadtree metadata', () => {
  const info = chinaGrid.getGridInfo();
  assert.equal(info.type, 'china-bbox-grid');
  assert.equal(info.coordinateSystem, 'GCJ-02');
  assert.equal(info.maxDepth, 5);
  assert.equal(info.bbox.length, 4);
  assert.equal(info.source.adcode, 100000);
  assert.match(info.source.sha256, /^[0-9a-f]{64}$/);
  assert.equal(info.leafCount, 280);
  assert.equal(info.leafCount, info.insideLeafCount + info.boundaryLeafCount);
  assert.equal(info.children, undefined);
});

test('known Chinese cities are inside', () => {
  const points = [
    ['Beijing', 116.404, 39.915],
    ['Shanghai', 121.474, 31.2304],
    ['Guangzhou', 113.264, 23.129],
    ['Urumqi', 87.617, 43.826],
    ['Lhasa', 91.132, 29.66],
    ['Harbin', 126.535, 45.803],
    ['Taipei', 121.5654, 25.033],
    ['Hong Kong', 114.1694, 22.3193],
    ['Macau', 113.5439, 22.1987],
    ['Sanya', 109.5119, 18.2528],
    ['Kashgar', 75.9898, 39.4677],
    ['Mohe', 122.5386, 52.972]
  ];
  for (const [name, lng, lat] of points) {
    assert.equal(chinaGrid.isInChina(lng, lat), true, name);
  }
});

test('known foreign cities and ocean points are outside', () => {
  const points = [
    ['Tokyo', 139.6917, 35.6895],
    ['Seoul', 126.978, 37.5665],
    ['Ulaanbaatar', 106.9057, 47.8864],
    ['New Delhi', 77.209, 28.6139],
    ['Moscow', 37.6173, 55.7558],
    ['Bangkok', 100.5018, 13.7563],
    ['Hanoi', 105.8342, 21.0278],
    ['Manila', 120.9842, 14.5995],
    ['Ocean', 125, 25]
  ];
  for (const [name, lng, lat] of points) {
    assert.equal(chinaGrid.isInChina(lng, lat), false, name);
  }
});

test('grid is an outer approximation with no false negatives on a sample', () => {
  const geometry = loadCountryGeometry(SOURCE);
  const polygons = normalizePolygons(geometry);
  const pointInChina = createPointInChina(polygons);
  const bbox = chinaGrid.getGridInfo().bbox;
  const random = makeRandom(20261218);
  let falsePositives = 0;
  let falseNegatives = 0;
  const sampleCount = 5000;
  for (let i = 0; i < sampleCount; i += 1) {
    const lng = bbox[0] + random() * (bbox[2] - bbox[0]);
    const lat = bbox[1] + random() * (bbox[3] - bbox[1]);
    const expected = pointInChina(lng, lat);
    const actual = chinaGrid.isInChina(lng, lat);
    if (actual && !expected) falsePositives += 1;
    if (!actual && expected) falseNegatives += 1;
  }
  assert.equal(falseNegatives, 0);
  assert.ok(falsePositives / sampleCount < 0.15);
});

test('contains alias, inverse and invalid input', () => {
  assert.equal(chinaGrid.contains(116.404, 39.915), true);
  assert.equal(chinaGrid.isOutOfChina(116.404, 39.915), false);
  assert.equal(chinaGrid.isOutOfChina(139.6917, 35.6895), true);
  assert.equal(chinaGrid.isInChina('not-a-number', 39.915), false);
  assert.equal(chinaGrid.isInChina('116.404', '39.915'), true);
});

test('generated JSON and embedded UMD grid describe the same build', () => {
  const json = require('../data/china-bbox-grid.json');
  const info = chinaGrid.getGridInfo();
  assert.equal(json.maxDepth, info.maxDepth);
  assert.equal(json.leafCount, info.leafCount);
  assert.equal(json.internalNodeCount, info.internalNodeCount);
  assert.deepEqual(json.bbox, info.bbox);
});
