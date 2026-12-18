# coordtransform

[![npm version](https://img.shields.io/npm/v/coordtransform.svg)](https://www.npmjs.com/package/coordtransform)
[![CI](https://github.com/wandergis/coordtransform/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/wandergis/coordtransform/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

WGS-84、GCJ-02（国测局坐标 / 火星坐标）和 BD-09（百度坐标）之间的经纬度转换库。
零运行时依赖，支持 Node.js（CommonJS / ESM）、浏览器直接引用（UMD / AMD）以及
TypeScript 类型声明。

**English**: A zero-dependency JavaScript library for converting between WGS-84, GCJ-02
(China's "Mars coordinates") and BD-09 (Baidu coordinates). Coordinates are decimal
degrees in `[longitude, latitude]` order. See [Usage](#安装与使用) and
[API](#api).

> 3.0.0 起，`out_of_china` 及坐标转换的中国范围判断改为基于 DataV 边界的自适应网格
> （含九段线范围填充），取代旧的 73.66–135.05 / 3.86–53.55 矩形；其余四个公开函数的
> 公式、签名和示例输出保持不变。变更记录见 [CHANGELOG.md](CHANGELOG.md)。

## 坐标系说明

| 坐标系     | 常见来源                              | 说明                                                 |
| ---------- | ------------------------------------- | ---------------------------------------------------- |
| **WGS-84** | GPS、国际地图、OpenStreetMap          | 国际通用的地心坐标系                                 |
| **GCJ-02** | 高德、腾讯、Google 中国、国行设备定位 | 中国境内地图服务使用的坐标，相对 WGS-84 有非线性偏移 |
| **BD-09**  | 百度地图、百度 SDK                    | 在 GCJ-02 基础上再做一次极坐标扰动                   |

![坐标转换关系](docs/assets/coordinate-systems.svg)

GCJ-02 和 BD-09 没有公开的官方算法规范；本库实现的是社区广泛使用的反推公式。
详细的参数来源、公式推导、单位、边界条件和不确定性见
[`docs/parameters.md`](docs/parameters.md)。

## 安装与使用

### npm / Node.js

```bash
npm install coordtransform
```

CommonJS：

```js
const coordtransform = require('coordtransform');

const bd = coordtransform.gcj02tobd09(116.404, 39.915);
const gcj = coordtransform.bd09togcj02(116.404, 39.915);
const wgsToGcj = coordtransform.wgs84togcj02(116.404, 39.915);
const gcjToWgs = coordtransform.gcj02towgs84(116.404, 39.915);
```

ESM：

```js
import coordtransform, { wgs84togcj02, gcj02towgs84Exact } from 'coordtransform';

const gcj = wgs84togcj02(116.404, 39.915);
const wgs = gcj02towgs84Exact(gcj[0], gcj[1]);
```

### 浏览器直接引用

`index.js` 是 UMD 文件，直接引用后会暴露全局对象 `coordtransform`，也支持 AMD 加载器：

```html
<script src="index.js"></script>
<script>
  const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
  console.log(gcj);
</script>
```

完整示例见 [`examples/node.js`](examples/node.js) 和
[`examples/browser.html`](examples/browser.html)。

### 示例输出

以 `(116.404, 39.915)` 为输入：

```js
coordtransform.bd09togcj02(116.404, 39.915); // [116.39762729119315, 39.90865673957631]
coordtransform.gcj02tobd09(116.404, 39.915); // [116.41036949371029, 39.92133699351022]
coordtransform.wgs84togcj02(116.404, 39.915); // [116.41024449916938, 39.91640428150164]
coordtransform.gcj02towgs84(116.404, 39.915); // [116.39775550083061, 39.91359571849836]
```

## API

所有函数接收 `(lng, lat)`，顺序为**经度、纬度**，单位为**十进制度**，返回
`[lng, lat]`。数字字符串输入仍然支持；非法输入返回 `NaN` 分量，不抛异常。

| 函数                                                      | 说明                                                                              |
| --------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `bd09togcj02(bdLng, bdLat)`                               | BD-09 → GCJ-02                                                                    |
| `gcj02tobd09(lng, lat)`                                   | GCJ-02 → BD-09                                                                    |
| `wgs84togcj02(lng, lat)`                                  | WGS-84 → GCJ-02；自适应网格外返回原值                                             |
| `gcj02towgs84(lng, lat)`                                  | GCJ-02 → WGS-84；历史上的**一步近似**，公式与 2.1.x 一致                          |
| `gcj02towgs84Exact(lng, lat, maxIterations?, tolerance?)` | GCJ-02 → WGS-84；固定点迭代数值逆，默认 `maxIterations = 10`、`tolerance = 1e-9°` |
| `wgs84tobd09(lng, lat)`                                   | WGS-84 → BD-09，经 GCJ-02 中转                                                    |
| `bd09towgs84(lng, lat)`                                   | BD-09 → WGS-84，经 GCJ-02 中转（默认一步逆）                                      |
| `out_of_china(lng, lat)`                                  | 判断是否在自适应网格覆盖范围之外                                                  |
| `isInChina(lng, lat)` / `contains`                        | 判断是否在自适应网格覆盖范围内                                                    |
| `isOutOfChina(lng, lat)`                                  | `out_of_china` 的别名                                                             |
| `getGridInfo()`                                           | 返回网格 bbox、深度、叶子数、九段线填充和来源信息                                 |
| `constants`                                               | 只读常量：`PI`、`X_PI`、`KRASOVSKY_A`、`KRASOVSKY_EE`、`CHINA_BOUNDS`             |

TypeScript 声明在 [`index.d.ts`](index.d.ts)，支持默认导入、命名导入和浏览器全局类型。

## 参数与精度

### 核心参数

| 参数                |                                   值 | 单位               | 来源                                                 |
| ------------------- | -----------------------------------: | ------------------ | ---------------------------------------------------- |
| 长半轴 `a`          |                            6,378,245 | m                  | 克拉索夫斯基 1940 椭球，EPSG:7024                    |
| 扁率倒数 `1/f`      |                                298.3 | —                  | 同上                                                 |
| 第一偏心率平方 `e²` |                 0.006693421622965943 | —                  | `2f - f²`，与代码常量差为 0                          |
| `X_PI`              |                    52.35987755982988 | rad / BD-09 度单位 | `π × 3000 / 180`                                     |
| 网格根 bbox         | 73.5023–135.0957°E，3.3971–53.5633°N | °                  | DataV 边界 + 九段线填充生成的网格，向外取整 4 位小数 |

### 精度结论

- **正变换**：在网格覆盖范围内采样 44,748 点，WGS-84 → GCJ-02 的偏移量为
  22.92–696.99 m，均值 420.17 m，与公开资料中“通常 100–700 m”的量级一致。
- **默认逆变换**：`gcj02towgs84` 的一步近似残差均值为 0.82 m、P95 为 2.20 m、
  最大 4.78 m（高纬度地区更明显）。需要亚米级一致性时请使用
  `gcj02towgs84Exact`（44,748 点最大残差约 5.4 × 10⁻⁷ m）。
- **BD-09 往返**：`gcj02tobd09` 后再 `bd09togcj02` 的最大误差约 0.22 m。
- **中国范围边界**：`out_of_china` 使用由 DataV 国家边界 + 九段线填充生成的 5 层
  自适应网格（299 个叶子 bbox，边界格约 1.9248° × 1.5677°）；相对扩展真值的精确率约
  80.8%、召回率 100%，九段线内部采样覆盖 100%。详见 [`docs/point-in-china.md`](docs/point-in-china.md)。

![逆变换残差](docs/assets/inverse-cdf.svg)

> 没有 GCJ-02 / BD-09 的公开官方规范，以上“精度”是相对事实标准公式的自洽性检验，
> 不是相对官方保密算法的真值误差。测绘级应用请用权威控制点交叉验证。

完整推导、误差统计和复现方法见 [`docs/parameters.md`](docs/parameters.md) 与
[`docs/accuracy.md`](docs/accuracy.md)。

## 中国范围点判定（可选子模块）

`coordtransform/china` 使用 DataV GeoAtlas 中国边界（GCJ-02）并合并九段线范围填充，生成多尺度 bbox 四叉树，
用于快速判断一个点是否在中国范围内。主包的 `out_of_china` 和坐标转换也使用同一份网格数据。

```js
const { isInChina, getGridInfo } = require('coordtransform/china');

isInChina(116.404, 39.915); // true
isInChina(139.6917, 35.6895); // false
isInChina(115, 10); // true（九段线范围内海域）
getGridInfo(); // bbox、深度、叶子数、数据来源和 SHA-256
```

默认 `maxDepth = 5`：内部区域保留大 bbox，边界按需细分到约 1.9248° × 1.5677°；共 299 个叶子 bbox，
内嵌数据约 4.7 KB；生成网格坐标保留 4 位小数。与旧版矩形（2.x 及以前）相比（以 DataV 边界 + 九段线范围填充为真值，
在边界 bbox 内采样 200,000 点）：

| 方案                             | 精确率 |  召回率 |          吞吐 |
| -------------------------------- | -----: | ------: | ------------: |
| 旧版矩形（2.x 及以前）           |  36.7% | 99.988% |  1.17 亿次/秒 |
| 自适应 bbox 网格 depth=5（默认） |  80.8% |    100% | 1,599 万次/秒 |
| 自适应 bbox 网格 depth=6（可选） |  87.7% |    100% | 1,500 万次/秒 |
| DataV 多边形直接点包含           |   100% |    100% |   6.6 万次/秒 |

九段线内部 10,000 个随机采样点全部命中，未发现空洞或漏填。详细的数据来源、划分方式、
各深度对比和限制见 [`docs/point-in-china.md`](docs/point-in-china.md)。

## 中国境内“退化网格”方案评估

我们评估了用规则网格（NTv2 风格的双线性内插）和自适应/退化四叉树近似 GCJ-02 偏移场，
并把实现和基准放在仓库中：

- 规则网格要得到 0.09 m 最大误差需要 0.01° 步长、30,520,770 个节点、约 244 MB 内存，
  吞吐仅约为解析公式的 1.3 倍；
- 0.1° 网格（约 2.45 MB）最大误差 8.46 m，吞吐约为解析公式的 3.4 倍；
- 自适应/退化四叉树在 20 m 容差下仍有 36 m 实测最大误差，叶子数 42.7 万、估算内存
  68 MB，速度和精度都劣于同量级的规则网格。

结论：**网格/退化网格不适合作为本库默认方案**；它只在“应用层需要百万级渲染且能接受
2–10 m 误差”的特定场景有价值。详细实验、图表、误差上界推导和实现建议见
[`docs/degenerate-grid.md`](docs/degenerate-grid.md)。

![网格误差](docs/assets/grid-error.svg)

## 开发

要求 Node.js >= 20.19（推荐 22，见 `.nvmrc`）。

```bash
npm install
npm test              # Node 内置测试运行器
npm run test:coverage # 覆盖率
npm run test:types    # TypeScript 声明检查
npm run lint          # ESLint
npm run format:check  # Prettier
npm run validate      # 重新生成参数校验数据
npm run build:china-grid # 从 DataV 快照重建中国范围 bbox 网格
npm run benchmark:china-grid # 重新运行中国范围点判定基准
npm run benchmark:grid # 重新运行偏移场网格基准（约 30 秒）
npm run docs:assets   # 重新生成 docs/assets/*.svg
```

目录结构：

```text
.
├── index.js                  # UMD / CommonJS 实现（浏览器可直接引用）
├── index.mjs                 # ESM 入口
├── index.d.ts                # TypeScript 声明
├── lib/                      # 可选子模块（中国范围点判定）
├── data/                     # DataV 边界快照与生成的 bbox 网格
├── docs/                     # 参数查证、精度说明、网格评估、数据与图表
├── examples/                 # Node 与浏览器示例
├── experimental/             # 偏移场网格实验实现
├── scripts/                  # 参数校验、基准、图表生成
├── test/                     # 单元测试与精度测试
├── test-d/                   # 类型使用测试
└── .github/                  # CI、Issue/PR 模板
```

## 引用

如果本库对你有帮助，可以引用为：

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

## 贡献与许可

欢迎提交 Issue 和 Pull Request，请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。
行为准则见 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)，安全问题见
[SECURITY.md](SECURITY.md)。

本项目采用 [MIT License](LICENSE)。
