![coordtransform](docs/assets/readme-banner.svg)

**English** · [Chinese](README.zh-CN.md)

`coordtransform` converts coordinates between **WGS-84**, **GCJ-02** (China's "Mars coordinates")
and **BD-09** (Baidu coordinates). It also includes an adaptive bbox grid for fast
point-in-China checks. The library has no runtime dependencies and ships as CommonJS, ESM,
browser UMD and TypeScript declarations.

> **Version 3.0.0** adds the adaptive China grid as a public point-in-China predicate
> (`isInChina` / `coordtransform/china`). The original `out_of_china` rectangle and
> coordinate-conversion behavior are preserved. See [CHANGELOG.md](CHANGELOG.md).

## At a glance

|                        |                                                                             |
| ---------------------- | --------------------------------------------------------------------------- |
| **Coordinate systems** | WGS-84, GCJ-02, BD-09                                                       |
| **Input / output**     | `(lng, lat)` in decimal degrees → `[lng, lat]`                              |
| **Runtime**            | Zero runtime dependencies; Node.js >= 18; browsers via UMD                  |
| **Module formats**     | CommonJS, ESM, browser UMD/AMD, TypeScript                                  |
| **Inverse modes**      | Fast one-step approximation and iterative numerical inverse                 |
| **China range**        | Adaptive bbox grid built from DataV GeoAtlas boundary + nine-dash line fill |
| **Package size**       | Core `index.js` is self-contained; grid data is embedded                    |

## Quick start

```bash
npm install coordtransform
```

**CommonJS**

```js
const coordtransform = require('coordtransform');

const wgsToGcj = coordtransform.wgs84togcj02(116.404, 39.915);
const gcjToWgs = coordtransform.gcj02towgs84Approx(116.404, 39.915);
const bd = coordtransform.gcj02tobd09(116.404, 39.915);
```

**ESM**

```js
import coordtransform, { wgs84togcj02, gcj02towgs84Iterative } from 'coordtransform';

const gcj = wgs84togcj02(116.404, 39.915);
const wgs = gcj02towgs84Iterative(gcj[0], gcj[1]);
```

**Browser**

```html
<script src="index.js"></script>
<script>
  const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
  const wgs = coordtransform.gcj02towgs84Iterative(gcj[0], gcj[1]);
</script>
```

All conversion functions take `(lng, lat)` and return `[lng, lat]`. Numeric strings are
accepted; invalid input returns `[NaN, NaN]` rather than throwing. `isInChina` returns
`false` for invalid input.

### Example output

Input `(116.404, 39.915)`:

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

| Function                                                      | Purpose                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------ |
| `wgs84togcj02(lng, lat)`                                      | WGS-84 → GCJ-02; identity outside the legacy China rectangle       |
| `gcj02tobd09(lng, lat)`                                       | GCJ-02 → BD-09                                                     |
| `bd09togcj02(bdLng, bdLat)`                                   | BD-09 → GCJ-02                                                     |
| `gcj02towgs84Approx(lng, lat)`                                | GCJ-02 → WGS-84; fast one-step approximation                       |
| `gcj02towgs84Iterative(lng, lat, maxIterations?, tolerance?)` | GCJ-02 → WGS-84; fixed-point numerical inverse                     |
| `wgs84tobd09(lng, lat)`                                       | WGS-84 → BD-09 through GCJ-02                                      |
| `bd09towgs84(lng, lat)`                                       | BD-09 → WGS-84 through GCJ-02; uses the approximate inverse        |
| `bd09towgs84Iterative(lng, lat, maxIterations?, tolerance?)`  | BD-09 → WGS-84 through GCJ-02; uses the iterative inverse          |
| `out_of_china(lng, lat)`                                      | Legacy China rectangle predicate used by coordinate conversions    |
| `isInChina(lng, lat)` / `contains(lng, lat)`                  | Whether a point is inside the adaptive China grid                  |
| `getGridInfo()`                                               | Grid bbox, depth, leaf count, nine-dash fill metadata and checksum |
| `constants`                                                   | Frozen `PI`, `X_PI`, `KRASOVSKY_A`, `KRASOVSKY_EE`, `CHINA_BOUNDS` |

### Upgrading from 2.x

| 2.x inverse name    | 3.0.0 name              |
| ------------------- | ----------------------- |
| `gcj02towgs84`      | `gcj02towgs84Approx`    |
| `gcj02towgs84Exact` | `gcj02towgs84Iterative` |

`out_of_china` keeps its original rectangle behavior. Use `isInChina` when you need the
adaptive grid predicate.

## Point-in-China check

The adaptive grid predicate is available from the main package and as the optional
`coordtransform/china` subpath. It is independent from the legacy `out_of_china`
rectangle used by coordinate conversions:

```js
const { isInChina, contains, getGridInfo } = require('coordtransform/china');

isInChina(116.404, 39.915); // true — Beijing
isInChina(139.6917, 35.6895); // false — Tokyo
isInChina(115, 10); // true — inside the nine-dash line fill
contains(115, 10); // true
getGridInfo().leafCount; // 299

// The grid expects GCJ-02 coordinates. Convert WGS-84 first:
const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
isInChina(gcj[0], gcj[1]); // true

// The legacy rectangle and the grid are independent:
coordtransform.out_of_china(106.9, 47.9); // false — legacy rectangle
isInChina(106.9, 47.9); // false — adaptive grid
```

In a browser, load `lib/china-grid.js` to get the `coordtransformChina` global; `index.js`
also exposes the same functions on `coordtransform`.

The grid expects **GCJ-02** coordinates. It is built from DataV GeoAtlas `100000.json`
plus a derived South China Sea fill:

- root bbox: `[73.5023, 3.3971, 135.0957, 53.5633]`, coordinates rounded to 4 decimals;
- 5-level quadtree, **299 leaf boxes**, max cell about `1.9248° × 1.5677°` (~174 km north–south);
- **80.8% precision / 100% recall** against the DataV boundary plus nine-dash fill;
- **100% coverage** on 10,000 sampled points inside the nine-dash fill;
- about 14–17 million point queries per second in the benchmark.

**Boundary warning:** the grid is an outer approximation with cells up to about
`1.9248° × 1.5677°`; points near the boundary can be accepted up to one boundary cell
beyond the DataV polygon. Do not use it as an exact national border. See [docs/point-in-china.md](docs/point-in-china.md)
for the data source, construction, depth trade-offs and limitations.

## Accuracy and limitations

### WGS-84 → GCJ-02: offset, not error

WGS-84 → GCJ-02 applies an intentional nonlinear offset. Across 100,000 sampled points inside
the legacy China rectangle, the offset is **19.84–709.42 m** (mean **387.61 m**). This is the GCJ-02
offset itself, not a conversion error: the same physical location has coordinates hundreds
of metres apart in the two systems.

Neither GCJ-02 nor BD-09 has a public official algorithm specification. This library
implements the widely used de facto reverse-engineered formula, so absolute error against
the undisclosed official algorithm cannot be measured. Validate against authoritative map
services or surveyed control points for production-critical work.

### Inverse and round-trip errors

| Operation                       |         Mean |          P95 |          Max | Notes                                                                          |
| ------------------------------- | -----------: | -----------: | -----------: | ------------------------------------------------------------------------------ |
| `gcj02towgs84Approx` (one-step) |      0.823 m |      2.200 m |      4.778 m | Measured by forwarding the inverse result again against the input GCJ-02 point |
| `gcj02towgs84Iterative`         | 2.3 × 10⁻⁸ m | 1.0 × 10⁻⁷ m | 5.4 × 10⁻⁷ m | Fixed-point numerical inverse; default `maxIterations=10`, `tolerance=1e-9°`   |
| `gcj02tobd09` → `bd09togcj02`   |      0.058 m |            — |      0.222 m | BD-09 round trip                                                               |

The one-step residual grows at higher latitudes because the longitude scale changes with
`cos(latitude)`. Use `gcj02towgs84Iterative` when sub-metre consistency matters. The
default remains the fast one-step approximation.

### China-range grid

The adaptive grid is a public point-in-China predicate; `out_of_china` and the GCJ-02
gate in coordinate conversions keep the original rectangle so existing conversion
results remain stable. The grid is coarse and intentionally favors speed and continuous
coverage; it should not be treated as an exact national border. Detailed validation
lives in [docs/accuracy.md](docs/accuracy.md) and [docs/parameters.md](docs/parameters.md).

## Documentation

Technical notes and reproducible checks are in `docs/`:

- [docs/parameters.md](docs/parameters.md) — constants, units, formulas, boundary notes and sources
- [docs/accuracy.md](docs/accuracy.md) — error definitions, inverse methods and compatibility ([English summary](docs/accuracy.en.md))
- [docs/point-in-china.md](docs/point-in-china.md) — DataV boundary, nine-dash fill and grid trade-offs ([English summary](docs/point-in-china.en.md))
- [docs/degenerate-grid.md](docs/degenerate-grid.md) — evaluation of grid approximations for the GCJ-02 offset field
- [docs/assets/](docs/assets/) — diagrams and charts
- [examples/](examples/) — Node.js and browser examples

The detailed docs are currently written in Chinese, with English summaries for accuracy and the China grid.

## Development

Runtime supports Node.js >= 18. Development and test tooling require Node.js >= 20.19
(Node 22 is recommended; see `.nvmrc`).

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

See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and
[SECURITY.md](SECURITY.md).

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

Machine-readable metadata is in [CITATION.cff](CITATION.cff).

## License

[MIT](LICENSE)
