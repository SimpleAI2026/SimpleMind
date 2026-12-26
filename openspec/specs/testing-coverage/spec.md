# testing-coverage Specification

## Purpose

定义 SimpleMind 的测试工具链与覆盖率门槛。依据当前 `vitest.config.js` 与 `package.json`。

## Requirements

### Requirement: 测试命令与环境
项目 SHALL 使用 Vitest + jsdom + `@vue/test-utils`，测试文件为 `tests/*.spec.js`，并通过 `yarn test`、`yarn test:watch`、`yarn coverage` 运行。测试 SHALL NOT 依赖真实浏览器、真实 LLM 或真实 PDF CDN。

#### Scenario: 运行测试
- **WHEN** 执行 `yarn test`
- **THEN** 在 jsdom 环境运行全部 `tests/*.spec.js`

### Requirement: 覆盖率口径与门槛
覆盖率 SHALL 使用 V8 provider，include 为 `src/**/*.js` 与 `src/**/*.vue`，exclude `src/templates/**`、`src/locales/**`、`node_modules/**`。门槛 SHALL 为 lines、statements、functions 各 95%，branches 90%（分支门槛由最初的 95% 调整而来）。SHALL NOT 通过 skip、删除断言、扩大 exclude 或大面积 ignore 制造通过率。`coverage/` SHALL NOT 入库。

#### Scenario: 覆盖率检查
- **WHEN** 执行 `yarn coverage`
- **THEN** lines / statements / functions ≥ 95% 且 branches ≥ 90%，否则命令失败
