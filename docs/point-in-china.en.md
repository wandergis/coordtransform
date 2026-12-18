# Point-in-China check: adaptive bbox grid

This is the English summary of [`point-in-china.md`](point-in-china.md).

`coordtransform/china` provides a fast point-in-China predicate using an adaptive
quadtree of bounding boxes. It is independent from the legacy `out_of_china` rectangle
used by coordinate conversions.

![Adaptive China bbox grid](assets/china-bbox-grid.en.svg)

## Data source

- DataV GeoAtlas country boundary: `data/source/datav-100000.json`
  (MultiPolygon, 277 polygons, 7,134 vertices)
- DataV nine-dash line: `data/source/datav-100000-JD.json`
- Derived South China Sea fill: `data/source/south-china-sea-fill.geojson`
- Coordinate system: **GCJ-02**
- Grid root bbox: `[73.5023, 3.3971, 135.0957, 53.5633]` (outward-rounded to 4 decimals)

The nine-dash line is stored as disconnected thin polygons. The build script connects the
dash centroids and closes the northern side with a simplified coastline to produce the
fill polygon. This is a cartographic approximation for coarse range filling, not an
official boundary.

## Construction

1. Start from the combined country boundary and nine-dash fill.
2. Recursively split a cell if any boundary edge crosses it.
3. When no edge crosses a cell, test its center: keep it as a leaf if inside, drop it if
   outside.
4. Cells still crossed at `maxDepth` are kept as boundary leaves (outer approximation).

Default settings: `maxDepth = 5`, 299 leaf boxes, 136 internal nodes, max cell about
`1.9248° × 1.5677°` (~174 km north–south), coordinates rounded to 4 decimals.

## API

```js
const { isInChina, contains, getGridInfo } = require('coordtransform/china');

isInChina(116.404, 39.915); // true — Beijing
isInChina(139.6917, 35.6895); // false — Tokyo
isInChina(115, 10); // true — inside the nine-dash line fill
contains(115, 10); // true
getGridInfo().leafCount; // 299
```

The grid expects **GCJ-02** coordinates. Convert WGS-84 or BD-09 coordinates first.

The same functions are exposed on the main package (`coordtransform.isInChina`,
`coordtransform.contains`, `coordtransform.getGridInfo`) and in the browser UMD build
(`coordtransformChina` when loading `lib/china-grid.js`).

## Accuracy and performance

Against the DataV country boundary plus nine-dash fill, sampled over the grid bbox:

| Mode                             | Leaf boxes | Precision |  Recall |     Throughput |
| -------------------------------- | ---------: | --------: | ------: | -------------: |
| Legacy `out_of_china` rectangle  |          1 |     36.7% | 99.988% | ~122 million/s |
| Adaptive grid, depth 5 (default) |        299 |     80.8% |    100% |  ~16 million/s |
| Direct point-in-polygon          |          — |      100% |    100% | ~65 thousand/s |

- 10,000 sampled points inside the nine-dash fill were all covered (0 missed).
- The grid is an outer approximation: near the boundary it can accept points up to one
  boundary cell outside the DataV polygon. Do not use it as an exact national border.

Rebuild with:

```bash
npm run build:china-sea-fill
npm run build:china-grid
npm run benchmark:china-grid
```

Higher `--max-depth` values (for example 6) give tighter boundaries at the cost of more
boxes; see the Chinese document for the full depth comparison.
