# Spec Delta

## ADDED Requirements

### Requirement: 单元与组件测试工具链
项目 SHALL 使用 Vitest + jsdom + `@vue/test-utils` 运行 `tests/*.spec.js`，并通过 `yarn test`、`yarn test:watch`、`yarn coverage` 暴露测试与覆盖率命令。测试 SHALL NOT 依赖真实浏览器、真实 LLM 或真实 PDF CDN。

#### Scenario: 无浏览器运行测试
- **WHEN** 在无浏览器环境执行 `yarn test`
- **THEN** 全部测试稳定通过，且没有真实网络请求

### Requirement: 覆盖率统计口径与 95% 门槛
覆盖率 SHALL 使用 V8 provider，include 仅为 `src/**/*.js` 与 `src/**/*.vue`，exclude `src/templates/**`、`src/locales/**`、`node_modules/**`；`const.js` SHALL 计入分母。`coverage.thresholds` 的 lines、statements、functions、branches SHALL 均为 95。SHALL NOT 用大面积 ignore、把模板 JSON 计入分母或测试第三方库内部来凑覆盖率。

#### Scenario: 覆盖率达标
- **WHEN** 执行 `yarn coverage`
- **THEN** 四项指标均 ≥ 95%，报告不包含模板 JSON 与 locales
