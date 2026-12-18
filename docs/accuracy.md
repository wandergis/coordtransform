# 精度、误差与兼容性说明

本文回答三个问题：

1. 这个库的转换结果有多准？
2. 哪些误差是公式本身的近似，哪些是人为选择？
3. 3.0.0 是否改变了 2.x 的数值结果？

## 1. “精度”指的是什么

GCJ-02 和 BD-09 没有公开的官方算法规范，本库实现的是社区广泛使用的反推公式。
因此无法给出相对“官方真值”的绝对精度；能做的是：

- 核对有公开出处的椭球常数（见 [`parameters.md`](parameters.md)）；
- 检验正变换与逆变换是否互逆；
- 检验 BD-09 往返是否自洽；
- 检验网格边界替换前后的数值差异；
- 量化自适应网格的边界近似与九段线覆盖。

如果业务要求测绘级精度，应使用有资质的控制点或权威地图服务的坐标作为真值做交叉验证。

## 2. 正变换（WGS-84 → GCJ-02）

正变换是实现事实标准的核心公式，没有额外近似（除了 double 舍入）。在旧矩形范围内
采样 100,000 个点：

- 偏移量最小 19.84 m，平均 387.61 m，最大 709.42 m；
- 与公开资料中“通常偏移 100–700 m”的量级一致；
- 偏移量不是常数，随经纬度剧烈变化（见 `parameters.md` 中的偏移场图）；
- 这里的 **19.84–709.42 m 是 WGS-84 → GCJ-02 的坐标偏移量，不是转换误差**。正变换与
  事实标准公式逐点一致，没有额外近似；相对未公开官方算法的绝对误差无法从本库测得。

椭球常数核对结果：

- `a = 6378245 m`、`1/f = 298.3` 与 EPSG:7024 一致；
- `e² = 2f - f²` 与代码常量在 double 下差为 `0`；
- `PI` 字面量舍入后与 `Math.PI` 差为 `0`；
- `X_PI = PI * 3000 / 180` 与重算差为 `0`。

## 3. 逆变换（GCJ-02 → WGS-84）

### 3.1 默认一步近似

`gcj02towgs84Approx` 保持 2.1.x 的一步近似公式：

```text
wgs ≈ 2 · gcj - forward(wgs = gcj)
```

它在一阶上抵消偏移，但 GCJ-02 的偏移场含高频正弦项，因此残差随位置变化。对旧矩形内 100,000 个点，把逆变换结果再次正变换后与输入 GCJ-02 比较：

| 指标 |    数值 |
| ---- | ------: |
| 平均 | 0.823 m |
| P50  | 0.642 m |
| P95  | 2.200 m |
| P99  | 3.129 m |
| 最大 | 4.778 m |

高纬度地区残差更大，原因是经度方向每度对应的距离随 `cosφ` 减小，而偏移场变化较快。
不能简单说“误差小于 1 米”。

### 3.2 固定点迭代精确逆

`gcj02towgs84Iterative(lng, lat, maxIterations = 10, tolerance = 1e-9)` 迭代修正：

```text
wgs_{k+1} = wgs_k - (forward(wgs_k) - gcj)
```

直到正变换残差小于 `tolerance` 度。默认 `1e-9°` 约为 0.1 mm。实测 100,000 个点：

| 指标 |         数值 |
| ---- | -----------: |
| 平均 | 2.3 × 10⁻⁸ m |
| P95  | 1.0 × 10⁻⁷ m |
| 最大 | 5.4 × 10⁻⁷ m |

![逆变换残差](assets/inverse-cdf.svg)

建议：需要亚米级一致性时使用 `gcj02towgs84Iterative`；需要与旧公式相同的数值结果时使用
`gcj02towgs84Approx`。

### 3.3 收敛与边界

- 固定点迭代在矩形内部通常 2–4 次收敛；
- 若迭代点跨出旧矩形，内部会提前停止；
- **边界单向不一致**：东/北边界附近，矩形内的 WGS-84 点经过正变换后可能落到矩形外。
  此时 `gcj02towgs84Approx` 和 `gcj02towgs84Iterative` 会按“矩形外原样返回”处理，可能无法还原
  原 WGS-84 点。这是矩形开关的固有限制；需要跨境或贴边精度时可使用行政边界判断。
- 自适应网格边界本身是粗粒度外包（约 1.9° 格子），边界附近会有少量假阳性；
  详见 `point-in-china.md` 第 4 节。

## 4. BD-09 往返

`gcj02tobd09` 后再 `bd09togcj02`：

| 指标         |    数值 |
| ------------ | ------: |
| 平均往返误差 | 0.058 m |
| 最大往返误差 | 0.222 m |

BD-09 的逆变换同样是近似的（公式在极坐标上做逆扰动）。该误差对大多数可视化场景可以
忽略；若需要更高精度，可在 `bd09togcj02` 结果上再做固定点迭代。本版本未改默认值。

## 5. 中国范围边界

主包坐标转换仍使用原有的 `out_of_china` 矩形（`73.66–135.05°E / 3.86–53.55°N`），
保持与 2.1.x 一致的转换行为；矩形是快速预过滤，包含邻国部分区域，不是国界。

新增的自适应 bbox 网格点判定通过 `isInChina` / `contains` 和
`coordtransform/china` 子路径提供，使用 DataV 国家边界 + 九段线范围填充：

- 不影响 `out_of_china` 和坐标转换的现有结果；
- 网格外返回 `false`，网格内返回 `true`；
- 网格是外包近似，边界格约 `1.9248° × 1.5677°`，相对扩展真值的精确率约 80.8%、
  召回率 100%；
- 九段线内部由派生填充面参与建模，10,000 个内部采样点全部命中。

详细说明见 [`point-in-china.md`](point-in-china.md)。

## 6. 数值兼容性

GCJ-02 偏移公式、BD-09 转换公式、旧矩形边界和转换路径的行为保持不变；
`out_of_china` 仍使用原矩形，因此坐标转换结果不受新网格影响。

当前 API 中：

- `gcj02towgs84Approx` 对应一步近似，`gcj02towgs84Iterative` 对应固定点迭代；
- `gcj02towgs84Iterative`、`bd09towgs84Iterative`、`isInChina` 等新接口已公开；
- 非法转换输入统一返回 `[NaN, NaN]`，`isInChina` 对非法输入返回 `false`；
- 函数名/参数顺序/返回数组结构、UMD 全局 `coordtransform` 与 CommonJS 入口保持兼容；
- `constants.CHINA_BOUNDS` 仍为旧矩形；
- 新增 `isInChina`、`contains`、`getGridInfo`，以及 `coordtransform/china` 子路径、ESM 入口和 TypeScript 声明。

## 7. 复现

```bash
npm test
npm run validate
npm run benchmark:grid
```

验证脚本与数据：

- `scripts/validate-parameters.js` → `docs/data/parameter-validation.json`
- `test/core.test.js`、`test/accuracy.test.js`
- `scripts/benchmark-grid.js` → `docs/data/grid-benchmark.json`
