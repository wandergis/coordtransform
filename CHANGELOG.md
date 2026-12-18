# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.0.0] - 2026-12-18

### Added

- Optional `coordtransform/china` subpath and main-package helpers for fast point-in-China
  checks: `isInChina`, `contains`, `getGridInfo`; the legacy `out_of_china` rectangle and
  coordinate-conversion behavior stay unchanged.
- Adaptive bbox quadtree built from DataV GeoAtlas `100000.json` plus a derived South
  China Sea nine-dash fill; 5 levels, 299 leaf boxes, embedded UMD data, ESM entry and
  TypeScript declarations.
- `bd09towgs84Iterative` convenience helper for BD-09 → WGS-84 via the iterative inverse.
- Invalid conversion input now consistently returns `[NaN, NaN]`; `isInChina` returns
  `false` for invalid input.
- Grid build scripts: `scripts/build-south-china-sea-fill.js` and
  `scripts/build-china-grid.js`.
- Tests for core conversions, accuracy, China grid, UMD browser globals and TypeScript
  declarations; browser and Node examples.
- ESLint/Prettier configuration, generated grid data under `data/`, and documentation
  under `docs/`.

### Changed

- Reworked `index.js` comments and internal names for readability; remaining legacy
  functions preserve the 2.1.x formulas and rectangle behavior.
- Modernized `package.json` metadata, repository URL, `exports`, `files`, `engines`
  (Node >= 18) and explicit CommonJS/ESM entry points.
- Rewrote Chinese `README.md` as the default README and added `README.en.md`.
- Updated `LICENSE` copyright holder to include contributors.

### Removed

- Promotional blocks and external advertisement images from the original README.

## [2.1.2] - 2015

Historical release. The repository does not record an exact release date for this version.
It provided the four UMD functions `bd09togcj02`, `gcj02tobd09`, `wgs84togcj02` and
`gcj02towgs84` with zero runtime dependencies.
