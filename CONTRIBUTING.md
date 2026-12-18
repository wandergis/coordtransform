# 贡献指南

感谢你愿意改进 `coordtransform`。本项目保持**零运行时依赖**和**浏览器可直接引用**两个
核心约束；提交改动前请先阅读以下约定。

## 开发环境

- Node.js >= 20.19（开发和测试工具要求；运行时支持 Node.js >= 18；推荐 22，见 `.nvmrc`）
- npm

```bash
git clone https://github.com/wandergis/coordtransform.git
cd coordtransform
npm ci
npm test
npm run lint
npm run test:types
```

提交前至少运行：

```bash
npm run format:check && npm run lint && npm test && npm run test:types
```

## 代码约定

- 运行时不要增加第三方依赖；`index.js` 必须保持 UMD，可在浏览器通过 `<script>` 直接加载。
- 保持 `[lng, lat]` 参数顺序、十进制度单位和现有导出名不变。
- 修改核心公式、常量或边界判断时，必须在 `docs/parameters.md` 或 `docs/accuracy.md`
  说明依据，并补充或更新 `test/` 中的测试。
- 修改数值行为前先确认是否影响 2.1.x 兼容性；若必须改变默认结果，请在 PR 中明确说明
  并更新 `CHANGELOG.md`。
- 新增参数或演示数据时，优先写脚本生成（`scripts/`），不要把手工数字写进文档表格。
- 代码使用 2 空格缩进、单引号、分号；交给 Prettier 格式化。
- 注释只解释不明显的约束和来源，不要复述代码。

## 目录说明

| 路径                      | 用途                                         |
| ------------------------- | -------------------------------------------- |
| `index.js`                | UMD / CommonJS 主入口                        |
| `index.mjs`、`index.d.ts` | ESM 入口与类型声明                           |
| `docs/`                   | 参数查证、精度说明、退化网格评估、图表与数据 |
| `examples/`               | Node 与浏览器示例                            |
| `experimental/`           | 实验性实现，不随 npm 包发布                  |
| `scripts/`                | 参数校验、基准、图表生成                     |
| `test/`、`test-d/`        | 单元测试与类型使用测试                       |
| `.github/`                | CI、Issue/PR 模板、Dependabot                |

## 报告问题

- 使用 Issue 模板；说明预期、实际结果、最小复现代码、输入坐标和 Node/浏览器版本。
- 坐标问题请同时说明坐标系（WGS-84 / GCJ-02 / BD-09）和坐标顺序。
- 安全问题请按 [SECURITY.md](SECURITY.md) 私下报告，不要公开 Issue。

## Pull Request

1. 从 `master` 切出独立分支，分支名建议使用 `fix/...`、`feat/...`、`docs/...`、`chore/...`。
2. 一个 PR 聚焦一件事；说明改了什么、为什么、如何验证。
3. 确认 CI 通过，并填写 PR 模板中的兼容性与文档检查项。
4. 提交信息建议使用 Conventional Commits 风格（如 `fix: ...`、`docs: ...`、`test: ...`）。

## 许可

提交贡献即表示你同意以 [MIT License](LICENSE) 授权你的贡献。
