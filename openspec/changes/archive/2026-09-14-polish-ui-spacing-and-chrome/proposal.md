# Proposal

## Why

用户目标是美化样式（尤其控件间距）以及整体颜色与布局。规划时 chrome 间距只有散落的 2/4/6/8/10/14px 写死值，工具栏 `gap` 仅 4px；工具栏、右键菜单颜色硬编码且不随主色；设置 / 抽屉 / 卡片浮层宽度不随断点变化。规划来源：PR #22 / `cursor/ui-polish-plan-b7c5`。

## What Changes

- **硬约束**：工具栏控件顺序冻结，只允许改 gap / padding / 分隔线 / 颜色 / 圆角 / 状态；不得重排、删除、折叠或搬家；桌面顶中、移动端左上竖排锚点不变。规划时序列为 `[- 100% +] [<] [>] [+] [🗑] [↓] [⇅] [☰] [▦] [⚙] [AI生成]`，其中 `[☰]` 是后来主页改版移除的「设置思考模版」按钮。
- P0：4px 基准间距 token；工具栏组内 gap 8px、组间 12px，`.toolbar-group` 只包连续按钮；工具栏按钮统一 `size="small"`；`.chart-list`、`.field-row`、抽屉卡片间距整理。
- P1：窄屏浮层宽度 `min(设计宽, calc(100vw - 32px))`，卡片 iframe 高度 `min(600px, 70vh)`；设置标签列对齐；工具栏半透明 + `backdrop-filter`；中间宽度允许同一条横向滚动。
- P2：chrome 颜色进 CSS 变量并与 `colorPrimary` 对齐；右键菜单共用 `--chrome-*`；对齐 `lineColor` / 背景默认值。
- 不回退性能改动：`100vh` 画布与抽屉 `v-if`。

## Capabilities

### New Capabilities

- `editor-toolbar`: Editor 工具栏控件顺序与锚点冻结。

### Modified Capabilities

## Impact

- 代码：`public/app.css`、`App.vue` 模板 class（后为 `src/views/EditorView.vue`）、`tests/App.spec.js` 顺序冻结断言。
- 落地：P0–P2 已落地。
- 推迟：P2-4 暗色 `darkAlgorithm` + chrome 深色变量；P3-1 `index.html` `lang` 随语言；P3-2 `card.html` 间距；P3-3 未采用全局 `componentSize: 'small'`。
- 历史资料：本目录 `design.md` 是原 `plan/ui-polish.md` 的逐字副本。当前冻结序列以 `openspec/specs/editor-toolbar/spec.md` 为准。
