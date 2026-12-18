# Accuracy, error and compatibility notes

This is the English summary of [`accuracy.md`](accuracy.md).

## What "accuracy" means

GCJ-02 and BD-09 have no public official algorithm specification. This library implements
the widely used de facto reverse-engineered formula, so absolute error against the
undisclosed official algorithm cannot be measured. What can be checked:

- public ellipsoid constants (see [`parameters.md`](parameters.md));
- consistency between forward and inverse transforms;
- BD-09 round-trip consistency;
- behavior of the legacy rectangle and the new adaptive grid;
- coverage of the nine-dash line fill.

For surveying-grade work, validate against authoritative map services or surveyed control
points.

## WGS-84 → GCJ-02: offset, not error

Across 100,000 sampled points inside the legacy China rectangle, the offset is
**19.84–709.42 m** (mean **387.61 m**). This is the intentional GCJ-02 coordinate offset,
not a conversion error. The forward implementation matches the de facto formula point by
point; no additional approximation is introduced.

## Inverse transforms

The implementation has two inverse modes:

| Operation                                     |         Mean |          P95 |          Max | Notes                                                                        |
| --------------------------------------------- | -----------: | -----------: | -----------: | ---------------------------------------------------------------------------- |
| `gcj02towgs84Approx` (one-step approximation) |      0.823 m |      2.200 m |      4.778 m | Residual after forwarding again and comparing with the input GCJ-02 point    |
| `gcj02towgs84Iterative`                       | 2.3 × 10⁻⁸ m | 1.0 × 10⁻⁷ m | 5.4 × 10⁻⁷ m | Fixed-point numerical inverse; default `maxIterations=10`, `tolerance=1e-9°` |
| `gcj02tobd09` → `bd09togcj02`                 |      0.058 m |            — |      0.222 m | BD-09 round trip                                                             |

The one-step residual grows at higher latitudes because the longitude scale changes with
`cos(latitude)`. Use `gcj02towgs84Iterative` for sub-metre consistency. `bd09towgs84`
uses the approximate inverse; `bd09towgs84Iterative` is available for the iterative path.

`gcj02towgs84Iterative` returns the input unchanged when it is outside the legacy China
rectangle. Near the east/north edge of that rectangle, a forward transform can move a point
outside, in which case the inverse also returns the outside point unchanged. This is the
original rectangle-based behavior and is preserved for compatibility.

## China-range behavior

`out_of_china` and coordinate conversions keep the original legacy rectangle
(`73.66–135.05°E / 3.86–53.55°N`). The adaptive grid predicate is a separate public API
provided by `isInChina`, `contains` and `getGridInfo` (and `coordtransform/china`).

The grid is an outer approximation built from DataV GeoAtlas data plus the nine-dash line
fill. It has about 80.8% precision and 100% recall against the reference region, and its
largest boundary cell is about `1.9248° × 1.5677°`. See
[`point-in-china.en.md`](point-in-china.en.md) for details and limitations.

## Compatibility

- The GCJ-02 and BD-09 conversion formulas and the legacy rectangle behavior are preserved.
- The inverse helpers are named `gcj02towgs84Approx` and `gcj02towgs84Iterative`; the
  removed 2.x names `gcj02towgs84` and `gcj02towgs84Exact` map to them respectively.
- Invalid conversion input returns `[NaN, NaN]`; `isInChina` returns `false` for invalid
  input.
- `constants.CHINA_BOUNDS` remains the legacy rectangle; the grid bbox is available from
  `getGridInfo().bbox`.

Reproduce with:

```bash
npm run validate
npm run benchmark:china-grid
```
