# Proposal

## Why

规划时 SimpleMind 没有任何测试：`package.json` 只有 `dev` / `build` / `preview`，没有测试依赖、测试文件或 CI，语句 / 行 / 函数 / 分支覆盖率实测为 0%。需要建立测试网并把可执行 `src` 的 V8 覆盖率四项提升到 ≥ 95%，为后续性能与 UI 改动提供回归保障。

## What Changes

- 引入 Vitest 3.2.4 + jsdom + `@vue/test-utils` + `@vitest/coverage-v8`，新增 `yarn test` / `yarn test:watch` / `yarn coverage`。
- 覆盖率 include `src/**/*.js`、`src/**/*.vue`，exclude `src/templates/**`、`src/locales/**`、`node_modules/**`；`const.js` 计入分母。
- 按 P0 `storage` / `libai` / `parser` → `const` → P1 `utils` / `TouchEvent` → P2 `App.vue` / `main.js` → P3 模板可解析性的顺序补测试。
- 不用 `istanbul ignore` 大面积忽略、不把模板 JSON 计入分母、不测第三方库内部来凑覆盖率。

## Capabilities

### New Capabilities

- `testing-coverage`: 测试工具链、覆盖率统计口径与 95% 门槛。

### Modified Capabilities

## Impact

- 配置：`vitest.config.js`、`vite.config.js`（`@` → `./src` alias）、`package.json` scripts。
- 测试：`tests/*.spec.js`、`fixtures/`。
- 落地结果：112 条测试；Statements / Functions / Lines 100%，Branches 97.85%。
- 未落地（计划标为可选、不计入 95% 分母）：Playwright E2E；卡片 `card.html` 内联脚本抽取。
- 历史资料：本目录 `design.md` 是原 `plan/test-coverage-95.md` 的逐字副本。本记录属于 OpenSpec 采用前的计划迁移；当前门槛以 `openspec/specs/testing-coverage/spec.md` 为准（分支门槛此后已调整为 90）。
