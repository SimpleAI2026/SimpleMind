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
