# DataV GeoAtlas 中国边界快照

本目录保存用于生成 `data/china-bbox-grid.json` 的原始边界快照。

- 文件：`datav-100000.json`（国家边界）
- 来源：阿里云 DataV.GeoAtlas 全国边界接口
  <https://geo.datav.aliyun.com/areas_v3/bound/100000.json>
- 抓取日期：2026-12-18
- SHA-256：`83ac502aeac66a5527607ec844169418505d990f1a2dc33226743643541eed3c`
- 内容：1 个 Feature（`adcode: 100000`，`中华人民共和国`），MultiPolygon，277 个面、7134 个顶点
- 九段线文件：`datav-100000-JD.json`（DataV `100000_JD`，10 段线状多边形）
- 九段线 SHA-256：`00a63c0058f81ee3e3d436a5e6882746f54b986430e0ed712e77a2c34a17ca9c`
- 九段线填充面：`south-china-sea-fill.geojson`（由 `scripts/build-south-china-sea-fill.js`
  从九段线质心与简化北部闭合折线派生）
- 填充面 SHA-256：`d04c4c59b99128226ed71fb8c99f97932c1a77e518e85727daa43c4d26382a8c`
- 坐标系：GCJ-02（DataV 地图组件/GeoAtlas 数据体系；详见阿里云 DataV 文档
  <https://help.aliyun.com/zh/datav/datav-6-0/user-guide/map-data-format>）

说明：

- 该快照用于仓库内离线、可复现地构建简化 bbox 网格；运行时不需要联网。
- DataV.GeoAtlas 数据来源于高德开放平台，数据版权与使用条款归原提供方所有；
  本仓库只保存用于构建索引的快照，并在 `docs/point-in-china.md` 中说明来源与校验和。
- 如果使用自己的 DataV 快照，可以运行：

  ```bash
  npm run build:china-sea-fill
  node scripts/build-china-grid.js --input=/path/to/100000.json --max-depth=5
  ```
