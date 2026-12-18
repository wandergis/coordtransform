![coordtransform](docs/assets/readme-banner.svg)

[English](README.en.md) · **简体中文**

`coordtransform` 在 **WGS-84**、**GCJ-02**（国测局坐标 / 火星坐标）和 **BD-09**（百度坐标）
之间转换坐标，并提供基于自适应 bbox 网格的中国范围点判定。零运行时依赖，支持
CommonJS、ESM、浏览器 UMD 和 TypeScript。

## 为什么需要这个库

国内地图和定位数据通常来自三套不同的坐标系：

| 坐标系     | 常见来源                              | 说明                                           |
| ---------- | ------------------------------------- | ---------------------------------------------- |
| **WGS-84** | GPS 设备、国际地图、OpenStreetMap     | 国际通用坐标系                                 |
| **GCJ-02** | 高德、腾讯、Google 中国、国行设备定位 | 国内地图服务使用的加密偏移坐标，常称“火星坐标” |
| **BD-09**  | 百度地图、百度 SDK                    | 在 GCJ-02 基础上再次做极坐标偏移               |

从设备拿到 WGS-84，展示在高德/百度地图上，或把不同来源的经纬度叠加时，如果不做
坐标系转换，就会出现数百米的偏移；需要判断中国范围时，还需要一个快速的区域索引。
本库就是为这两件事准备的。

## 快速开始

```bash
npm install coordtransform
```

CommonJS：

```js
const coordtransform = require('coordtransform');

const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
const wgs = coordtransform.gcj02towgs84(116.404, 39.915);
const bd = coordtransform.gcj02tobd09(116.404, 39.915);
```

ESM：

```js
import coordtransform, { wgs84togcj02, gcj02towgs84Exact } from 'coordtransform';

const gcj = wgs84togcj02(116.404, 39.915);
const wgs = gcj02towgs84Exact(gcj[0], gcj[1]);
```

浏览器：

```html
<script src="index.js"></script>
<script>
  const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
  const wgs = coordtransform.gcj02towgs84Exact(gcj[0], gcj[1]);
</script>
```

所有转换函数接收 `(lng, lat)`，返回 `[lng, lat]`，输入输出均为十进制度。支持数字字符串；
非法输入返回 `[NaN, NaN]`，不抛异常。`isInChina` 对非法输入返回 `false`。

以 `(116.404, 39.915)` 为例：

```js
coordtransform.bd09togcj02(116.404, 39.915); // [116.39762729119315, 39.90865673957631]
coordtransform.gcj02tobd09(116.404, 39.915); // [116.41036949371029, 39.92133699351022]
coordtransform.wgs84togcj02(116.404, 39.915); // [116.41024449916938, 39.91640428150164]
coordtransform.gcj02towgs84(116.404, 39.915); // [116.39775550083061, 39.91359571849836]
```

## 能做什么

| 能力             | 对应接口                                                                   |
| ---------------- | -------------------------------------------------------------------------- |
| WGS-84 ↔ GCJ-02  | `wgs84togcj02`、`gcj02towgs84`、`gcj02towgs84Exact`                        |
| GCJ-02 ↔ BD-09   | `gcj02tobd09`、`bd09togcj02`                                               |
| WGS-84 ↔ BD-09   | `wgs84tobd09`、`bd09towgs84`、`bd09towgs84Iterative`                       |
| 逆变换精度选择   | `gcj02towgs84` 一步近似；`gcj02towgs84Exact` 固定点迭代                    |
| 旧矩形范围判断   | `out_of_china`（坐标转换内部使用，保持旧行为）                             |
| 自适应网格点判定 | `isInChina`、`contains`、`getGridInfo`，以及 `coordtransform/china` 子路径 |
| 只读常量         | `constants`（`PI`、`X_PI`、`KRASOVSKY_A`、`KRASOVSKY_EE`、`CHINA_BOUNDS`） |

`bd09towgs84` 使用一步近似逆；需要更高精度时用 `bd09towgs84Iterative`。

## 中国范围点判定

`isInChina` 使用由 DataV GeoAtlas 中国边界和九段线填充面生成的自适应 bbox 四叉树：

![中国范围自适应 bbox 网格](docs/assets/china-bbox-grid.svg)

```js
const { isInChina, contains, getGridInfo } = require('coordtransform/china');

isInChina(116.404, 39.915); // true，北京
isInChina(139.6917, 35.6895); // false，东京
isInChina(115, 10); // true，九段线范围内海域
contains(115, 10); // true
getGridInfo().leafCount; // 299

// 网格输入应为 GCJ-02；WGS-84 需先转换
const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
isInChina(gcj[0], gcj[1]); // true
```

主包 `index.js` 也暴露 `isInChina`、`contains`、`getGridInfo`；浏览器单独加载
`lib/china-grid.js` 会得到 `coordtransformChina` 全局对象。

网格当前为 5 层、299 个叶子 bbox，最大格子约 `1.9248° × 1.5677°`。它是**粗粒度外包近似**，
边界附近最多接受一个边界格之外的点，不应作为精确国界使用。`out_of_china` 仍保留旧矩形
行为，和网格判定相互独立。数据来源、构建方式和精度取舍见
[`docs/point-in-china.md`](docs/point-in-china.md)。

## 精度与限制

- **WGS-84 → GCJ-02 的 19.84–709.42 m 是坐标偏移量，不是转换误差**；同一地点在两套坐标系
  下的经纬度本来就相差数百米。
- GCJ-02 / BD-09 没有公开的官方算法规范，本库实现的是社区广泛使用的反推公式，无法给出
  相对未公开官方算法的绝对误差；生产环境请用权威地图服务或实测控制点交叉验证。
- **逆变换**：`gcj02towgs84`（一步近似）平均残差 0.823 m、最大 4.778 m；
  `gcj02towgs84Exact`（固定点迭代）最大残差约 `5.4 × 10⁻⁷ m`。BD-09 往返最大误差约
  0.222 m。
- **中国范围网格**：相对「DataV 边界 + 九段线填充」，精确率约 80.8%、召回率 100%，
  九段线内部采样覆盖率 100%。

完整公式、单位、误差统计和验证过程见 [`docs/parameters.md`](docs/parameters.md)、
[`docs/accuracy.md`](docs/accuracy.md) 和 [`docs/point-in-china.md`](docs/point-in-china.md)。

## 文档

- [`docs/parameters.md`](docs/parameters.md)：常量、单位、公式、边界条件和来源
- [`docs/accuracy.md`](docs/accuracy.md)：误差定义、逆变换和兼容性（[英文摘要](docs/accuracy.en.md)）
- [`docs/point-in-china.md`](docs/point-in-china.md)：DataV 边界、九段线填充和网格构建（[英文摘要](docs/point-in-china.en.md)）
- [`docs/degenerate-grid.md`](docs/degenerate-grid.md)：GCJ-02 偏移场的网格近似评估
- [`docs/assets/`](docs/assets/)：示意图和图表
- [`examples/`](examples/)：Node.js 和浏览器示例

## 开发

运行时支持 Node.js >= 18；开发和测试工具要求 Node.js >= 20.19（推荐 22，见 `.nvmrc`）。

```bash
npm install
npm test
npm run lint
npm run test:types
```

更多说明见 [`CONTRIBUTING.md`](CONTRIBUTING.md)、[`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md)
和 [`SECURITY.md`](SECURITY.md)。

## 引用与许可

```bibtex
@misc{coordtransform,
  author = {Wandergis},
  title = {coordtransform: Coordinate conversion between WGS-84, GCJ-02 and BD-09},
  year = {2015--2026},
  url = {https://github.com/wandergis/coordtransform},
  note = {MIT License}
}
```

引用元数据见 [`CITATION.cff`](CITATION.cff)，本项目采用 [MIT License](LICENSE)。
