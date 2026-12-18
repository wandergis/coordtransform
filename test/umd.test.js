'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');

test('browser UMD global exposes conversion and grid APIs', () => {
  const context = { self: {} };
  const source = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
  vm.runInNewContext(source, context);
  const ct = context.self.coordtransform;

  assert.equal(typeof ct, 'object');
  assert.equal(ct.isInChina(115, 10), true);
  assert.equal(ct.isInChina(139.6917, 35.6895), false);
  assert.equal(ct.out_of_china(0, 0), true);
  assert.equal(ct.getGridInfo().leafCount, 299);
  const gcj = ct['wgs84' + 'togcj02'](116.404, 39.915);
  assert.equal(gcj[0], 116.41024449916938);
  assert.equal(gcj[1], 39.91640428150164);
});

test('browser UMD global for the china subpath is standalone', () => {
  const context = { self: {} };
  const source = fs.readFileSync(path.join(root, 'lib', 'china-grid.js'), 'utf8');
  vm.runInNewContext(source, context);
  const china = context.self.coordtransformChina;

  assert.equal(china.isInChina(116.404, 39.915), true);
  assert.equal(china.isInChina(139.6917, 35.6895), false);
  assert.equal(china.getGridInfo().leafCount, 299);
});
