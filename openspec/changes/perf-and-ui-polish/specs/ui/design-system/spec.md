# Spec Delta

## Purpose

定义 SimpleMind 的全局视觉基础：统一字体与设计 token、跟随脑图主题的深色 chrome、键盘焦点可见性、减少动态效果偏好以及文档语言同步。

## ADDED Requirements

### Requirement: 统一全局字体栈
应用根文档、原生控件与 Ant Design Vue 组件 MUST 使用统一的字体栈（拉丁与中文均有明确回退）；Home 品牌、卡片标题/描述与页脚 MUST NOT 回退到浏览器默认衬线字体。

#### Scenario: Home 首屏字体
- **WHEN** 渲染 Home 的品牌、卡片标题/描述与 AI 状态页脚
- **THEN** 这些文本的计算字体属于应用声明的无衬线字体栈，而不是 serif 默认字体

### Requirement: 共享设计 token
间距、圆角、阴影、动效时长、焦点环与 chrome 表面颜色 MUST 通过全局 CSS 变量提供；Home 与 Editor 的样式 MUST 复用同一套 token，不得为同类视觉属性新增散落的硬编码值。

#### Scenario: 样式与测试检查
- **WHEN** 检查 `public/app.css` 与 Home 的 scoped 样式
- **THEN** 工具栏、卡片、Modal、菜单的间距/圆角/阴影引用共享变量，工具栏冻结类名与顺序保持不变

### Requirement: 深色主题跟随 chrome
当所选脑图主题带 `dark` 标记时，Home 页头与下拉、Editor 工具栏、设置/AI Prompt/卡片 Modal 外壳、右键菜单与 AI 侧栏 MUST 使用暗色 chrome 变量，Ant Design Vue 组件 MUST 使用暗色算法；不新增独立的浅/深色用户开关。

#### Scenario: Home 选择暗色主题
- **WHEN** 用户在 Home 选择带 `dark` 标记的主题
- **THEN** Home 背景、文字、语言/主题选择器及展开的下拉均呈暗色表面且文字对比可读，不出现白底黑字或不可读选项

#### Scenario: Editor 暗色浮层
- **WHEN** 在暗色主题下进入 Editor 并依次打开设置 Modal、AI Prompt Modal、卡片 Modal、右键菜单与 AI 侧栏
- **THEN** 各浮层外壳（背景、边框、文字、关闭按钮悬停）使用暗色 token 且可读；切回浅色主题后恢复浅色外观

#### Scenario: 默认浅色主题兼容
- **WHEN** 使用默认主题或任意浅色主题
- **THEN** 浅色 chrome 的现有视觉基调保持，不出现暗色残留

### Requirement: 键盘焦点可见
所有可交互元素（Home 卡片与选择器、Editor 工具栏按钮、Modal 按钮与关闭按钮、AI 面板边缘开关、菜单项）MUST 在键盘聚焦时显示基于主题主色的清晰焦点指示，鼠标点击 MUST NOT 产生多余的焦点环。

#### Scenario: 键盘 Tab 导航
- **WHEN** 用户使用 Tab 在 Home 卡片或 Editor 工具栏中移动焦点
- **THEN** 当前焦点元素显示可见的焦点环，焦点顺序与 DOM 顺序一致，鼠标点击后不常驻焦点环

### Requirement: 尊重减少动态效果偏好
当用户系统启用 `prefers-reduced-motion: reduce` 时，Home 卡片悬停位移、面板展开与 Modal 过渡等装饰性动效 MUST 被禁用或降级为无位移动画，内容仍保持可见和可操作。

#### Scenario: reduced-motion 下交互
- **WHEN** 模拟 `prefers-reduced-motion: reduce` 并悬停 Home 卡片或打开 AI 面板
- **THEN** 不播放 translateY/缩放/淡入位移动画，卡片与面板立即可见可用

### Requirement: 文档语言随设置同步
根文档的 `lang` 属性 MUST 在启动及语言设置变化时与当前语言（`zh-CN` / `en-US`）同步；切换语言后刷新页面 MUST 保持正确值。

#### Scenario: 从中文切到英文
- **WHEN** 用户在 Home 或 Editor 将语言从 `zh-CN` 切换为 `en-US`
- **THEN** `document.documentElement.lang` 变为 `en-US` 且设置被持久化，刷新后仍为 `en-US`
