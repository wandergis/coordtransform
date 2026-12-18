'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const coordtransform = require('../index.js');

const BEIJING = [116.404, 39.915];
const EPS = 1e-12;

function closeTo(actual, expected, tolerance = EPS, label = '') {
  assert.equal(actual.length, 2, `${label} should return two components`);
  assert.ok(
    Math.abs(actual[0] - expected[0]) <= tolerance,
    `${label} longitude ${actual[0]} != ${expected[0]}`
  );
  assert.ok(
    Math.abs(actual[1] - expected[1]) <= tolerance,
    `${label} latitude ${actual[1]} != ${expected[1]}`
  );
}

test('documented Beijing example values are stable', () => {
  closeTo(coordtransform.bd09togcj02(...BEIJING), [116.39762729119315, 39.90865673957631]);
  closeTo(coordtransform.gcj02tobd09(...BEIJING), [116.41036949371029, 39.92133699351022]);
  closeTo(coordtransform.wgs84togcj02(...BEIJING), [116.41024449916938, 39.91640428150164]);
  closeTo(coordtransform.gcj02towgs84Approx(...BEIJING), [116.39775550083061, 39.91359571849836]);
});

test('coordinates use [longitude, latitude] order and decimal degrees', () => {
  const [lng, lat] = coordtransform.wgs84togcj02(116.404, 39.915);
  assert.ok(lng > 116 && lng < 117);
  assert.ok(lat > 39 && lat < 40);

  const [swappedLng, swappedLat] = coordtransform.wgs84togcj02(39.915, 116.404);
  assert.ok(swappedLng > 39 && swappedLng < 40);
  assert.ok(swappedLat > 116 && swappedLat < 117);
});

test('string inputs remain supported', () => {
  closeTo(
    coordtransform.wgs84togcj02('116.404', '39.915'),
    coordtransform.wgs84togcj02(116.404, 39.915)
  );
});

test('points outside the coarse China box pass through unchanged', () => {
  assert.deepEqual(coordtransform.wgs84togcj02(0, 0), [0, 0]);
  assert.deepEqual(coordtransform.gcj02towgs84Approx(0, 0), [0, 0]);
  assert.deepEqual(coordtransform.wgs84togcj02(-74, 40.7), [-74, 40.7]);
  assert.equal(coordtransform.out_of_china(0, 0), true);
  assert.equal(coordtransform.out_of_china(...BEIJING), false);
});

test('grid predicate is exposed alongside the legacy rectangle', () => {
  const info = coordtransform.getGridInfo();
  assert.deepEqual(info.bbox, [73.5023, 3.3971, 135.0957, 53.5633]);
  assert.equal(info.leafCount, 299);
  assert.equal(info.nineDashFill.included, true);
  assert.equal(coordtransform.isInChina(...BEIJING), true);
  assert.equal(coordtransform.isInChina(115, 10), true);
  assert.equal(coordtransform.isInChina(139.6917, 35.6895), false);
  assert.equal(coordtransform.out_of_china(0, 0), true);
  assert.equal(coordtransform.out_of_china(...BEIJING), false);
  assert.equal(coordtransform.out_of_china(115, 10), false);
  assert.equal(coordtransform.contains(115, 10), true);
  assert.deepEqual(coordtransform.constants.CHINA_BOUNDS, {
    minLng: 73.66,
    maxLng: 135.05,
    minLat: 3.86,
    maxLat: 53.55
  });
});

test('BD-09 and GCJ-02 round-trip within 2e-6 degrees', () => {
  const bd = coordtransform.gcj02tobd09(...BEIJING);
  const back = coordtransform.bd09togcj02(...bd);
  closeTo(back, BEIJING, 2e-6, 'BD-09 round-trip');
});

test('exact inverse recovers WGS-84 to sub-millimetre level', () => {
  for (const point of [
    BEIJING,
    [121.4737, 31.2304],
    [113.2644, 23.1291],
    [87.6168, 43.8256],
    [129.0, 52.94]
  ]) {
    const gcj = coordtransform.wgs84togcj02(...point);
    const wgs = coordtransform.gcj02towgs84Iterative(...gcj);
    const forward = coordtransform.wgs84togcj02(...wgs);
    closeTo(forward, gcj, 1e-9, `exact inverse at ${point}`);
  }
});

test('one-step inverse remains the compatible default', () => {
  const gcj = coordtransform.wgs84togcj02(...BEIJING);
  const oneStep = coordtransform.gcj02towgs84Approx(...gcj);
  const exact = coordtransform.gcj02towgs84Iterative(...gcj);
  assert.ok(Math.abs(oneStep[0] - exact[0]) > 0);
  assert.ok(Math.abs(oneStep[0] - exact[0]) < 1e-5);
  assert.ok(Math.abs(oneStep[1] - exact[1]) < 1e-5);
});

test('direct conversions agree with the two-step chain', () => {
  const wgsToBd = coordtransform.wgs84tobd09(...BEIJING);
  const chained = coordtransform.gcj02tobd09(...coordtransform.wgs84togcj02(...BEIJING));
  closeTo(wgsToBd, chained, 0, 'WGS-84 -> BD-09');

  const bdToWgs = coordtransform.bd09towgs84(...wgsToBd);
  const chainedBack = coordtransform.gcj02towgs84Approx(...coordtransform.bd09togcj02(...wgsToBd));
  closeTo(bdToWgs, chainedBack, 0, 'BD-09 -> WGS-84');

  const bdToWgsIterative = coordtransform.bd09towgs84Iterative(...wgsToBd);
  const chainedIterative = coordtransform.gcj02towgs84Iterative(
    ...coordtransform.bd09togcj02(...wgsToBd)
  );
  closeTo(bdToWgsIterative, chainedIterative, 0, 'BD-09 -> WGS-84 iterative');
});

test('invalid input returns a pair of NaN values instead of throwing', () => {
  for (const args of [
    ['not-a-number', 39.915],
    [null, null],
    ['', ''],
    [NaN, 39.915]
  ]) {
    const result = coordtransform.wgs84togcj02(...args);
    assert.equal(Number.isNaN(result[0]), true, `${args}: lng`);
    assert.equal(Number.isNaN(result[1]), true, `${args}: lat`);
  }
  assert.equal(coordtransform.isInChina(null, null), false);
});

test('legacy rectangle keeps open-interval boundaries', () => {
  const b = coordtransform.constants.CHINA_BOUNDS;
  assert.equal(coordtransform.out_of_china(b.minLng, 30), true);
  assert.equal(coordtransform.out_of_china(b.maxLng, 30), true);
  assert.equal(coordtransform.out_of_china(100, b.minLat), true);
  assert.equal(coordtransform.out_of_china(100, b.maxLat), true);
});

test('iterative inverse supports custom options and stays bounded', () => {
  const gcj = coordtransform.wgs84togcj02(...BEIJING);
  const result = coordtransform.gcj02towgs84Iterative(gcj[0], gcj[1], 12, 1e-10);
  const forward = coordtransform.wgs84togcj02(...result);
  closeTo(forward, gcj, 1e-8, 'custom iterative inverse');
});

test('main and subpath grid predicates agree', () => {
  const china = require('../lib/china-grid.js');
  for (const point of [BEIJING, [115, 10], [139.6917, 35.6895], [0, 0]]) {
    assert.equal(coordtransform.isInChina(...point), china.isInChina(...point));
  }
});

test('constants are exposed and frozen', () => {
  assert.equal(coordtransform.constants.KRASOVSKY_A, 6378245.0);
  assert.equal(coordtransform.constants.KRASOVSKY_EE.toPrecision(17), '0.0066934216229659433');
  assert.equal(Object.isFrozen(coordtransform.constants), true);
  assert.equal(Object.isFrozen(coordtransform.constants.CHINA_BOUNDS), true);
  assert.throws(() => {
    'use strict';
    coordtransform.constants.KRASOVSKY_A = 1;
  }, TypeError);
});

test('ESM entry exposes the same API', async () => {
  const esm = await import('../index.mjs');
  assert.equal(typeof esm.default.wgs84togcj02, 'function');
  assert.equal(esm.wgs84togcj02, esm.default.wgs84togcj02);
  closeTo(esm.wgs84togcj02(...BEIJING), coordtransform.wgs84togcj02(...BEIJING));
});
