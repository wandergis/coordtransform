![coordtransform](docs/assets/readme-banner.svg)

**English** · [Chinese](README.md)

`coordtransform` converts coordinates between **WGS-84**, **GCJ-02** (China's "Mars coordinates")
and **BD-09** (Baidu coordinates), with an adaptive bbox grid for fast point-in-China checks.
It has zero runtime dependencies and ships as CommonJS, ESM, browser UMD and TypeScript.

## Why this library exists

Map and location data in China commonly uses three coordinate systems:

| System     | Common source                                              | Notes                                                     |
| ---------- | ---------------------------------------------------------- | --------------------------------------------------------- |
| **WGS-84** | GPS devices, international maps, OpenStreetMap             | International standard                                    |
| **GCJ-02** | Amap, Tencent Map, Google Maps China, China-market devices | Encrypted offset coordinates used by Chinese map services |
| **BD-09**  | Baidu Maps, Baidu SDK                                      | Additional polar offset applied on top of GCJ-02          |

Using a GPS coordinate directly on a Chinese map, or overlaying coordinates from different
sources without conversion, produces offsets of hundreds of metres. A fast China-range
grid is also useful when filtering points by region. This library handles both jobs.

## Quick start

```bash
npm install coordtransform
```

CommonJS:

```js
const coordtransform = require('coordtransform');

const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
const wgs = coordtransform.gcj02towgs84(116.404, 39.915);
const bd = coordtransform.gcj02tobd09(116.404, 39.915);
```

ESM:

```js
import coordtransform, { wgs84togcj02, gcj02towgs84Exact } from 'coordtransform';

const gcj = wgs84togcj02(116.404, 39.915);
const wgs = gcj02towgs84Exact(gcj[0], gcj[1]);
```

Browser:

```html
<script src="index.js"></script>
<script>
  const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
  const wgs = coordtransform.gcj02towgs84Exact(gcj[0], gcj[1]);
</script>
```

All conversion functions take `(lng, lat)` and return `[lng, lat]` in decimal degrees.
Numeric strings are accepted; invalid input returns `[NaN, NaN]` without throwing.
`isInChina` returns `false` for invalid input.

Example with `(116.404, 39.915)`:

```js
coordtransform.bd09togcj02(116.404, 39.915); // [116.39762729119315, 39.90865673957631]
coordtransform.gcj02tobd09(116.404, 39.915); // [116.41036949371029, 39.92133699351022]
coordtransform.wgs84togcj02(116.404, 39.915); // [116.41024449916938, 39.91640428150164]
coordtransform.gcj02towgs84(116.404, 39.915); // [116.39775550083061, 39.91359571849836]
```

## What it covers

| Capability                   | API                                                                          |
| ---------------------------- | ---------------------------------------------------------------------------- |
| WGS-84 ↔ GCJ-02              | `wgs84togcj02`, `gcj02towgs84`, `gcj02towgs84Exact`                          |
| GCJ-02 ↔ BD-09               | `gcj02tobd09`, `bd09togcj02`                                                 |
| WGS-84 ↔ BD-09               | `wgs84tobd09`, `bd09towgs84`, `bd09towgs84Iterative`                         |
| Inverse accuracy options     | `gcj02towgs84` one-step approximation; `gcj02towgs84Exact` iterative inverse |
| Legacy rectangle range check | `out_of_china` (used by coordinate conversions; original behavior preserved) |
| Adaptive grid point check    | `isInChina`, `contains`, `getGridInfo`, and `coordtransform/china` subpath   |
| Read-only constants          | `constants` (`PI`, `X_PI`, `KRASOVSKY_A`, `KRASOVSKY_EE`, `CHINA_BOUNDS`)    |

`bd09towgs84` uses the one-step approximation; use `bd09towgs84Iterative` for higher accuracy.

## Point-in-China check

`isInChina` uses an adaptive bbox quadtree built from the DataV GeoAtlas China boundary
and a nine-dash line fill:

![Adaptive China bbox grid](docs/assets/china-bbox-grid.en.svg)

```js
const { isInChina, contains, getGridInfo } = require('coordtransform/china');

isInChina(116.404, 39.915); // true — Beijing
isInChina(139.6917, 35.6895); // false — Tokyo
isInChina(115, 10); // true — inside the nine-dash line fill
contains(115, 10); // true
getGridInfo().leafCount; // 299

// The grid expects GCJ-02 coordinates; convert WGS-84 first
const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
isInChina(gcj[0], gcj[1]); // true
```

The main `index.js` also exposes `isInChina`, `contains` and `getGridInfo`. Loading
`lib/china-grid.js` directly in a browser gives the `coordtransformChina` global.

The current grid has 5 levels and 299 leaf boxes, with a maximum cell of about
`1.9248° × 1.5677°`. It is a **coarse outer approximation**: near the boundary it can accept
points up to one boundary cell outside, so do not use it as an exact national border.
`out_of_china` keeps the legacy rectangle behavior and is independent from the grid.
See [`docs/point-in-china.en.md`](docs/point-in-china.en.md) for data source, construction
and trade-offs.

## Accuracy and limitations

- The **19.84–709.42 m offset of WGS-84 → GCJ-02 is a coordinate offset, not a conversion
  error**; the same location is hundreds of metres apart in the two systems.
- GCJ-02 and BD-09 have no public official algorithm specification. This library implements
  the widely used de facto reverse-engineered formula; absolute error against the
  undisclosed official algorithm cannot be measured. Validate against authoritative map
  services or surveyed control points for production-critical work.
- **Inverse transforms**: `gcj02towgs84` (one-step) has mean residual 0.823 m and max
  4.778 m; `gcj02towgs84Exact` (iterative) has max residual about `5.4 × 10⁻⁷ m`. BD-09
  round-trip max error is about 0.222 m.
- **China grid**: precision about 80.8% and recall 100% against the DataV boundary plus
  nine-dash fill; 100% coverage on sampled points inside the nine-dash fill.

Formulas, units, error statistics and verification are in
[`docs/parameters.md`](docs/parameters.md), [`docs/accuracy.en.md`](docs/accuracy.en.md)
and [`docs/point-in-china.en.md`](docs/point-in-china.en.md).

## Documentation

- [`docs/parameters.md`](docs/parameters.md) — constants, units, formulas, boundary notes and sources (Chinese)
- [`docs/accuracy.md`](docs/accuracy.md) — error definitions, inverse methods and compatibility ([English summary](docs/accuracy.en.md))
- [`docs/point-in-china.md`](docs/point-in-china.md) — DataV boundary, nine-dash fill and grid construction ([English summary](docs/point-in-china.en.md))
- [`docs/degenerate-grid.md`](docs/degenerate-grid.md) — evaluation of grid approximations for the GCJ-02 offset field (Chinese)
- [`docs/assets/`](docs/assets/) — diagrams and charts
- [`examples/`](examples/) — Node.js and browser examples

## Development

Runtime supports Node.js >= 18. Development and test tooling require Node.js >= 20.19
(Node 22 is recommended; see `.nvmrc`).

```bash
npm install
npm test
npm run lint
npm run test:types
```

See [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) and
[`SECURITY.md`](SECURITY.md).

## Citation and license

```bibtex
@misc{coordtransform,
  author = {Wandergis},
  title = {coordtransform: Coordinate conversion between WGS-84, GCJ-02 and BD-09},
  year = {2015--2026},
  url = {https://github.com/wandergis/coordtransform},
  note = {MIT License}
}
```

Citation metadata is in [`CITATION.cff`](CITATION.cff); the project is released under the
[MIT License](LICENSE).
