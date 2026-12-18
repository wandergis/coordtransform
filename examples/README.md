# 示例

## 浏览器地图工具

`index.html` 是基于 MapLibre GL 的中国坐标系地图演示页，支持：

- 高德矢量、高德卫星（GCJ-02）；
- OpenFreeMap、Google 地图（WGS-84）；
- 底图切换时自动换算中心点与选点坐标；
- 点击地图拾取点位，查看 WGS-84 / GCJ-02 / BD-09 结果；
- 单行坐标输入框，支持粘贴 `116.404, 39.915`、`[116.404, 39.915]`、`116.404 39.915`、`lng=116.404 lat=39.915`、`经度: 116.404 纬度: 39.915` 等格式；
- 上传 CSV / GeoJSON / JSON 数据文件，自动判断是否为地理数据并给出 source CRS 候选；
- 切换 source CRS 时实时叠加显示，用于与底图对比确认原始坐标系；
- 选择 target CRS 查看坐标预览，并导出为 GeoJSON / CSV / JSON；
- 显示 `coordtransform` 的中国范围网格判定结果；
- 顶部提供 GitHub 仓库入口（新标签页打开）；
- 移动端布局。

`browser.html` 保留为跳转到 `index.html` 的兼容入口。

### 本地运行

在仓库根目录启动静态服务器（不要直接双击 `file://` 打开，部分浏览器的剪贴板和地图加载会受限）：

```bash
python3 -m http.server 8080
```

打开：

```text
http://localhost:8080/examples/index.html
```

### 底图与网络说明

| 底图        | 坐标系 | 瓦片地址/样式                                            | 说明                     |
| ----------- | ------ | -------------------------------------------------------- | ------------------------ |
| 高德矢量    | GCJ-02 | `webrd0{1-4}.is.autonavi.com`                            | 演示用公开瓦片           |
| 高德卫星    | GCJ-02 | `webst0{1-4}.is.autonavi.com`                            | 演示用公开影像瓦片       |
| OpenFreeMap | WGS-84 | `https://tiles.openfreemap.org/styles/liberty`           | 无需密钥                 |
| Google 地图 | WGS-84 | `mt{0-3}.google.com/vt`（`scale=2` 返回 512px 高清瓦片） | 部分网络环境可能无法访问 |

高德与 Google 瓦片只用于演示。生产环境请使用对应厂商的官方 SDK、授权和密钥，并遵守服务条款。

### GitHub Pages 发布

仓库已配置 `.github/workflows/pages.yml`，推送到 `master` 后会自动构建 `_site` 并部署：

```text
https://wandergis.github.io/coordtransform/
```

首次使用时在 GitHub 仓库 **Settings → Pages → Build and deployment** 中将 Source 设为
**GitHub Actions**，然后运行 `Pages` workflow 即可。部署产物会把根目录的 `index.js`、`lib/china-grid.js` 放到站点中，并把地图页同时放到站点根路径（`/`）和 `/examples/`，因此这两个地址都可以直接访问，不会发生跳转。

### 数据文件上传与导出

- 支持 CSV（自动识别逗号/分号/Tab、表头、`lng/lat` 等列名）、GeoJSON、JSON 点数据/对象数组；
- 文件只在浏览器本地解析，不上传服务器；
- 无法仅凭坐标确定坐标系时默认 WGS-84，提示用户切换 source CRS 并与底图对比；
- 地图叠加始终按当前底图坐标系显示，便于校验 source；
- target CRS 用于示例坐标预览和导出，支持 GeoJSON / CSV / JSON；
- 示例数据可在本地自行准备，例如 CSV：

```csv
name,lng,lat
北京,116.404,39.915
上海,121.474,31.2304
```

### 坐标转换说明

- 地图点击事件返回的是当前 MapLibre 底图的坐标：高德底图按 GCJ-02 解释，其余底图按 WGS-84 解释；
- 高德底图上的点击结果通过 `gcj02towgs84` 反算为 WGS-84，再把选点标记转换回当前底图坐标；
- OpenFreeMap / Google 底图直接使用 WGS-84，并通过 `wgs84togcj02` 计算 GCJ-02；
- 所有坐标转换都在浏览器本地通过 `../index.js` 完成，不会请求后端服务。
