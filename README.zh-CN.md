![coordtransform](docs/assets/readme-banner.svg)

[English](README.md) · **简体中文**

`coordtransform` 在 **WGS-84**、**GCJ-02**（国测局坐标 / 火星坐标）和 **BD-09**（百度坐标）
之间转换坐标，并提供基于自适应 bbox 网格的快速中国范围点判定。库没有运行时依赖，
支持 CommonJS、ESM、浏览器 UMD 和 TypeScript 类型声明。

> **3.0.0 变更**：新增基于自适应网格的中国范围点判定接口（`isInChina` /
> `coordtransform/china`）。原有 `out_of_china` 矩形和坐标转换行为保持不变，详见
> [CHANGELOG.md](CHANGELOG.md)。

## 一眼看懂

| 项目            | 内容                                                        |
| --------------- | ----------------------------------------------------------- |
| **支持坐标系**  | WGS-84、GCJ-02、BD-09                                       |
| **输入 / 输出** | `(lng, lat)` 十进制度 → `[lng, lat]`                        |
| **运行环境**    | 运行时零依赖；Node.js >= 18；浏览器通过 UMD 直接引用        |
| **模块格式**    | CommonJS、ESM、浏览器 UMD/AMD、TypeScript                   |
| **逆向方式**    | 快速一步近似；固定点迭代数值逆                              |
| **中国范围**    | 基于 DataV GeoAtlas 边界 + 九段线范围填充的自适应 bbox 网格 |
| **包体积**      | 核心 `index.js` 自包含；网格数据已内嵌                      |

## 快速开始

```bash
npm install coordtransform
```

**CommonJS**

```js
const coordtransform = require('coordtransform');

const wgsToGcj = coordtransform.wgs84togcj02(116.404, 39.915);
const gcjToWgs = coordtransform.gcj02towgs84Approx(116.404, 39.915);
const bd = coordtransform.gcj02tobd09(116.404, 39.915);
```

**ESM**

```js
import coordtransform, { wgs84togcj02, gcj02towgs84Iterative } from 'coordtransform';

const gcj = wgs84togcj02(116.404, 39.915);
const wgs = gcj02towgs84Iterative(gcj[0], gcj[1]);
```

**浏览器**

```html
<script src="index.js"></script>
<script>
  const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
  const wgs = coordtransform.gcj02towgs84Iterative(gcj[0], gcj[1]);
</script>
```

所有转换函数接收 `(lng, lat)`，返回 `[lng, lat]`。支持数字字符串；非法输入返回
`[NaN, NaN]`，不抛出异常。`isInChina` 对非法输入返回 `false`。

### 示例输出

输入 `(116.404, 39.915)`：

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

| 函数                                                          | 用途                                                               |
| ------------------------------------------------------------- | ------------------------------------------------------------------ |
| `wgs84togcj02(lng, lat)`                                      | WGS-84 → GCJ-02；旧矩形外返回原值                                  |
| `gcj02tobd09(lng, lat)`                                       | GCJ-02 → BD-09                                                     |
| `bd09togcj02(bdLng, bdLat)`                                   | BD-09 → GCJ-02                                                     |
| `gcj02towgs84Approx(lng, lat)`                                | GCJ-02 → WGS-84；快速一步近似                                      |
| `gcj02towgs84Iterative(lng, lat, maxIterations?, tolerance?)` | GCJ-02 → WGS-84；固定点迭代数值逆                                  |
| `wgs84tobd09(lng, lat)`                                       | WGS-84 → BD-09，经 GCJ-02 中转                                     |
| `bd09towgs84(lng, lat)`                                       | BD-09 → WGS-84，经 GCJ-02 中转，使用一步近似逆                     |
| `bd09towgs84Iterative(lng, lat, maxIterations?, tolerance?)`  | BD-09 → WGS-84，经 GCJ-02 中转，使用迭代逆                         |
| `out_of_china(lng, lat)`                                      | 坐标转换使用的旧中国矩形判断                                       |
| `isInChina(lng, lat)` / `contains(lng, lat)`                  | 判断是否在自适应中国网格之内                                       |
| `getGridInfo()`                                               | 网格 bbox、深度、叶子数、九段线填充元数据和校验和                  |
| `constants`                                                   | 只读的 `PI`、`X_PI`、`KRASOVSKY_A`、`KRASOVSKY_EE`、`CHINA_BOUNDS` |

### 从 2.x 升级

| 2.x 逆变换名称      | 3.0.0 名称              |
| ------------------- | ----------------------- |
| `gcj02towgs84`      | `gcj02towgs84Approx`    |
| `gcj02towgs84Exact` | `gcj02towgs84Iterative` |

`out_of_china` 保留原有矩形行为；需要自适应网格判定时使用 `isInChina`。

## 中国范围点判定

自适应网格判定可以从主包或可选的 `coordtransform/china` 子路径使用；它与坐标转换
使用的旧矩形 `out_of_china` 相互独立：

```js
const { isInChina, contains, getGridInfo } = require('coordtransform/china');

isInChina(116.404, 39.915); // true，北京
isInChina(139.6917, 35.6895); // false，东京
isInChina(115, 10); // true，九段线范围内海域
contains(115, 10); // true
getGridInfo().leafCount; // 299

// 网格输入应为 GCJ-02；WGS-84 需先转换：
const gcj = coordtransform.wgs84togcj02(116.404, 39.915);
isInChina(gcj[0], gcj[1]); // true

// 旧矩形和网格相互独立：
coordtransform.out_of_china(106.9, 47.9); // false，旧矩形
isInChina(106.9, 47.9); // false，自适应网格
```

浏览器中加载 `lib/china-grid.js` 会得到全局对象 `coordtransformChina`；`index.js`
也在 `coordtransform` 上暴露同一组函数。

网格输入应为 **GCJ-02** 坐标；它由 DataV GeoAtlas `100000.json` 和派生的南海九段线填充面构建：

- 根 bbox：`[73.5023, 3.3971, 135.0957, 53.5633]`，坐标保留 4 位小数；
- 5 层四叉树，**299 个叶子 bbox**，最大格子约 `1.9248° × 1.5677°`（南北约 174 km）；
- 相对 DataV 边界 + 九段线填充，**精确率 80.8% / 召回率 100%**；
- 九段线填充内部 10,000 个采样点覆盖率 **100%**；
- 基准中每秒约 1,400–1,700 万次点查询。

**边界提示**：网格是外包近似，最大格子约 `1.9248° × 1.5677°`，边界附近最多可能接受
一个边界格之外的区域，不应作为精确国界使用。数据来源、构建方式、深度取舍和限制见
[docs/point-in-china.md](docs/point-in-china.md)（[英文摘要](docs/point-in-china.en.md)）。

## 精度与限制

### WGS-84 → GCJ-02：偏移量不是误差

WGS-84 转 GCJ-02 会施加一个有意的非线性偏移。在旧矩形范围内采样 100,000 个点，
偏移量为 **19.84–709.42 m**，均值 **387.61 m**。这是 GCJ-02 相对 WGS-84 的坐标偏移，
不是转换误差；同一地点在两套坐标系下的经纬度本来就相差数百米。

GCJ-02 和 BD-09 没有公开的官方算法规范。本库实现的是社区广泛使用的反推公式，
因此无法给出相对未公开官方算法的绝对误差。生产环境如需权威精度，应使用权威地图
服务或实测控制点做交叉验证。

### 逆变换与往返误差

| 操作                             |         平均 |          P95 |         最大 | 说明                                                     |
| -------------------------------- | -----------: | -----------: | -----------: | -------------------------------------------------------- |
| `gcj02towgs84Approx`（一步近似） |      0.823 m |      2.200 m |      4.778 m | 将逆变换结果再次正变换后，与输入 GCJ-02 点的距离         |
| `gcj02towgs84Iterative`          | 2.3 × 10⁻⁸ m | 1.0 × 10⁻⁷ m | 5.4 × 10⁻⁷ m | 固定点数值逆；默认 `maxIterations=10`、`tolerance=1e-9°` |
| `gcj02tobd09` → `bd09togcj02`    |      0.058 m |            — |      0.222 m | BD-09 往返误差                                           |

一步近似残差在高纬度地区更大，因为经度方向每度对应的地面距离随 `cos(纬度)` 减小。
需要亚米级一致性时使用 `gcj02towgs84Iterative`；默认值仍是快速的一步近似公式。

### 中国范围网格

自适应网格作为公开的中国范围点判定接口提供；`out_of_china` 和坐标转换中的 GCJ-02
范围判断保留原矩形，确保现有转换结果不变。网格是粗粒度外包近似，优先保证速度和连续
覆盖，不应把它当作精确国界。详细校验见 [docs/accuracy.md](docs/accuracy.md) 和
[docs/parameters.md](docs/parameters.md)。

## 文档

实现细节和可复现的校验记录在 `docs/`：

- [docs/parameters.md](docs/parameters.md)：常量、单位、公式、边界条件和来源
- [docs/accuracy.md](docs/accuracy.md)：误差定义、逆变换和兼容性（[英文摘要](docs/accuracy.en.md)）
- [docs/point-in-china.md](docs/point-in-china.md)：DataV 边界、九段线填充和网格取舍（[英文摘要](docs/point-in-china.en.md)）
- [docs/degenerate-grid.md](docs/degenerate-grid.md)：GCJ-02 偏移场的网格近似评估
- [docs/assets/](docs/assets/)：示意图和图表
- [examples/](examples/)：Node.js 和浏览器示例

## 开发

运行时支持 Node.js >= 18；开发和测试工具要求 Node.js >= 20.19（推荐 22，见 `.nvmrc`）。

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

贡献说明见 [CONTRIBUTING.md](CONTRIBUTING.md)，行为准则见
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)，安全问题见 [SECURITY.md](SECURITY.md)。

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

机器可读的引用信息见 [CITATION.cff](CITATION.cff)。

## 许可

[MIT](LICENSE)
