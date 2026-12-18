![coordtransform](docs/assets/readme-banner.svg)

[English](README.en.md) · **简体中文**

`coordtransform` 在 **WGS-84**、**GCJ-02**（国测局坐标 / 火星坐标）和 **BD-09**（百度坐标）
之间转换坐标，并提供中国范围点判定。零运行时依赖，支持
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
import coordtransform, { wgs84togcj02, gcj02towgs84 } from 'coordtransform';

const gcj = wgs84togcj02(116.404, 39.915);
const wgs = gcj02towgs84(gcj[0], gcj[1]);
```

浏览器：

```html
<script src="index.js"></script>
<script>
  const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
  const wgs = coordtransform.gcj02towgs84(gcj[0], gcj[1]);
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

## 在线地图工具

![coordtransform 地图工具](docs/assets/examples-map.png)

在线体验：[https://wandergis.github.io/coordtransform/](https://wandergis.github.io/coordtransform/)

支持 MapLibre 多底图切换、GCJ-02 / WGS-84 转换、地图点拾取，以及 CSV / GeoJSON / JSON 数据上传、原始坐标系对比、目标坐标系转换与导出。

## 能做什么

| 能力     | 接口                                                                                                                                    |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 坐标转换 | `wgs84togcj02`、`gcj02towgs84`、`gcj02towgs84Exact`、`gcj02tobd09`、`bd09togcj02`、`wgs84tobd09`、`bd09towgs84`、`bd09towgs84Iterative` |
| 中国范围 | `isInChina`、`contains`（网格判定）；`out_of_china` 保留旧矩形行为                                                                      |
| 其他     | `constants` 只读常量                                                                                                                    |

## 中国范围点判定

![中国范围网格示意图](docs/assets/china-bbox-grid.svg)

网格覆盖中国范围及九段线内海域，输入应为 **GCJ-02**。它是粗粒度范围近似，边界附近可能
把少量境外点判为境内；`out_of_china` 仍保留旧矩形行为。

```js
const { isInChina } = require('coordtransform/china');

isInChina(116.404, 39.915); // true，北京
isInChina(115, 10); // true，九段线范围内海域
isInChina(139.6917, 35.6895); // false，东京
```

## 精度与限制

- **WGS-84 → GCJ-02 的 19.84–709.42 m 是非线性加密偏移（GCJ-02 的偏移规则），不是本库的转换误差**。
- GCJ-02 / BD-09 没有公开的官方算法规范，本库使用社区广泛采用的反推公式；生产环境请用
  权威地图服务或实测控制点交叉验证。
- `gcj02towgs84` 一步近似平均残差 0.823 m、最大 4.778 m；`gcj02towgs84Exact` 固定点
  迭代最大约 `5.4 × 10⁻⁷ m`；BD-09 往返最大误差约 0.222 m。

## 文档

- [`docs/parameters.md`](docs/parameters.md)：常量、单位、公式与来源
- [`docs/accuracy.md`](docs/accuracy.md)：误差定义、逆变换与兼容性
- [`docs/point-in-china.md`](docs/point-in-china.md)：中国范围网格构建与精度取舍
- [`examples/`](examples/)：Node.js 示例与 MapLibre 地图演示页

## 开发

运行时支持 Node.js >= 14；开发和测试工具要求 Node.js >= 20.19（推荐 22，见 `.nvmrc`）。

```bash
npm install
npm test
npm run lint
npm run test:types
```

更多说明见 [`CONTRIBUTING.md`](CONTRIBUTING.md)。

## 许可

本项目采用 [MIT License](LICENSE)。
