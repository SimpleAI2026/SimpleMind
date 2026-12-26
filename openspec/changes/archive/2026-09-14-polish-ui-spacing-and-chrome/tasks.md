# Tasks

## 1. P0 间距与工具栏密度（已落地）

- [x] 1.1 `:root` 间距变量；工具栏组内 gap 8px、组间 12px；padding `8px 12px`，不改子项顺序。
- [x] 1.2 `.toolbar-group` 包连续已有按钮，组间分隔线不改变顺序。
- [x] 1.3 工具栏按钮统一 `size="small"`；AI 按钮改 `.toolbar-ai-btn`。
- [x] 1.4 `.chart-list`、`.field-row`、`.thinking-item` 间距整理。
- [x] 1.5 `tests/App.spec.js` 增加顺序冻结断言。

## 2. P1 浮层宽度与窄屏（已落地）

- [x] 2.1 ≤600px 保持左上竖排与同一顺序，竖向 gap 8px。
- [x] 2.2 抽屉 / Modal 宽度 `min(设计宽, calc(100vw - 32px))`；卡片 iframe `min(600px, 70vh)`。
- [x] 2.3 设置标签列对齐；工具栏半透明与 blur；中间宽度同一条横向滚动。

## 3. P2 颜色 token（已落地，暗色可选未做）

- [x] 3.1 chrome 颜色进 CSS 变量，`colorPrimary` 跟随 `themeRootFillColor`。
- [x] 3.2 右键菜单使用 `--chrome-*`。
- [x] 3.3 对齐默认 `lineColor` / 背景色。
- **未完成（推迟 / 可选，未做）**：3.4 （推迟，可选）主题 `dark` 时启用 `darkAlgorithm` 与 chrome 深色变量。

## 4. P3 收尾（未做）

- **未完成（推迟 / 可选，未做）**：4.1 `index.html` `lang` 随 `settings.language`。
- **未完成（推迟 / 可选，未做）**：4.2 `card.html` 间距 / 页边（独立 PR）。
- **未完成（推迟 / 可选，未做）**：4.3 全局 `componentSize: 'small'`（有意未采用，仅工具栏按钮 small）。
- [x] 4.4 迁移原计划到本归档，当前冻结序列由 `openspec/specs/editor-toolbar/spec.md` 描述。
