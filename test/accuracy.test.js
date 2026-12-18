'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const coordtransform = require('../index.js');

const EARTH_RADIUS_M = 6371008.8;
const DEG = Math.PI / 180;

function distanceMeters(a, b) {
  const dLat = (b[1] - a[1]) * DEG;
  const dLng = (b[0] - a[0]) * DEG;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * DEG) * Math.cos(b[1] * DEG) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

function makeRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const random = makeRandom(20261218);
const samples = [];
for (let i = 0; i < 20000; i += 1) {
  samples.push([73.7 + random() * (135.0 - 73.7), 3.9 + random() * (53.5 - 3.9)]);
}

test('exact inverse is consistent with the forward transform', () => {
  let maxError = 0;
  for (const point of samples) {
    const gcj = coordtransform.wgs84togcj02(...point);
    const wgs = coordtransform.gcj02towgs84Iterative(...gcj);
    const forward = coordtransform.wgs84togcj02(...wgs);
    maxError = Math.max(maxError, distanceMeters(forward, gcj));
  }
  assert.ok(maxError < 0.001, `exact inverse max error was ${maxError} m`);
});

test('one-step inverse residual is bounded and documented', () => {
  let maxError = 0;
  let totalError = 0;
  for (const point of samples) {
    const gcj = coordtransform.wgs84togcj02(...point);
    const wgs = coordtransform.gcj02towgs84Approx(...gcj);
    const forward = coordtransform.wgs84togcj02(...wgs);
    const error = distanceMeters(forward, gcj);
    maxError = Math.max(maxError, error);
    totalError += error;
  }
  const meanError = totalError / samples.length;
  assert.ok(meanError < 1.2, `one-step mean residual was ${meanError} m`);
  assert.ok(maxError < 6, `one-step max residual was ${maxError} m`);
});

test('BD-09 round-trip stays below 0.3 m', () => {
  let maxError = 0;
  for (const point of samples) {
    const bd = coordtransform.gcj02tobd09(...point);
    const gcj = coordtransform.bd09togcj02(...bd);
    maxError = Math.max(maxError, distanceMeters(point, gcj));
  }
  assert.ok(maxError < 0.3, `BD-09 round-trip max error was ${maxError} m`);
});

test('GCJ-02 offset magnitude is in the expected range for Beijing', () => {
  const wgs = [116.404, 39.915];
  const gcj = coordtransform.wgs84togcj02(...wgs);
  const shift = distanceMeters(wgs, gcj);
  assert.ok(shift > 100 && shift < 1000, `Beijing offset was ${shift} m`);
});
