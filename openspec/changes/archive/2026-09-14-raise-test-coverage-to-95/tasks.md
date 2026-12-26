# Tasks

## 1. 工具链

- [x] 1.1 加入 Vitest + jsdom + `@vue/test-utils` + `@vitest/coverage-v8`，新增 `yarn test` / `yarn test:watch` / `yarn coverage`。
- [x] 1.2 配置覆盖率 include / exclude 与四项 95% 阈值。

## 2. 分模块测试

- [x] 2.1 P0：`storage` → `libai` → `parser`。
- [x] 2.2 导入 `const.js` 并校验中英 locale key 集合一致。
- [x] 2.3 P1：`utils.js`、`TouchEvent.js`（容器外触摸 early-return）。
- [x] 2.4 P2：`App.vue` 交互与 `main.js` 挂载；未从 `App.vue` 抽出纯函数。
- [x] 2.5 P3：模板 JSON 可解析性质量网。

## 3. 验收

- [x] 3.1 `yarn test` 112 条全绿；`yarn coverage` 四项 ≥ 95%；不提交 `coverage/`。
- **未完成（推迟 / 可选，未做）**：3.2 （可选，未做）Playwright E2E 烟测。
- **未完成（推迟 / 可选，未做）**：3.3 （可选，未做）把 `card.html` 渲染逻辑抽到模块并计入覆盖率。
- [x] 3.4 迁移原计划到本归档，当前行为由 `openspec/specs/testing-coverage/spec.md` 描述。
