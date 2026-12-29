# Spec Delta

## ADDED Requirements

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
