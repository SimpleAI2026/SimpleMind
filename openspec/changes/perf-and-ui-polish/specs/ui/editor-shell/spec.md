# Spec Delta

## Purpose

定义 Editor 工具栏、设置/AI Prompt/卡片 Modal、AI 侧栏、边缘开关与右键菜单的视觉一致性、响应式边界和死样式清理规则，并保持冻结的工具栏顺序与锚点。

## ADDED Requirements

### Requirement: 工具栏顺序与锚点冻结
Editor 工具栏 MUST 保持冻结顺序（返回主页最前，其后为缩放簇、前进/后退、新建/新增子节点/删除、导入导出、模式切换、卡片视图、设置、AI 生成）以及桌面顶中、移动端左上竖排的锚点；样式调整 MUST 只涉及间距、内边距、分隔线、圆角、颜色与状态，MUST NOT 增删、重排或折叠控件。

#### Scenario: 桌面顺序检查
- **WHEN** 渲染 Editor 工具栏
- **THEN** `.toolbar-inner` 内按钮的 title 顺序与基线完全一致，`.toolbar-group` 分组仍只包裹连续既有控件

#### Scenario: 移动端竖轨
- **WHEN** 视口宽度不超过 600px
- **THEN** 工具栏仍位于左上角并纵向排列，缩放簇与 AI 文案隐藏，按钮触控尺寸不小于 32px，剩余按钮顺序不变

### Requirement: 工具栏视觉状态统一
工具栏按钮 MUST 使用统一的小尺寸、圆角、悬停/激活/禁用/键盘焦点状态与间距 token；分组分隔线在浅/暗主题下 MUST 使用对应分隔 token；工具栏必须保持半透明模糊表面，同时在暗色主题下切换为暗色表面。

#### Scenario: 暗色主题下操作工具栏
- **WHEN** 在暗色主题下悬停、聚焦或点击工具栏按钮
- **THEN** 悬停/焦点/激活反馈与暗色表面协调，模式激活态与 AI 主按钮保持突出，无白色块或刺眼边框残留

### Requirement: 三类 Modal 壳层一致
设置、AI Prompt 与卡片视图 Modal MUST 使用同一套 chrome 壳层规范（背景/边框/圆角/阴影/标题排版/关闭按钮悬停/内边距）；AI Prompt Modal MUST NOT 保留默认白色外壳或未适配的原始头部；窄屏下宽度 MUST 不超过视口减安全边距且内容不横向溢出。

#### Scenario: 浅/暗主题打开三个 Modal
- **WHEN** 分别在浅色与暗色主题下打开设置、AI Prompt 与卡片视图 Modal
- **THEN** 三者外壳圆角、阴影、关闭按钮悬停与标题排版风格一致，AI Prompt 内容与标题/边框间距合理

#### Scenario: 360px 窄屏打开 Modal
- **WHEN** 在 360px 宽视口打开设置或 AI Prompt Modal
- **THEN** Modal 完整位于视口内、body 可纵向滚动且无横向滚动条

### Requirement: 设置表单与内容块可读性
设置面板的表单行 MUST 保持标签列对齐、控件宽度一致与统一行/控件间距；SimpleChat 说明提示 MUST 以统一的次级说明块呈现；布局与导出按钮网格 MUST 保持一致的按钮高度以及悬停/选中反馈；原生颜色输入 MUST 使用 chrome 边框与焦点样式。

#### Scenario: 设置面板两个 tab
- **WHEN** 在设置 Modal 中切换「设置」与「更多设置」tab
- **THEN** 表单标签与控件对齐且间距一致，说明块与按钮网格不拥挤，颜色输入聚焦时显示焦点环

### Requirement: AI 侧栏与边缘开关
AI 侧栏 MUST 以清晰边界与柔和阴影贴合右侧，宽度保持 320–720px 且不超过视口；关闭状态下的边缘开关 MUST 提供悬停、按下与键盘焦点状态，状态点颜色 MUST 与内置 AI 可用性状态一致；窄屏下侧栏不得引起页面横向滚动。

#### Scenario: 窄屏打开 AI 侧栏
- **WHEN** 在 720px 及以下视口打开 AI 侧栏
- **THEN** 侧栏宽度不超过视口宽度，页面无横向滚动条，内容可正常滚动与关闭

#### Scenario: 边缘开关交互
- **WHEN** 用户悬停或用键盘聚焦右侧边缘开关
- **THEN** 开关出现清晰的悬停/焦点样式，状态点颜色与 Home/设置中的内置 AI 状态含义一致

### Requirement: 右键菜单视觉与视口避让
右键菜单 MUST 使用 chrome 表面、边框、圆角、阴影、悬停色与禁用项弱化样式；当节点靠近视口右侧或底部时，菜单 MUST 向内避让以保持完整可见。

#### Scenario: 右下角触发右键菜单
- **WHEN** 在画布右下角节点上触发右键菜单
- **THEN** 菜单被钳制在视口内，8 个既有菜单项全部完整可见且悬停项有背景反馈

### Requirement: 清理未使用的旧样式
已移除的思考模版抽屉、宿主 Nano 设置卡片与旧侧栏面板对应的 CSS 规则 MUST 从全局样式移除；现有界面与测试依赖的类名（`.toolbar-inner`、`.toolbar-group`、`.settings-modal-wrap`、`.card-modal-wrap`、`.builtin-ai-panel` 等）MUST 保留。

#### Scenario: 样式清理检查
- **WHEN** 检查 `public/app.css` 与源码中的 class 使用
- **THEN** `.thinking-item*`、`.builtin-ai-status`、`.ai-side-panel-header/title/body/generate` 规则不再存在，现有 chrome 规则与测试选择器仍有效
