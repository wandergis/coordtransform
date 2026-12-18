# coordtransform

[English](README.md) | [Chinese](README.zh-CN.md)

[![npm version](https://img.shields.io/npm/v/coordtransform.svg)](https://www.npmjs.com/package/coordtransform)
[![CI](https://github.com/wandergis/coordtransform/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/wandergis/coordtransform/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A zero-dependency JavaScript library for converting coordinates between WGS-84, GCJ-02
(China's "Mars coordinates") and BD-09 (Baidu coordinates), with an optional fast
point-in-China predicate backed by an adaptive bbox grid.

## What it does

- Converts between **WGS-84**, **GCJ-02** and **BD-09** in decimal degrees.
- Works in CommonJS, ESM, browsers via a UMD `<script>` tag, and TypeScript projects.
- Provides `gcj02towgs84Iterative` when sub-metre inverse consistency is required.
- Provides `coordtransform/china` for fast point-in-China checks, including the nine-dash
  line interior fill.
- Has zero runtime dependencies; the core browser file is self-contained.

## Quick start

```bash
npm install coordtransform
```

CommonJS:

```js
const coordtransform = require('coordtransform');

const wgsToGcj = coordtransform.wgs84togcj02(116.404, 39.915);
const gcjToWgs = coordtransform.gcj02towgs84Approx(116.404, 39.915);
const bd = coordtransform.gcj02tobd09(116.404, 39.915);
```

ESM:

```js
import coordtransform, { wgs84togcj02, gcj02towgs84Iterative } from 'coordtransform';

const gcj = wgs84togcj02(116.404, 39.915);
const wgs = gcj02towgs84Iterative(gcj[0], gcj[1]);
```

Browser:

```html
<script src="index.js"></script>
<script>
  const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
  console.log(gcj);
</script>
```

All functions take `(lng, lat)` in decimal degrees and return `[lng, lat]`.

### Example output

With input `(116.404, 39.915)`:

```js
coordtransform.bd09togcj02(116.404, 39.915); // [116.39762729119315, 39.90865673957631]
coordtransform.gcj02tobd09(116.404, 39.915); // [116.41036949371029, 39.92133699351022]
coordtransform.wgs84togcj02(116.404, 39.915); // [116.41024449916938, 39.91640428150164]
coordtransform.gcj02towgs84Approx(116.404, 39.915); // [116.39775550083061, 39.91359571849836]
```

## Supported conversions

| From / To  | WGS-84                                        | GCJ-02         | BD-09         |
| ---------- | --------------------------------------------- | -------------- | ------------- |
| **WGS-84** | —                                             | `wgs84togcj02` | `wgs84tobd09` |
| **GCJ-02** | `gcj02towgs84Approx`, `gcj02towgs84Iterative` | —              | `gcj02tobd09` |
| **BD-09**  | `bd09towgs84`                                 | `bd09togcj02`  | —             |

The Chinese point-in-China predicate is available as:

```js
const { isInChina, contains, isOutOfChina, getGridInfo } = require('coordtransform/china');

isInChina(116.404, 39.915); // true
isInChina(139.6917, 35.6895); // false
isInChina(115, 10); // true (inside the nine-dash line fill)
```

The main package also exposes `out_of_china`, `isInChina`, `contains`, `isOutOfChina`
and `getGridInfo`; `out_of_china` and the coordinate conversions use the same grid.

Legacy inverse names `gcj02towgs84` and `gcj02towgs84Exact` remain as deprecated aliases
for `gcj02towgs84Approx` and `gcj02towgs84Iterative`.

## Accuracy and limitations

### WGS-84 to GCJ-02: offset versus error

WGS-84 to GCJ-02 applies an intentional nonlinear offset. Across 44,748 sampled points
inside the China grid, the offset magnitude is **22.92–696.99 m** (mean **420.17 m**).
This is the GCJ-02 offset itself, not a conversion error; a WGS-84 coordinate and its
GCJ-02 counterpart are expected to be hundreds of metres apart.

There is no public official specification for GCJ-02 or BD-09. The library implements the
widely used de facto reverse-engineered formula, so its absolute error against the
undisclosed official algorithm cannot be measured. Validate against authoritative map
services or surveyed control points for production-critical work.

### Inverse and round-trip errors

The approximation error in this library is in the **GCJ-02 → WGS-84** and BD-09 inverse
paths, not in the forward WGS-84 → GCJ-02 offset:

| Operation                               |         Mean |          P95 |          Max | Notes                                                                           |
| --------------------------------------- | -----------: | -----------: | -----------: | ------------------------------------------------------------------------------- |
| `gcj02towgs84Approx` (one-step inverse) |      0.921 m |      2.341 m |      4.250 m | Residual measured by forwarding again and comparing with the input GCJ-02 point |
| `gcj02towgs84Iterative`                 | 2.5 × 10⁻⁸ m | 1.0 × 10⁻⁷ m | 5.4 × 10⁻⁷ m | Fixed-point numerical inverse                                                   |
| `gcj02tobd09` → `bd09togcj02`           |      0.057 m |            — |      0.220 m | BD-09 round trip                                                                |

The one-step inverse residual grows at higher latitudes because the longitude scale changes
with `cos(latitude)`. Use `gcj02towgs84Iterative` when sub-metre consistency matters. The
current default remains the historical one-step formula.

### China extent grid

Starting with **3.0.0**, `out_of_china` (and the GCJ-02 gating in coordinate conversions)
uses an adaptive bbox grid generated from the DataV GeoAtlas country boundary plus a
derived nine-dash line interior fill, replacing the legacy rectangle:

- root bbox: `[73.5023, 3.3971, 135.0957, 53.5633]`, coordinates kept to 4 decimals;
- 5-level quadtree, 299 leaf bboxes, embedded data about 4.7 KB;
- max cell size about `1.9248° × 1.5677°` (about 174 km north-south);
- precision about **80.8%**, recall **100%** against the DataV boundary plus nine-dash fill;
- point query throughput about 14–17 million operations per second in the benchmark;
- ten thousand sampled points inside the nine-dash fill were all covered.

The grid is a coarse outer approximation. Points near the boundary can be accepted up to
one boundary cell beyond the DataV polygon. See
[`docs/point-in-china.md`](docs/point-in-china.md) for the data source, construction,
depth trade-offs and limitations.

The 3.0.0 grid-backed boundary is a breaking change for coordinate conversions near the
old rectangle border. Pin a 2.x version if you need the legacy rectangle behavior.

## Documentation

Implementation details and deeper checks live in the documentation:

- [`docs/parameters.md`](docs/parameters.md): constants, units, formulas, boundary notes and sources.
- [`docs/accuracy.md`](docs/accuracy.md): error definitions, inverse methods and compatibility notes.
- [`docs/point-in-china.md`](docs/point-in-china.md): DataV boundary processing, nine-dash fill and grid trade-offs.
- [`docs/degenerate-grid.md`](docs/degenerate-grid.md): evaluation of grid approximations for the GCJ-02 offset field.
- [`docs/assets/`](docs/assets/): generated diagrams and charts.
- [`examples/`](examples/): Node.js and browser examples.

## Development

Requires Node.js >= 20.19 (Node 22 is recommended; see `.nvmrc`).

```bash
npm install
npm test
npm run test:types
npm run lint
npm run format:check
npm run validate
npm run build:china-grid
npm run benchmark:china-grid
```

More contributor details are in [`CONTRIBUTING.md`](CONTRIBUTING.md), with behavior
guidelines in [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) and security reporting in
[`SECURITY.md`](SECURITY.md).

## Citation

```bibtex
@misc{coordtransform,
  author = {Wandergis},
  title = {coordtransform: Coordinate conversion between WGS-84, GCJ-02 and BD-09},
  year = {2015--2026},
  url = {https://github.com/wandergis/coordtransform},
  note = {MIT License}
}
```

Machine-readable metadata is in [`CITATION.cff`](CITATION.cff).

## Related projects

- Python version: <https://github.com/wandergis/coordTransform_py>
- CLI / GeoJSON version: <https://github.com/wandergis/coordtransform-cli>
- Community Go version: <https://github.com/qichengzx/coordtransform>

## License

[MIT](LICENSE)
