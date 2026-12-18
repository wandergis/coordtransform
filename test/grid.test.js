'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const coordtransform = require('../index.js');
const {
  createUniformGrid,
  createAdaptiveGrid,
  exactOffset,
  offsetErrorMeters
} = require('../experimental/degenerate-grid.js');

function closeTo(actual, expected, tolerance, label) {
  assert.ok(
    Math.abs(actual[0] - expected[0]) <= tolerance &&
      Math.abs(actual[1] - expected[1]) <= tolerance,
    `${label}: ${actual} != ${expected}`
  );
}

test('exactOffset matches the forward transform inside China', () => {
  const point = [116.404, 39.915];
  const gcj = coordtransform.wgs84togcj02(...point);
  closeTo(exactOffset(...point), [gcj[0] - point[0], gcj[1] - point[1]], 1e-15, 'offset');
});

test('uniform grid interpolates and stays identity outside', () => {
  const grid = createUniformGrid({ step: 0.2 });
  assert.equal(grid.nx * grid.ny, grid.nodeCount);
  assert.equal(grid.bytes, grid.nodeCount * 8);

  const point = [116.404, 39.915];
  const expected = coordtransform.wgs84togcj02(...point);
  const actual = grid.get(...point);
  assert.ok(offsetErrorMeters(actual, expected, point[1]) < 30);

  assert.deepEqual(grid.get(0, 0), [0, 0]);
});

test('uniform grid handles the last (shorter) cell at the east edge', () => {
  const grid = createUniformGrid({ step: 0.2 });
  const point = [coordtransform.constants.CHINA_BOUNDS.maxLng - 1e-6, 40];
  const expected = coordtransform.wgs84togcj02(...point);
  const actual = grid.get(...point);
  assert.ok(offsetErrorMeters(actual, expected, point[1]) < 5);
});

test('adaptive grid returns finite values and respects maxDepth', () => {
  const grid = createAdaptiveGrid({ toleranceMeters: 1000, maxDepth: 3, maxLeaves: 100000 });
  assert.equal(grid.truncated, false);
  assert.ok(grid.maxDepthUsed <= 3);
  assert.ok(grid.leafCount >= 1);

  const point = [116.404, 39.915];
  const actual = grid.get(...point);
  assert.ok(Number.isFinite(actual[0]) && Number.isFinite(actual[1]));
  assert.deepEqual(grid.get(0, 0), [0, 0]);
});

test('adaptive grid reports truncation instead of exceeding maxLeaves', () => {
  const grid = createAdaptiveGrid({ toleranceMeters: 0.001, maxDepth: 12, maxLeaves: 200 });
  assert.equal(grid.truncated, true);
  assert.ok(grid.leafCount <= 200 + 4);
});
