#!/usr/bin/env node
'use strict';

/**
 * Reproducible parameter and boundary checks for docs/parameters.md and
 * docs/accuracy.md. Writes docs/data/parameter-validation.json.
 *
 * No network access is used. Source links are recorded in the Markdown docs.
 */

const fs = require('node:fs');
const path = require('node:path');
const coordtransform = require('../index.js');

const DEG = Math.PI / 180;
const EARTH_RADIUS_M = 6371008.8;
const { KRASOVSKY_A: A, KRASOVSKY_EE: EE, PI, X_PI, CHINA_BOUNDS } = coordtransform.constants;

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

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index];
}

function radiiAt(latDeg) {
  const sin = Math.sin(latDeg * DEG);
  const w = 1 - EE * sin * sin;
  const M = (A * (1 - EE)) / (w * Math.sqrt(w));
  const N = A / Math.sqrt(w);
  return {
    latitude: latDeg,
    meridionalRadiusM: M,
    primeVerticalRadiusM: N,
    metersPerDegreeLat: M * DEG,
    metersPerDegreeLng: N * Math.cos(latDeg * DEG) * DEG
  };
}

const f = 1 / 298.3;
const eeFromFlattening = 2 * f - f * f;

const validation = {
  generatedAt: new Date().toISOString(),
  runtime: { node: process.version, platform: process.platform },
  constants: {
    PI: {
      value: PI,
      mathPi: Math.PI,
      absoluteDifference: Math.abs(PI - Math.PI)
    },
    X_PI: {
      value: X_PI,
      formula: 'PI * 3000 / 180',
      recomputed: (Math.PI * 3000) / 180,
      absoluteDifference: Math.abs(X_PI - (Math.PI * 3000) / 180)
    },
    KRASOVSKY_A: {
      value: A,
      unit: 'metre',
      epsg: 'EPSG:7024',
      inverseFlattening: 298.3
    },
    KRASOVSKY_EE: {
      value: EE,
      recomputedFromFlattening: eeFromFlattening,
      absoluteDifference: Math.abs(EE - eeFromFlattening),
      relativeDifference: Math.abs(EE - eeFromFlattening) / EE
    }
  },
  chinaBounds: {
    value: CHINA_BOUNDS,
    comparedWithPublishedExtremes: {
      west: {
        code: CHINA_BOUNDS.minLng,
        reference: 73.5,
        paddingDegrees: CHINA_BOUNDS.minLng - 73.5
      },
      east: {
        code: CHINA_BOUNDS.maxLng,
        reference: 134.76889,
        paddingDegrees: CHINA_BOUNDS.maxLng - 134.76889
      },
      south: {
        code: CHINA_BOUNDS.minLat,
        reference: 3.97389,
        paddingDegrees: CHINA_BOUNDS.minLat - 3.97389
      },
      north: {
        code: CHINA_BOUNDS.maxLat,
        reference: 53.55,
        paddingDegrees: CHINA_BOUNDS.maxLat - 53.55
      }
    },
    caveat:
      'A rectangle is not a national border. It includes parts of Mongolia, Russia, India, Kazakhstan and other neighbours.'
  },
  radii: [0, 23.1291, 30, 39.915, 45, 53.55].map(radiiAt),
  offsetField: null,
  boundaryDiscontinuity: [],
  inverse: null,
  bd09RoundTrip: null
};

const random = makeRandom(20261218);
const samples = [];
for (let i = 0; i < 100000; i += 1) {
  samples.push([
    CHINA_BOUNDS.minLng + random() * (CHINA_BOUNDS.maxLng - CHINA_BOUNDS.minLng),
    CHINA_BOUNDS.minLat + random() * (CHINA_BOUNDS.maxLat - CHINA_BOUNDS.minLat)
  ]);
}

let offsetMin = Infinity;
let offsetMax = 0;
let offsetSum = 0;
for (const point of samples) {
  const gcj = coordtransform.wgs84togcj02(...point);
  const shift = distanceMeters(point, gcj);
  offsetMin = Math.min(offsetMin, shift);
  offsetMax = Math.max(offsetMax, shift);
  offsetSum += shift;
}
validation.offsetField = {
  sampleCount: samples.length,
  minMeters: offsetMin,
  maxMeters: offsetMax,
  meanMeters: offsetSum / samples.length,
  note: 'Samples are uniformly distributed over the coarse China rectangle, not over land or population.'
};

const edges = [
  { name: 'west', point: [CHINA_BOUNDS.minLng, 40] },
  { name: 'east', point: [CHINA_BOUNDS.maxLng, 40] },
  { name: 'south', point: [100, CHINA_BOUNDS.minLat] },
  { name: 'north', point: [110, CHINA_BOUNDS.maxLat] }
];
for (const edge of edges) {
  const inside = [edge.point[0], edge.point[1]];
  const outside = [edge.point[0], edge.point[1]];
  if (edge.name === 'west') {
    inside[0] = edge.point[0] + 1e-9;
    outside[0] = edge.point[0] - 1e-9;
  } else if (edge.name === 'east') {
    inside[0] = edge.point[0] - 1e-9;
    outside[0] = edge.point[0] + 1e-9;
  } else if (edge.name === 'south') {
    inside[1] = edge.point[1] + 1e-9;
    outside[1] = edge.point[1] - 1e-9;
  } else {
    inside[1] = edge.point[1] - 1e-9;
    outside[1] = edge.point[1] + 1e-9;
  }
  const insideGcj = coordtransform.wgs84togcj02(...inside);
  const outsideGcj = coordtransform.wgs84togcj02(...outside);
  validation.boundaryDiscontinuity.push({
    edge: edge.name,
    insidePoint: inside,
    outsidePoint: outside,
    insideOffsetMeters: distanceMeters(inside, insideGcj),
    jumpMeters: distanceMeters(insideGcj, outsideGcj)
  });
}

const oneStepErrors = [];
const exactErrors = [];
for (const point of samples) {
  const gcj = coordtransform.wgs84togcj02(...point);
  const oneStep = coordtransform.gcj02towgs84(...gcj);
  const exact = coordtransform.gcj02towgs84Exact(...gcj);
  oneStepErrors.push(distanceMeters(coordtransform.wgs84togcj02(...oneStep), gcj));
  exactErrors.push(distanceMeters(coordtransform.wgs84togcj02(...exact), gcj));
}
oneStepErrors.sort((a, b) => a - b);
exactErrors.sort((a, b) => a - b);

function summarize(errors) {
  const sum = errors.reduce((acc, value) => acc + value, 0);
  const thresholds = [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 3, 4, 5];
  const cdf = thresholds.map((threshold) => ({
    thresholdMeters: threshold,
    percent: (errors.filter((value) => value <= threshold).length / errors.length) * 100
  }));
  return {
    meanMeters: sum / errors.length,
    p50Meters: percentile(errors, 50),
    p95Meters: percentile(errors, 95),
    p99Meters: percentile(errors, 99),
    maxMeters: errors[errors.length - 1],
    cdf
  };
}

validation.inverse = {
  sampleCount: samples.length,
  oneStep: summarize(oneStepErrors),
  exact: summarize(exactErrors),
  note: 'Residual is measured by forwarding the inverse result again and comparing with the input GCJ-02 point.'
};

let bdMax = 0;
let bdSum = 0;
for (const point of samples) {
  const bd = coordtransform.gcj02tobd09(...point);
  const back = coordtransform.bd09togcj02(...bd);
  const error = distanceMeters(point, back);
  bdMax = Math.max(bdMax, error);
  bdSum += error;
}
validation.bd09RoundTrip = {
  sampleCount: samples.length,
  meanMeters: bdSum / samples.length,
  maxMeters: bdMax
};

const outputDir = path.join(__dirname, '..', 'docs', 'data');
fs.mkdirSync(outputDir, { recursive: true });
const outputPath = path.join(outputDir, 'parameter-validation.json');
fs.writeFileSync(outputPath, `${JSON.stringify(validation, null, 2)}\n`);

console.log('coordtransform parameter validation');
console.log('-----------------------------------');
console.log(`PI - Math.PI: ${validation.constants.PI.absoluteDifference}`);
console.log(
  `ee - (2f - f^2): ${validation.constants.KRASOVSKY_EE.absoluteDifference} (relative ${validation.constants.KRASOVSKY_EE.relativeDifference})`
);
console.log(
  `GCJ-02 offset: min ${offsetMin.toFixed(2)} m, mean ${(offsetSum / samples.length).toFixed(2)} m, max ${offsetMax.toFixed(2)} m`
);
console.log(
  `one-step inverse: mean ${validation.inverse.oneStep.meanMeters.toFixed(3)} m, p95 ${validation.inverse.oneStep.p95Meters.toFixed(3)} m, max ${validation.inverse.oneStep.maxMeters.toFixed(3)} m`
);
console.log(
  `exact inverse: mean ${validation.inverse.exact.meanMeters.toFixed(6)} m, max ${validation.inverse.exact.maxMeters.toFixed(6)} m`
);
for (const edge of validation.boundaryDiscontinuity) {
  console.log(`boundary ${edge.edge}: jump ${edge.jumpMeters.toFixed(2)} m`);
}
console.log(`wrote ${path.relative(process.cwd(), outputPath)}`);
