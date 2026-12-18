'use strict';

/**
 * Run with: node examples/node.js
 * Coordinates are decimal degrees in [longitude, latitude] order.
 */

const coordtransform = require('../index.js');

const input = [116.404, 39.915];

const rows = [
  { conversion: 'GCJ-02 -> BD-09', result: coordtransform.gcj02tobd09(...input) },
  { conversion: 'BD-09 -> GCJ-02', result: coordtransform.bd09togcj02(...input) },
  { conversion: 'WGS-84 -> GCJ-02', result: coordtransform.wgs84togcj02(...input) },
  {
    conversion: 'GCJ-02 -> WGS-84 (one-step)',
    result: coordtransform.gcj02towgs84Approx(...input)
  },
  { conversion: 'WGS-84 -> BD-09', result: coordtransform.wgs84tobd09(...input) },
  { conversion: 'BD-09 -> WGS-84 (approximate)', result: coordtransform.bd09towgs84(...input) },
  {
    conversion: 'BD-09 -> WGS-84 (iterative)',
    result: coordtransform.bd09towgs84Iterative(...input)
  }
];

for (const row of rows) {
  console.log(`${row.conversion}: [${row.result.map((value) => value.toFixed(8)).join(', ')}]`);
}

const gcj = coordtransform.wgs84togcj02(...input);
const oneStep = coordtransform.gcj02towgs84Approx(...gcj);
const exact = coordtransform.gcj02towgs84Iterative(...gcj);
console.log('one-step inverse:', oneStep);
console.log('exact inverse:', exact);
console.log('input inside coarse China box:', !coordtransform.out_of_china(...input));
