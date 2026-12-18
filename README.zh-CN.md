# coordtransform

[English](README.md) | [简体中文](README.zh-CN.md)

[![npm version](https://img.shields.io/npm/v/coordtransform.svg)](https://www.npmjs.com/package/coordtransform)
[![CI](https://github.com/wandergis/coordtransform/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/wandergis/coordtransform/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

零依赖的 JavaScript 坐标转换库，支持 WGS-84、GCJ-02（国测局坐标 / 火星坐标）和
BD-09（百度坐标）互转，并提供基于自适应 bbox 网格的快速中国范围点判定。

## 能做什么

- 在**十进制度**下完成 **WGS-84**、**GCJ-02** 与 **BD-09** 之间的点坐标转换。
- 支持 CommonJS、ESM、浏览器直接引用（UMD）和 TypeScript 声明。
- 需要亚米级逆变换一致性时，可使用 `gcj02towgs84Iterative`。
- 提供 `coordtransform/china` 子模块做点是否位于中国范围内的快速判断，覆盖九段线范围。
- 运行时零依赖；浏览器核心入口 `index.js` 自包含，可直接加载。

## 快速开始

```bash
npm install coordtransform
```

CommonJS：

```js
const coordtransform = require('coordtransform');

const wgsToGcj = coordtransform.wgs84togcj02(116.404, 39.915);
const gcjToWgs = coordtransform.gcj02towgs84Approx(116.404, 39.915);
const bd = coordtransform.gcj02tobd09(116.404, 39.915);
```

ESM：

```js
import coordtransform, { wgs84togcj02, gcj02towgs84Iterative } from 'coordtransform';

const gcj = wgs84togcj02(116.404, 39.915);
const wgs = gcj02towgs84Iterative(gcj[0], gcj[1]);
```

浏览器：

```html
<script src="index.js"></script>
<script>
  const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
  console.log(gcj);
</script>
```

所有函数接收 `(lng, lat)`，单位为十进制度，返回 `[lng, lat]`。

### 示例输出

以 `(116.404, 39.915)` 为输入：

```js
coordtransform.bd09togcj02(116.404, 39.915); // [116.39762729119315, 39.90865673957631]
coordtransform.gcj02tobd09(116.404, 39.915); // [116.41036949371029, 39.92133699351022]
coordtransform.wgs84togcj02(116.404, 39.915); // [116.41024449916938, 39.91640428150164]
coordtransform.gcj02towgs84Approx(116.404, 39.915); // [116.39775550083061, 39.91359571849836]
```

## 支持的转换

| 源坐标 / 目标坐标 | WGS-84                                        | GCJ-02         | BD-09         |
| ----------------- | --------------------------------------------- | -------------- | ------------- |
| **WGS-84**        | —                                             | `wgs84togcj02` | `wgs84tobd09` |
| **GCJ-02**        | `gcj02towgs84Approx`, `gcj02towgs84Iterative` | —              | `gcj02tobd09` |
| **BD-09**         | `bd09towgs84`                                 | `bd09togcj02`  | —             |

中国范围点判定：

```js
const { isInChina, contains, isOutOfChina, getGridInfo } = require('coordtransform/china');

isInChina(116.404, 39.915); // true
isInChina(139.6917, 35.6895); // false
isInChina(115, 10); // true（九段线范围内海域）
```

主包也暴露 `out_of_china`、`isInChina`、`contains`、`isOutOfChina` 和 `getGridInfo`；
`out_of_china` 与坐标转换使用同一份网格边界。

旧名称 `gcj02towgs84` 与 `gcj02towgs84Exact` 仍保留为已弃用别名，分别指向
`gcj02towgs84Approx` 与 `gcj02towgs84Iterative`。

## 精度与限制

### WGS-84 → GCJ-02：偏移量不是误差

WGS-84 转 GCJ-02 会施加一个有意的非线性偏移。在网格覆盖范围内采样 44,748 个点，
偏移量大小为 **22.92–696.99 m**，均值 **420.17 m**。这是 GCJ-02 相对 WGS-84 的
坐标偏移，不是转换误差；同一地点在两套坐标系下的经纬度本来就会相差数百米。

GCJ-02 和 BD-09 没有公开的官方算法规范。本库实现的是社区广泛使用的反推公式，
因此无法给出相对官方保密算法的绝对误差。生产环境如需权威精度，应使用权威地图服务
或实测控制点做交叉验证。

### 逆变换与往返误差

本库实际存在的近似误差在 **GCJ-02 → WGS-84** 逆变换和 BD-09 往返路径，不在
WGS-84 → GCJ-02 的正向偏移上：

| 操作                             |         平均 |          P95 |         最大 | 说明                                           |
| -------------------------------- | -----------: | -----------: | -----------: | ---------------------------------------------- |
| `gcj02towgs84Approx`（一步近似） |      0.921 m |      2.341 m |      4.250 m | 将逆变换结果再次正变换后与输入 GCJ-02 点的距离 |
| `gcj02towgs84Iterative`          | 2.5 × 10⁻⁸ m | 1.0 × 10⁻⁷ m | 5.4 × 10⁻⁷ m | 固定点迭代数值逆                               |
| `gcj02tobd09` → `bd09togcj02`    |      0.057 m |            — |      0.220 m | BD-09 往返误差                                 |

一步近似残差在高纬度地区更大，因为经度方向每度对应的地面距离随 `cos(纬度)` 减小。
需要亚米级一致性时请使用 `gcj02towgs84Iterative`；默认值仍保留历史的一步近似公式。

### 中国范围网格

从 **3.0.0** 起，`out_of_china`（以及坐标转换中的中国范围判断）使用由 DataV GeoAtlas
国家边界和九段线范围填充生成的自适应 bbox 网格，取代旧的矩形：

- 根 bbox：`[73.5023, 3.3971, 135.0957, 53.5633]`，坐标保留 4 位小数；
- 5 层四叉树，299 个叶子 bbox，内嵌数据约 4.7 KB；
- 最大格子约 `1.9248° × 1.5677°`（南北约 174 km）；
- 相对 DataV 边界 + 九段线填充，精确率约 **80.8%**，召回率 **100%**；
- 基准中查询吞吐约 1,400–1,700 万次/秒；
- 九段线填充内部 10,000 个采样点全部命中。

网格是粗粒度外包近似，边界附近最多可能接受一个边界格之外的区域。数据来源、构建方式、
深度取舍和限制见 [`docs/point-in-china.md`](docs/point-in-china.md)。

3.0.0 的网格边界会改变旧矩形边缘附近的坐标转换结果；如需严格保持 2.x 的旧矩形行为，
请锁定 2.x 版本。

## 文档

更多实现细节和校验记录在 `docs/`：

- [`docs/parameters.md`](docs/parameters.md)：常量、单位、公式、边界条件和来源。
- [`docs/accuracy.md`](docs/accuracy.md)：误差定义、逆变换和兼容性说明。
- [`docs/point-in-china.md`](docs/point-in-china.md)：DataV 边界、九段线填充和网格取舍。
- [`docs/degenerate-grid.md`](docs/degenerate-grid.md)：GCJ-02 偏移场的网格近似评估。
- [`docs/assets/`](docs/assets/)：生成的示意图和图表。
- [`examples/`](examples/)：Node.js 与浏览器示例。

## 开发

要求 Node.js >= 20.19（推荐 22，见 `.nvmrc`）。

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

贡献说明见 [`CONTRIBUTING.md`](CONTRIBUTING.md)，行为准则见
[`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md)，安全问题见 [`SECURITY.md`](SECURITY.md)。

## 引用

```bibtex
@misc{coordtransform,
  author = {Wandergis},
  title = {coordtransform: Coordinate conversion between WGS-84, GCJ-02 and BD-09},
  year = {2015--2026},
  url = {https://github.com/wandergis/coordtransform},
  note = {MIT License}
}
```

机器可读的引用信息见 [`CITATION.cff`](CITATION.cff)。

## 相关项目

- Python 版本：<https://github.com/wandergis/coordTransform_py>
- 命令行 / GeoJSON 版本：<https://github.com/wandergis/coordtransform-cli>
- Go 社区版本：<https://github.com/qichengzx/coordtransform>

## 许可

[MIT](LICENSE)
