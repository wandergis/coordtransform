# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.0.0] - 2026-12-18

### Breaking

- Renamed the two inverse functions for clarity: `gcj02towgs84` is now the
  canonical `gcj02towgs84Approx` (one-step approximation), and `gcj02towgs84Exact`
  is now `gcj02towgs84Iterative` (fixed-point iterative inverse). The old names
  remain as deprecated aliases.
- `out_of_china` now uses the adaptive bbox China grid (DataV country boundary plus
  the derived nine-dash-line interior fill) instead of the legacy rectangle
  `73.66–135.05°E / 3.86–53.55°N`. Coordinate conversions now apply the GCJ-02 offset
  where the grid covers and return identity where it does not; results near the old
  rectangle border and offshore areas can differ from 2.x.
- `constants.CHINA_BOUNDS` now exposes the grid root bbox `[73.5023, 3.3971, 135.0957, 53.5633]`
  instead of the legacy rectangle.

### Added

- Optional `coordtransform/china` subpath: adaptive bbox quadtree for point-in-China
  tests, generated from a DataV GeoAtlas `100000.json` country boundary snapshot.
  Default `maxDepth = 5`, 299 leaf bboxes, embedded UMD data, ESM entry and TypeScript
  declarations. Generated grid/fill coordinates are rounded to 4 decimals (root bbox rounded outward).
- `scripts/build-china-grid.js` to rebuild the grid from a DataV snapshot with
  configurable `--max-depth`.
- `scripts/benchmark-china-grid.js` comparing the grid with the legacy rectangle and
  direct point-in-polygon over the DataV boundary.
- Docs `docs/point-in-china.md`, generated SVG `docs/assets/china-bbox-grid.svg` and
  benchmark data `docs/data/china-grid-benchmark.json`.
- Derived South China Sea fill polygon (`data/source/south-china-sea-fill.geojson`) built
  from DataV `100000_JD` nine-dash dashes and a simplified northern coastline; merged into
  the grid so the nine-dash interior is filled continuously.
- `scripts/build-south-china-sea-fill.js` to regenerate the fill polygon.
- Nine-dash coverage verification (10,000 sampled interior points, 0 missed).
- DataV source snapshots under `data/source/` with SHA-256 checksums.

## [2.2.0] - 2026-12-18

Maintenance and open-source readiness release. The four 2.1.x public functions keep their
names, arguments, return shape and numeric outputs.

### Added

- `gcj02towgs84Exact(lng, lat, maxIterations?, tolerance?)`: fixed-point numerical inverse
  of `wgs84togcj02` (default `tolerance = 1e-9°`). This avoids the 0.8–4.8 m residual of
  the historical one-step inverse.
- `wgs84tobd09` and `bd09towgs84` convenience helpers.
- Public `out_of_china` predicate and frozen `constants` object.
- ESM entry point (`index.mjs`) and TypeScript declarations (`index.d.ts`).
- Node test suite (`node --test`) covering known values, boundaries, round-trips, inverse
  residuals, ESM and type usage.
- ESLint 9/10 flat config, Prettier config, EditorConfig and `.nvmrc`.
- Parameter validation script (`npm run validate`) and generated data under `docs/data/`.
- Grid experiment (`experimental/degenerate-grid.js`), benchmark (`npm run benchmark:grid`)
  and evaluation in `docs/degenerate-grid.md`.
- SVG documentation figures generated from the validation and benchmark data.
- Open-source collaboration files: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`,
  `CITATION.cff`, GitHub Issue/PR templates, Dependabot and CI workflow.
- Examples under `examples/` for Node.js and the browser.

### Changed

- Reworked `index.js` comments and internal names for readability; the four core functions
  were checked against 2.1.2 on 200,000 random points with a maximum absolute difference of
  `0`.
- Corrected comments: `ee` is the first eccentricity squared (not flattening), and the
  one-step inverse error is documented as measured (mean 0.82 m, max 4.78 m), rather than
  described as sub-metre everywhere.
- Modernized `package.json` metadata, fixed the repository URL, added `exports`, `files`,
  `engines` (Node >= 20.19) and explicit CommonJS/ESM entry points.
- Rewrote `README.md`: removed promotional content, added installation, API, parameter,
  accuracy, evaluation, development and citation sections.
- Updated `LICENSE` copyright holder to include contributors.
- Expanded `.gitignore` and `.gitattributes` for the current toolchain.
- Moved the legacy demo from `test/app.js` / `test/index.html` to `examples/`.

### Removed

- Promotional blocks and external advertisement images from `README.md`.

### Security

- Removed a credential-like placeholder from the `package.json` repository URL.

## [2.1.2] - 2015

Historical release. The repository does not record an exact release date for this version.
It provided the four UMD functions `bd09togcj02`, `gcj02tobd09`, `wgs84togcj02` and
`gcj02towgs84` with zero runtime dependencies.
