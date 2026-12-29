# Proposal

## Why

桌面 AI 面板停靠打开时（`min-width: 960px`），`public/app.css` 给 `.toolbar` 设置了接近可见画布全宽的固定 `width: calc(100vw - var(--ai-panel-effective-width) - var(--space-4) * 2)`，并让 `.toolbar-inner` `width: 100%` 撑满。实测 1440×900 视口、400px 面板下：工具栏背景外框宽 1008px，而按钮组实际只占约 628px；外框中心虽在可见画布中心 x=520，但内部按钮左对齐导致按钮组中心落在 x≈343（偏离中心约 177px），出现「工具栏没居中、外框比工具宽很多」的视觉问题。

## What Changes

- 在桌面停靠断点（`min-width: 960px`）AI 面板打开时，将 `.toolbar` 与 `.toolbar-inner` 改为按内容紧凑收缩（`width: max-content`）并保留可用画布宽度上限 `max-width`：按钮组能放下时外框宽度紧贴按钮组（仅含正常 padding/border），且整个工具栏在可见画布内水平居中、不覆盖 AI 面板。
- 当可见画布过窄、按钮组自然宽度超过可用空间时，外框不超过可用可见画布宽度（视口两侧保留 `--space-4` 边距），内部 `.toolbar-inner` 横向滚动访问剩余按钮，冻结按钮顺序不变。
- 保持面板关闭时的视口居中、覆盖式断点（`<960px`）行为与移动端（`max-width: 600px`）左上竖排锚点不变；补充 CSS 断言、真实浏览器多尺寸几何测量并更新 `AGENTS.md` 说明。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `editor-toolbar`: 明确桌面 AI 面板停靠时工具栏背景外框紧凑包裹按钮组并在可见画布内居中（修正「工具栏锚点冻结」相关实现偏差，delta 使用独立 ADDED Requirement 以避免覆盖其他未归档变更的 MODIFIED 块）。

## Impact

- **代码**：仅修改 `public/app.css` 的 `@media (min-width: 960px)` 停靠工具栏规则，不改 DOM 结构与按钮顺序。
- **测试与文档**：`tests/app.css.spec.js` 增加外框收缩与上限断言；真实 Chrome 多视口/面板宽度几何测量；`AGENTS.md` UI 约束补充停靠态紧凑居中规则。
- **OpenSpec**：新增 `fix-docked-toolbar-width`（仅含新增独立 Requirement），完成后可独立归档，不覆盖 `update-simplechat-and-fix-ai-panel` 或 `perf-and-ui-polish` 的 MODIFIED 块。
