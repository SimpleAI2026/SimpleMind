# Spec Delta

## Purpose

定义 SimpleMind 从 Home 首屏到 Editor、AI 面板与次要内置 AI 模块的按需加载边界和构建产物约束，确保用户只下载当前路径真正需要的脚本资源。

## ADDED Requirements

### Requirement: Home 首屏不加载编辑器与聊天运行时
访问 Home 并完成首屏渲染时，系统 MUST NOT 下载或执行脑图编辑器引擎、编辑器插件、卡片模板资源或 SimpleChat 聊天运行时脚本；Home 的主题选择器、模板卡片与内置 AI 页脚 MUST 在编辑器块未加载时即可使用。

#### Scenario: 无缓存首次访问 Home
- **WHEN** 浏览器在禁用缓存的情况下打开 `/`
- **THEN** 首屏请求的脚本中不包含编辑器/聊天运行时块，品牌、语言/主题选择器、创建卡与模板卡正常渲染

#### Scenario: 从 Home 进入 Editor
- **WHEN** 用户点击「创建」或任意模板卡片
- **THEN** 浏览器此时才请求编辑器块，加载完成后在 `/map` 呈现对应脑图

### Requirement: 主题列表独立于编辑器引擎依赖
Home 与 Editor 的主题列表及主题色彩计算 MUST 由不依赖编辑器引擎的轻量主题数据提供；在 Home 切换主题 MUST NOT 触发编辑器引擎或聊天运行时的下载。

#### Scenario: Home 切换主题
- **WHEN** 用户在 Home 的主题下拉选择浅色或暗色主题
- **THEN** 主题名称、背景与主色 CSS 变量立即更新，且未请求编辑器引擎脚本

### Requirement: SimpleChat 运行时按需加载
右侧 AI 面板的 SimpleChat 运行时 MUST 仅在 AI 面板首次打开时加载；AI 面板保持关闭或从未打开时 MUST NOT 下载该运行时。关闭后再次打开 MUST NOT 重复下载。

#### Scenario: 进入 Editor 但未打开 AI 面板
- **WHEN** 用户进入 `/map` 且 AI 面板保持默认关闭
- **THEN** 网络请求中不包含 SimpleChat 运行时块，工具栏「AI生成」按钮与右侧边缘开关可见且可点击

#### Scenario: 首次打开 AI 面板
- **WHEN** 用户点击工具栏「AI生成」或右侧边缘开关
- **THEN** SimpleChat 运行时块被加载一次，面板使用与当前导图 root uid 绑定的聊天存储键渲染，宽度恢复为已保存值

### Requirement: 次要内置 AI 模块按需加载
用于提示词构建与 JSON 修复的内置 AI 模块 MUST 仅在打开 AI Prompt 弹窗、执行知识库 AI 扩写或确认生成时加载；仅浏览 Home 或进入 Editor 做常规编辑 MUST NOT 预加载该模块。

#### Scenario: 只做常规编辑
- **WHEN** 用户进入 Editor 并只进行节点编辑、缩放与主题切换
- **THEN** 不请求提示词构建/JSON 修复模块

#### Scenario: 打开内置 AI Prompt
- **WHEN** 用户触发内置 AI Prompt 流程
- **THEN** 提示词构建/修复模块按需加载，提示词生成与结果解析正常工作

### Requirement: 可验证的构建拆分门槛
生产构建与 Chrome 扩展构建 MUST 将编辑器路由与 SimpleChat 运行时拆分为独立按需 chunk；入口 chunk MUST NOT 包含编辑器引擎、SimpleChat 运行时或 JSON 修复模块。仓库 MUST 提供可重复执行的构建检查脚本或测试来验证该约束。

#### Scenario: 执行生产构建检查
- **WHEN** 执行 `yarn build` 与 `yarn build:extension`
- **THEN** 产物包含独立编辑器/聊天运行时 chunk，入口体积低于基线（1,276.67 kB / gzip 385.33 kB），且入口不含聊天运行时特征内容
