# home-navigation Specification

## Purpose

定义 SimpleMind 的默认入口、Home 主页的 Header 与主题来源、模板卡片网格，以及 Home 与 Editor 之间的导航规则。依据当前 `src/router/`、`src/views/HomeView.vue`、`src/views/EditorView.vue` 与 `AGENTS.md`。

## Requirements

### Requirement: 默认进入 Home
应用 SHALL 默认进入 Home（科技感主页），SHALL NOT 直接进入脑图画布。路由 SHALL 使用 vue-router：`/` 为 Home，`/map` 为 Editor。Web 版 SHALL 使用 History 路由；Chrome 扩展内 SHALL 使用 Hash 路由。

#### Scenario: 打开应用根路径
- **WHEN** 用户打开应用根路径
- **THEN** 显示 Home 主页，而不是脑图画布

### Requirement: Home Header 与主题来源
Home Header SHALL 在左侧显示品牌文案 `SimpleMind`，在右侧显示语言下拉与主题下拉。Home 视觉主题 MUST 跟随主题下拉；主题数据源 SHALL 仅为 `getThemeList()` / 设置中的同一套主题，SHALL NOT 另造主题表。

#### Scenario: 在 Home 切换主题
- **WHEN** 用户在 Home 的主题下拉中选择一个主题
- **THEN** Home 的背景与卡片氛围随该主题变化，且该选择与 Editor 设置中的主题是同一份设置

### Requirement: 模板卡片网格
Home 主体 SHALL 为模板卡片网格：第一张 SHALL 永远是「创建（+）」；其余 SHALL 为 `thinkingModels` 示例展平后的模板卡，全量平铺，不按 method 分组标题。点击「创建」SHALL 进入 Editor 新建脑图；点击模板卡 SHALL 进入 Editor 并加载对应模板及其布局。

#### Scenario: 点击创建
- **WHEN** 用户点击第一张「创建」卡
- **THEN** 进入 `/map` 并新建空白 / 默认脑图

#### Scenario: 点击模板卡
- **WHEN** 用户点击某张模板卡
- **THEN** 进入 `/map`，加载该模板内容并应用其布局

### Requirement: Editor 不提供思考模版入口并可返回主页
脑图 Editor SHALL NOT 提供「设置思考模版」toolbar 入口或同功能 Drawer；更换模板 SHALL 回到 Home 选择。Editor SHALL 提供显式「返回主页」入口，位于工具栏最前。

#### Scenario: 从 Editor 返回主页
- **WHEN** 用户在 Editor 点击「返回主页」
- **THEN** 回到 Home 卡片网格

#### Scenario: Editor 中没有思考模版入口
- **WHEN** 用户查看 Editor 工具栏
- **THEN** 不存在「设置思考模版」按钮，页面中也没有思考模版 Drawer

### Requirement: Home 内置 AI 状态栏
Home 底部 SHALL 显示 Chrome 内置 AI 的可用性状态（检测中 / 可用 / 可下载 / 下载中及进度 / 不可用），并提供「重新检测」；状态为可下载或下载中时 SHALL 提供下载入口。

#### Scenario: 模型可下载
- **WHEN** 内置 AI 状态为 `downloadable`
- **THEN** Home 底部显示下载入口，用户触发后显示下载进度
