#!/usr/bin/env node
'use strict';

/**
 * Evaluate the adaptive bbox point-in-China grid against the DataV country
 * polygon and the current rectangle predicate.
 *
 * Writes:
 *   docs/data/china-grid-benchmark.json
 *   docs/assets/china-bbox-grid.svg
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const coordtransform = require('../index.js');
const {
  buildChinaGrid,
  loadCountryGeometry,
  loadSeaFillGeometry,
  mergeGeometries,
  normalizePolygons,
  createPointInChina
} = require('./build-china-grid.js');
const chinaGrid = require('../lib/china-grid.js');

const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(ROOT, 'data', 'source', 'datav-100000.json');
const SEA_FILL = path.join(ROOT, 'data', 'source', 'south-china-sea-fill.geojson');
const OUTPUT_JSON = path.join(ROOT, 'docs', 'data', 'china-grid-benchmark.json');
const OUTPUT_SVG = path.join(ROOT, 'docs', 'assets', 'china-bbox-grid.svg');
const OUTPUT_SVG_EN = path.join(ROOT, 'docs', 'assets', 'china-bbox-grid.en.svg');
const SAMPLE_COUNT = 200000;
const SPEED_COUNT = 500000;

function makeRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function queryGrid(grid, lng, lat) {
  const b = grid.bbox;
  if (!(lng >= b[0] && lng <= b[2] && lat >= b[1] && lat <= b[3])) return false;
  let minX = b[0];
  let minY = b[1];
  let maxX = b[2];
  let maxY = b[3];
  let node = 0;
  for (let depth = 0; depth < grid.maxDepth; depth += 1) {
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const east = lng >= midX;
    const north = lat >= midY;
    const slot = node * 4 + (east ? (north ? 3 : 1) : north ? 2 : 0);
    const child = grid.children[slot];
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

function classify(predicate, samples, truth) {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const actual = predicate(samples[i][0], samples[i][1]);
    const expected = truth[i];
    if (actual && expected) tp += 1;
    else if (actual && !expected) fp += 1;
    else if (!actual && expected) fn += 1;
    else tn += 1;
  }
  return {
    tp,
    fp,
    fn,
    tn,
    precision: tp + fp === 0 ? 0 : tp / (tp + fp),
    recall: tp + fn === 0 ? 0 : tp / (tp + fn),
    falsePositiveRate: fp / samples.length,
    falseNegativeRate: fn / samples.length
  };
}

function measureSpeed(predicate, points) {
  let sink = 0;
  for (let i = 0; i < 20000; i += 1) sink += predicate(points[i][0], points[i][1]) ? 1 : 0;
  const start = performance.now();
  for (let i = 0; i < points.length; i += 1) sink += predicate(points[i][0], points[i][1]) ? 1 : 0;
  const elapsedMs = performance.now() - start;
  return {
    sampleCount: points.length,
    elapsedMs,
    operationsPerSecond: (points.length * 1000) / elapsedMs,
    sink
  };
}

function collectLeaves(grid) {
  const leaves = [];
  function walk(node, depth, bounds) {
    for (let slot = 0; slot < 4; slot += 1) {
      const child = grid.children[node * 4 + slot];
      const east = slot === 1 || slot === 3;
      const north = slot === 2 || slot === 3;
      const midX = (bounds[0] + bounds[2]) / 2;
      const midY = (bounds[1] + bounds[3]) / 2;
      const childBounds = [
        east ? midX : bounds[0],
        north ? midY : bounds[1],
        east ? bounds[2] : midX,
        north ? bounds[3] : midY
      ];
      if (child === 0) {
        leaves.push({ depth: depth + 1, bounds: childBounds });
      } else if (child > 0) {
        walk(child, depth + 1, childBounds);
      }
    }
  }
  walk(0, 0, grid.bbox);
  return leaves;
}

function ringPath(rings, mapX, mapY) {
  const parts = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 1) {
      const x = mapX(ring[i][0]).toFixed(1);
      const y = mapY(ring[i][1]).toFixed(1);
      parts.push(`${i === 0 ? 'M' : 'L'}${x},${y}`);
    }
    parts.push('Z');
  }
  return parts.join('');
}

function renderSvg(grid, geometry, leaves, language = 'zh') {
  const zh = language !== 'en';
  const labels = zh
    ? {
        title: `中国范围自适应 bbox 网格（depth=${grid.maxDepth}）`,
        subtitle: `内部大格 + 边界细分；${grid.leafCount} 个叶子 bbox，其中边界格 ${grid.boundaryLeafCount} 个`,
        interior: `内部格（depth < ${grid.maxDepth}）`,
        boundary: `边界格（depth = ${grid.maxDepth}）`,
        footer: `数据：DataV GeoAtlas 100000.json + 九段线范围填充（GCJ-02）；网格深度 ${grid.maxDepth}；最大单元约 ${grid.cellSizeDegrees[0].toFixed(3)}° × ${grid.cellSizeDegrees[1].toFixed(3)}°。`,
        aria: '中国范围自适应 bbox 网格'
      }
    : {
        title: `Adaptive China bbox grid (depth=${grid.maxDepth})`,
        subtitle: `Large interior cells + boundary subdivision; ${grid.leafCount} leaf boxes, including ${grid.boundaryLeafCount} boundary cells`,
        interior: `Interior cells (depth < ${grid.maxDepth})`,
        boundary: `Boundary cells (depth = ${grid.maxDepth})`,
        footer: `Data: DataV GeoAtlas 100000.json + nine-dash line fill (GCJ-02); depth ${grid.maxDepth}; max cell ~${grid.cellSizeDegrees[0].toFixed(3)}° × ${grid.cellSizeDegrees[1].toFixed(3)}°.`,
        aria: 'Adaptive China bbox grid'
      };
  const width = 780;
  const height = 690;
  const left = 60;
  const top = 56;
  const plotWidth = 650;
  const plotHeight = 530;
  const b = grid.bbox;
  const mapX = (lng) => left + ((lng - b[0]) / (b[2] - b[0])) * plotWidth;
  const mapY = (lat) => top + ((b[3] - lat) / (b[3] - b[1])) * plotHeight;
  const polygons = normalizePolygons(geometry);
  const outline = polygons.map((polygon) => ringPath(polygon.rings, mapX, mapY)).join('');

  const body = [];
  body.push(
    `<rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff"/>`,
    `<text x="${left}" y="30" font-family="'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif" font-size="19" font-weight="600" fill="#1f2937">${labels.title}</text>`,
    `<text x="${left}" y="49" font-family="'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif" font-size="12" fill="#6b7280">${labels.subtitle}</text>`,
    `<path d="${outline}" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.8" fill-rule="evenodd"/>`
  );

  // Draw cells as two grouped paths (interior vs boundary) to keep the SVG compact.
  const interiorPath = [];
  const boundaryPath = [];
  for (const leaf of leaves) {
    const x0 = mapX(leaf.bounds[0]);
    const x1 = mapX(leaf.bounds[2]);
    const y0 = mapY(leaf.bounds[3]);
    const y1 = mapY(leaf.bounds[1]);
    const segment = `M${x0.toFixed(1)},${y0.toFixed(1)}h${(x1 - x0).toFixed(1)}v${(y1 - y0).toFixed(1)}h${(x0 - x1).toFixed(1)}Z`;
    if (leaf.depth >= grid.maxDepth) boundaryPath.push(segment);
    else interiorPath.push(segment);
  }
  body.push(
    `<path d="${interiorPath.join('')}" fill="rgba(37,99,235,0.08)" stroke="#2563eb" stroke-width="0.7" stroke-opacity="0.6"/>`,
    `<path d="${boundaryPath.join('')}" fill="rgba(234,88,12,0.10)" stroke="#ea580c" stroke-width="0.45" stroke-opacity="0.75"/>`
  );

  body.push(
    `<rect x="${left}" y="${top}" width="${plotWidth}" height="${plotHeight}" fill="none" stroke="#9ca3af" stroke-width="1"/>`
  );
  for (let lng = 80; lng <= 130; lng += 10) {
    const x = mapX(lng);
    body.push(
      `<line x1="${x}" y1="${top}" x2="${x}" y2="${top + plotHeight}" stroke="#9ca3af" stroke-width="0.6" stroke-dasharray="3 4" opacity="0.5"/>`,
      `<text x="${x}" y="${top + plotHeight + 20}" font-family="sans-serif" font-size="11" fill="#6b7280" text-anchor="middle">${lng}°E</text>`
    );
  }
  for (let lat = 10; lat <= 50; lat += 10) {
    const y = mapY(lat);
    body.push(
      `<line x1="${left}" y1="${y}" x2="${left + plotWidth}" y2="${y}" stroke="#9ca3af" stroke-width="0.6" stroke-dasharray="3 4" opacity="0.5"/>`,
      `<text x="${left - 10}" y="${y + 4}" font-family="sans-serif" font-size="11" fill="#6b7280" text-anchor="end">${lat}°N</text>`
    );
  }

  const legendY = top + plotHeight + 36;
  body.push(
    `<rect x="${left}" y="${legendY - 10}" width="16" height="10" fill="rgba(37,99,235,0.08)" stroke="#2563eb" stroke-width="0.7"/>`,
    `<text x="${left + 22}" y="${legendY}" font-family="sans-serif" font-size="11" fill="#374151">${labels.interior.replace('<', '&lt;')}</text>`,
    `<rect x="${left + 190}" y="${legendY - 10}" width="16" height="10" fill="rgba(234,88,12,0.10)" stroke="#ea580c" stroke-width="0.55"/>`,
    `<text x="${left + 212}" y="${legendY}" font-family="sans-serif" font-size="11" fill="#374151">${labels.boundary}</text>`
  );
  body.push(
    `<text x="${left}" y="${height - 18}" font-family="'Noto Sans SC','PingFang SC',sans-serif" font-size="11" fill="#6b7280">${labels.footer}</text>`
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${labels.aria}"><title>${labels.aria}</title>${body.join('\n')}</svg>\n`;
}

function main() {
  const countryGeometry = loadCountryGeometry(SOURCE);
  const seaFillGeometry = loadSeaFillGeometry(SEA_FILL);
  const geometry = mergeGeometries([countryGeometry, seaFillGeometry]);
  const polygons = normalizePolygons(geometry);
  const pointInChina = createPointInChina(polygons);
  const bbox = [
    Math.min(...polygons.map((p) => p.bbox[0])),
    Math.min(...polygons.map((p) => p.bbox[1])),
    Math.max(...polygons.map((p) => p.bbox[2])),
    Math.max(...polygons.map((p) => p.bbox[3]))
  ];

  const random = makeRandom(20261218);
  const samples = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    samples.push([
      bbox[0] + random() * (bbox[2] - bbox[0]),
      bbox[1] + random() * (bbox[3] - bbox[1])
    ]);
  }
  const truth = samples.map((point) => pointInChina(point[0], point[1]));
  const speedPoints = [];
  const speedRandom = makeRandom(42);
  for (let i = 0; i < SPEED_COUNT; i += 1) {
    speedPoints.push([
      bbox[0] + speedRandom() * (bbox[2] - bbox[0]),
      bbox[1] + speedRandom() * (bbox[3] - bbox[1])
    ]);
  }

  const currentBbox = (lng, lat) => !coordtransform.out_of_china(lng, lat);
  const currentClassification = classify(currentBbox, samples, truth);
  const currentSpeed = measureSpeed(currentBbox, speedPoints);

  const depthResults = [];
  for (const maxDepth of [4, 5, 6, 7, 8, 9]) {
    const grid = buildChinaGrid(geometry, { maxDepth });
    const classification = classify((lng, lat) => queryGrid(grid, lng, lat), samples, truth);
    const speed = measureSpeed((lng, lat) => queryGrid(grid, lng, lat), speedPoints);
    depthResults.push({
      maxDepth,
      internalNodeCount: grid.internalNodeCount,
      leafCount: grid.leafCount,
      insideLeafCount: grid.insideLeafCount,
      boundaryLeafCount: grid.boundaryLeafCount,
      leafDepthCounts: grid.leafDepthCounts,
      cellSizeDegrees: grid.cellSizeDegrees,
      childrenJsonBytes: Buffer.byteLength(JSON.stringify(grid.children)),
      classification,
      speed
    });
  }

  const builtInfo = chinaGrid.getGridInfo();
  const builtClassification = classify((lng, lat) => chinaGrid.isInChina(lng, lat), samples, truth);
  const builtSpeed = measureSpeed((lng, lat) => chinaGrid.isInChina(lng, lat), speedPoints);
  const polygonSpeed = measureSpeed(
    (lng, lat) => pointInChina(lng, lat),
    speedPoints.slice(0, Math.min(50000, speedPoints.length))
  );

  const fillPolygons = normalizePolygons(seaFillGeometry);
  const pointInSeaFill = createPointInChina(fillPolygons);
  const fillBbox = fillPolygons.reduce(
    (acc, polygon) => [
      Math.min(acc[0], polygon.bbox[0]),
      Math.min(acc[1], polygon.bbox[1]),
      Math.max(acc[2], polygon.bbox[2]),
      Math.max(acc[3], polygon.bbox[3])
    ],
    [Infinity, Infinity, -Infinity, -Infinity]
  );
  const coverageRandom = makeRandom(777);
  let nineDashSampleCount = 0;
  let nineDashMissed = 0;
  while (nineDashSampleCount < 10000) {
    const lng = fillBbox[0] + coverageRandom() * (fillBbox[2] - fillBbox[0]);
    const lat = fillBbox[1] + coverageRandom() * (fillBbox[3] - fillBbox[1]);
    if (!pointInSeaFill(lng, lat)) continue;
    nineDashSampleCount += 1;
    if (!chinaGrid.isInChina(lng, lat)) nineDashMissed += 1;
  }

  const output = {
    generatedAt: new Date().toISOString(),
    runtime: {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      cpu: os.cpus()[0] ? os.cpus()[0].model : 'unknown'
    },
    source: {
      name: 'DataV GeoAtlas 100000.json + nine-dash fill',
      url: 'https://geo.datav.aliyun.com/areas_v3/bound/100000.json',
      coordinateSystem: 'GCJ-02',
      polygonCount: polygons.length,
      nineDashFill: true
    },
    reference:
      'Even-odd point-in-polygon over DataV country MultiPolygon plus the derived nine-dash interior fill polygon.',
    nineDashCoverage: {
      sampleCount: nineDashSampleCount,
      missed: nineDashMissed,
      coverage: (nineDashSampleCount - nineDashMissed) / nineDashSampleCount
    },
    sampleCount: SAMPLE_COUNT,
    speedSampleCount: SPEED_COUNT,
    truthInsideCount: truth.filter(Boolean).length,
    currentBbox: {
      classification: currentClassification,
      speed: currentSpeed
    },
    depths: depthResults,
    builtGrid: {
      info: builtInfo,
      classification: builtClassification,
      speed: builtSpeed
    },
    polygonReferenceSpeed: polygonSpeed
  };

  fs.mkdirSync(path.dirname(OUTPUT_JSON), { recursive: true });
  fs.mkdirSync(path.dirname(OUTPUT_SVG), { recursive: true });
  fs.writeFileSync(OUTPUT_JSON, `${JSON.stringify(output, null, 2)}\n`);

  const builtGrid = buildChinaGrid(geometry, {
    maxDepth: builtInfo.maxDepth,
    nineDashFill: builtInfo.nineDashFill
  });
  const leaves = collectLeaves(builtGrid);
  fs.writeFileSync(OUTPUT_SVG, renderSvg(builtGrid, geometry, leaves, 'zh'));
  fs.writeFileSync(OUTPUT_SVG_EN, renderSvg(builtGrid, geometry, leaves, 'en'));

  console.log(
    `current bbox: precision=${(currentClassification.precision * 100).toFixed(1)}% ` +
      `recall=${(currentClassification.recall * 100).toFixed(1)}% ` +
      `speed=${Math.round(currentSpeed.operationsPerSecond).toLocaleString()} ops/s`
  );
  for (const result of depthResults) {
    console.log(
      `depth=${result.maxDepth} leaves=${result.leafCount} ` +
        `precision=${(result.classification.precision * 100).toFixed(1)}% ` +
        `recall=${(result.classification.recall * 100).toFixed(1)}% ` +
        `speed=${Math.round(result.speed.operationsPerSecond).toLocaleString()} ops/s ` +
        `children=${result.childrenJsonBytes} B`
    );
  }
  console.log(
    `polygon reference speed=${Math.round(polygonSpeed.operationsPerSecond).toLocaleString()} ops/s`
  );
  console.log(`wrote ${path.relative(process.cwd(), OUTPUT_JSON)}`);
  console.log(`wrote ${path.relative(process.cwd(), OUTPUT_SVG)}`);
  console.log(`wrote ${path.relative(process.cwd(), OUTPUT_SVG_EN)}`);
}

if (require.main === module) main();
