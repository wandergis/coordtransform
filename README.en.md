![coordtransform](docs/assets/readme-banner.svg)

**English** · [Chinese](README.md)

`coordtransform` converts coordinates between **WGS-84**, **GCJ-02** (China's "Mars coordinates")
and **BD-09** (Baidu coordinates), with fast point-in-China checks.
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
import coordtransform, { wgs84togcj02, gcj02towgs84 } from 'coordtransform';

const gcj = wgs84togcj02(116.404, 39.915);
const wgs = gcj02towgs84(gcj[0], gcj[1]);
```

Browser:

```html
<script src="index.js"></script>
<script>
  const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
  const wgs = coordtransform.gcj02towgs84(gcj[0], gcj[1]);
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

## Online map tool

![coordtransform map tool](docs/assets/examples-map.png)

Live demo: [https://wandergis.github.io/coordtransform/](https://wandergis.github.io/coordtransform/)

Includes MapLibre basemap switching, GCJ-02 / WGS-84 conversion, map point picking, and CSV / GeoJSON / JSON upload with source-CRS comparison, target-CRS conversion and export.

## What it covers

| Capability            | API                                                                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Coordinate conversion | `wgs84togcj02`, `gcj02towgs84`, `gcj02towgs84Exact`, `gcj02tobd09`, `bd09togcj02`, `wgs84tobd09`, `bd09towgs84`, `bd09towgs84Iterative` |
| China range           | `isInChina`, `contains` (grid); `out_of_china` keeps legacy rectangle behavior                                                          |
| Other                 | `constants` read-only values                                                                                                            |

## Point-in-China check

![China range grid](docs/assets/china-bbox-grid.en.svg)

The grid covers China and the sea area inside the nine-dash line, and expects **GCJ-02**
input. It is a coarse range approximation: near the boundary it can accept a few points
outside. `out_of_china` keeps the legacy rectangle behavior.

```js
const { isInChina } = require('coordtransform/china');

isInChina(116.404, 39.915); // true — Beijing
isInChina(115, 10); // true — inside the nine-dash line fill
isInChina(139.6917, 35.6895); // false — Tokyo
```

## Accuracy and limitations

- The **WGS-84 → GCJ-02 offset of 19.84–709.42 m is a nonlinear encryption offset
  (the GCJ-02 obfuscation rule), not a conversion error in this library**.
- GCJ-02 and BD-09 have no public official algorithm specification; this library uses the
  widely used de facto reverse-engineered formula. Validate against authoritative map
  services or surveyed control points for production-critical work.
- `gcj02towgs84` one-step approximation has mean residual 0.823 m and max 4.778 m;
  `gcj02towgs84Exact` iterative inverse has max residual about `5.4 × 10⁻⁷ m`; BD-09
  round-trip max error is about 0.222 m.

## Documentation

- [`docs/parameters.md`](docs/parameters.md) — constants, units, formulas and sources
- [`docs/accuracy.en.md`](docs/accuracy.en.md) — error definitions, inverse methods and compatibility
- [`docs/point-in-china.en.md`](docs/point-in-china.en.md) — China grid construction and trade-offs
- [`examples/`](examples/) — Node.js example and MapLibre map demo

## Development

Runtime supports Node.js >= 14. Development and test tooling require Node.js >= 20.19
(Node 22 is recommended; see `.nvmrc`).

```bash
npm install
npm test
npm run lint
npm run test:types
```

See [`CONTRIBUTING.md`](CONTRIBUTING.md).

## License

Released under the [MIT License](LICENSE).
