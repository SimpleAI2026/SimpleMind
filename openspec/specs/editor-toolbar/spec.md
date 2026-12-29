# editor-toolbar Specification

## Purpose

冻结 Editor 工具栏的控件顺序与锚点，避免后续样式或功能改动重排、删除或搬走工具栏。序列依据当前 `src/views/EditorView.vue` 的 `.toolbar-inner`、`tests/App.spec.js` 的顺序断言与 `AGENTS.md`。

## Requirements

### Requirement: 工具栏控件顺序冻结
Editor 工具栏按钮顺序 MUST 保持为：

```
[返回主页] [- 100% +] [<] [>] [+] [🗑] [↓] [⇅] [▦] [⚙] [AI生成]
```

对应控件依次为：返回主页（`HomeOutlined`）、缩小 / 百分比 / 放大、撤销、重做、新建、新增子节点、仅删除当前节点、导出导入、详细/简单模式切换、卡片视图、设置、AI生成。该序列是 ui-polish 冻结序列去掉「设置思考模版」按钮、并在最前加入「返回主页」后的结果。

#### Scenario: 顺序断言
- **WHEN** 渲染 Editor 工具栏
- **THEN** `.toolbar-inner button` 的 `title` 依次为「返回主页、返回、前进、新建、新增子节点、仅删除当前节点、导出导入、详细/简单模式切换、卡片视图、设置、AI生成」

### Requirement: 允许与禁止的工具栏改动
后续改动 MAY 调整这些控件之间的 gap / padding / 视觉分隔线、size、颜色、圆角、背景与状态，MAY 继续使用 `mobile-hide` / `mobile-hide-text` 隐藏缩放簇与 AI 文案。改动 SHALL NOT 重排、删除、合并进 overflow / 汉堡菜单，或把部分按钮搬到另一条栏；若使用 `.toolbar-group` 包裹，各组按 DOM 顺序拼接后 MUST 仍是冻结序列。

#### Scenario: 调整间距
- **WHEN** 样式改动调整工具栏 gap 或加入分组分隔线
- **THEN** 控件顺序与数量保持不变

### Requirement: 工具栏锚点冻结
桌面端工具栏 SHALL 保持顶部水平居中的悬浮条；移动端（`max-width: 600px`）SHALL 保持左上竖排，顺序与桌面相同。SHALL NOT 把工具栏改到底栏、右侧或占满宽度的顶栏。工具栏 SHALL 保持在 `#mindMapContainer` 之外，作为其兄弟节点。

#### Scenario: 窄屏工具栏
- **WHEN** 视口宽度不超过 600px
- **THEN** 工具栏仍位于左上并纵向排列，缩放簇隐藏，其余项相对顺序不变

### Requirement: AI 面板停靠时工具栏紧凑包裹与居中
桌面停靠断点（`min-width: 960px`）且 AI 面板打开时，`.toolbar` 外框与 `.toolbar-inner` SHALL 按按钮组内容紧凑收缩（`width: max-content`），SHALL NOT 被拉宽为整段可见画布宽度；工具栏中心 SHALL 对齐可见画布中心 `(100vw - var(--ai-panel-effective-width)) / 2`。当按钮组自然宽度超过可用画布空间时，外框 SHALL 受 `max-width` 约束且不覆盖 AI 面板，剩余按钮经 `.toolbar-inner` 横向滚动访问，按钮顺序保持不变。

#### Scenario: 常规桌面停靠时外框贴合按钮并居中
- **WHEN** 在 1440×900 视口打开 400px 宽的右侧 AI 面板（可见画布宽 1040px、中心 x=520）
- **THEN** `.toolbar` 与 `.toolbar-inner` 的水平中心均位于可见画布中心（x=520，偏差不超过 2px），外框宽度与首尾可见按钮跨度之差不超过 40px（仅为自身 padding/border，不再拉宽至约 1008px），且外框右边缘位于面板左边缘左侧

#### Scenario: 超宽面板挤压画布时工具栏限宽内部滚动
- **WHEN** 在 1000×900 视口、面板偏好宽度 720px 下打开 AI 面板（有效面板宽 640px，可见画布宽 360px、中心 x=180）
- **THEN** `.toolbar` 外框宽度不超过 328px（可见画布宽 360px 减去两侧 `--space-4` 边距），外框中心在 x=180（偏差不超过 2px）且右边缘不超过面板左边缘 360px；被裁切的按钮可通过 `.toolbar-inner` 横向滚动进入可见区域，按钮相对顺序不变

#### Scenario: 关闭面板恢复视口中心紧凑工具栏
- **WHEN** 在桌面视口关闭右侧 AI 面板（`.app-shell` 移除 `ai-panel-open`）
- **THEN** 工具栏恢复以视口 50% 为中心水平展示，外框仍贴合按钮组自然宽度而不占满视口
