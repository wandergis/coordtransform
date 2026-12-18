#!/usr/bin/env node
'use strict';

/**
 * Compare the analytic GCJ-02 offset with two grid approximations:
 *  - a regular bilinear grid (NTv2-style), and
 *  - an adaptive quadtree ("degenerate"/adaptive grid).
 *
 * Results are written to docs/data/grid-benchmark.json and summarized in
 * docs/degenerate-grid.md. Errors are measured against the analytic formula,
 * which is the only reference this repository has; there is no public official
 * GCJ-02 specification to use as ground truth.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const coordtransform = require('../index.js');
const {
  createUniformGrid,
  createAdaptiveGrid,
  offsetErrorMeters
} = require('../experimental/degenerate-grid.js');

const { CHINA_BOUNDS } = coordtransform.constants;
const SAMPLE_COUNT = 50000;
const SPEED_SAMPLE_COUNT = 500000;
// Worst-case second derivative of the dominant 6π longitude sinusoid, in
// metres per square degree. See docs/degenerate-grid.md for the derivation.
const HIGH_FREQUENCY_SECOND_DERIVATIVE = 4737;

function makeRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makePoints(count, seed) {
  const random = makeRandom(seed);
  const lng = new Float64Array(count);
  const lat = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    lng[i] = CHINA_BOUNDS.minLng + random() * (CHINA_BOUNDS.maxLng - CHINA_BOUNDS.minLng);
    lat[i] = CHINA_BOUNDS.minLat + random() * (CHINA_BOUNDS.maxLat - CHINA_BOUNDS.minLat);
  }
  return { lng, lat };
}

function measureAccuracy(transform) {
  const points = makePoints(SAMPLE_COUNT, 20261218);
  const errors = new Float64Array(SAMPLE_COUNT);
  let sum = 0;
  let max = 0;
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    const lng = points.lng[i];
    const lat = points.lat[i];
    const actual = transform(lng, lat);
    const expected = coordtransform.wgs84togcj02(lng, lat);
    const error = offsetErrorMeters(actual, expected, lat);
    errors[i] = error;
    sum += error;
    if (error > max) max = error;
  }
  errors.sort();
  const percentile = (p) =>
    errors[Math.min(errors.length - 1, Math.ceil((p / 100) * errors.length) - 1)];
  return {
    meanMeters: sum / SAMPLE_COUNT,
    p95Meters: percentile(95),
    maxMeters: max
  };
}

function measureSpeed(transform) {
  const points = makePoints(SPEED_SAMPLE_COUNT, 42);
  let sink = 0;
  for (let i = 0; i < 20000; i += 1) {
    sink += transform(points.lng[i], points.lat[i])[0];
  }
  const start = performance.now();
  for (let i = 0; i < SPEED_SAMPLE_COUNT; i += 1) {
    sink += transform(points.lng[i], points.lat[i])[0];
  }
  const elapsedMs = performance.now() - start;
  return {
    sampleCount: SPEED_SAMPLE_COUNT,
    elapsedMs,
    operationsPerSecond: (SPEED_SAMPLE_COUNT * 1000) / elapsedMs,
    sink
  };
}

function collectGarbage() {
  if (typeof global.gc === 'function') global.gc();
}

const results = {
  generatedAt: new Date().toISOString(),
  runtime: {
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    cpu: os.cpus()[0] ? os.cpus()[0].model : 'unknown',
    totalMemoryGiB: os.totalmem() / 1024 ** 3
  },
  bounds: CHINA_BOUNDS,
  sampleCount: SAMPLE_COUNT,
  speedSampleCount: SPEED_SAMPLE_COUNT,
  reference:
    'Analytic GCJ-02 offset from index.js. There is no public official GCJ-02 formula; this is a self-consistency test.',
  direct: null,
  uniform: [],
  adaptive: []
};

const directSpeed = measureSpeed((lng, lat) => coordtransform.wgs84togcj02(lng, lat));
results.direct = {
  accuracy: { meanMeters: 0, p95Meters: 0, maxMeters: 0 },
  speed: directSpeed
};

for (const step of [0.5, 0.2, 0.1, 0.05, 0.02, 0.01]) {
  const grid = createUniformGrid({ step });
  const accuracy = measureAccuracy((lng, lat) => grid.get(lng, lat));
  const speed = measureSpeed((lng, lat) => grid.get(lng, lat));
  results.uniform.push({
    step,
    nodeCount: grid.nodeCount,
    bytes: grid.bytes,
    buildMs: grid.buildMs,
    // Both latitude and longitude offsets contain the 6π term; combine the two
    // axis errors in quadrature for a vector bound.
    analyticBoundMeters: (Math.SQRT2 * HIGH_FREQUENCY_SECOND_DERIVATIVE * step * step) / 8,
    accuracy,
    speed
  });
  console.log(
    `uniform step=${step} nodes=${grid.nodeCount} max=${accuracy.maxMeters.toFixed(3)} m ` +
      `speed=${Math.round(speed.operationsPerSecond).toLocaleString()} ops/s`
  );
  collectGarbage();
}

for (const toleranceMeters of [20, 10, 5]) {
  const grid = createAdaptiveGrid({ toleranceMeters, maxDepth: 12, maxLeaves: 1500000 });
  const accuracy = measureAccuracy((lng, lat) => grid.get(lng, lat));
  const speed = measureSpeed((lng, lat) => grid.get(lng, lat));
  results.adaptive.push({
    toleranceMeters,
    safetyFactor: grid.safetyFactor,
    leafCount: grid.leafCount,
    maxDepthUsed: grid.maxDepthUsed,
    truncated: grid.truncated,
    bytes: grid.bytes,
    buildMs: grid.buildMs,
    accuracy,
    speed,
    toleranceSatisfied: accuracy.maxMeters <= toleranceMeters
  });
  console.log(
    `adaptive tolerance=${toleranceMeters} m leaves=${grid.leafCount} truncated=${grid.truncated} ` +
      `max=${accuracy.maxMeters.toFixed(3)} m speed=${Math.round(speed.operationsPerSecond).toLocaleString()} ops/s`
  );
  collectGarbage();
}

const outputDir = path.join(__dirname, '..', 'docs', 'data');
fs.mkdirSync(outputDir, { recursive: true });
const outputPath = path.join(outputDir, 'grid-benchmark.json');
fs.writeFileSync(outputPath, `${JSON.stringify(results, null, 2)}\n`);
console.log(`wrote ${path.relative(process.cwd(), outputPath)}`);
