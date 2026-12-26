# Spec Delta

## ADDED Requirements

### Requirement: 默认进入 Home
应用 SHALL 默认进入 Home，SHALL NOT 直接进入脑图画布。路由 SHALL 使用 vue-router：`/` 为 Home，`/map` 为 Editor。

#### Scenario: 打开应用
- **WHEN** 用户打开应用根路径
- **THEN** 显示 Home 主页

### Requirement: Home Header 与主题来源
Home Header SHALL 左侧显示品牌 `SimpleMind`，右侧显示语言下拉与主题下拉。Home 视觉 SHALL 跟随主题下拉；主题数据源 SHALL 仅为 `getThemeList()` / 设置中的同一套主题。

#### Scenario: 切换主题
- **WHEN** 用户在 Home 切换主题
- **THEN** Home 背景与卡片氛围随该主题变化，选项与 Editor 设置中的主题一致

### Requirement: 模板卡片网格
Home 主体 SHALL 为卡片网格，第一张 SHALL 永远是「创建（+）」，其余 SHALL 为 `thinkingModels` 示例展平后的模板卡。「创建」SHALL 进入新建 Editor；模板卡 SHALL 进入 Editor 并加载对应模板。

#### Scenario: 点击模板卡
- **WHEN** 用户点击某张模板卡
- **THEN** 进入 Editor 并加载该模板

### Requirement: Editor 不再提供思考模版入口
Editor SHALL NOT 提供「设置思考模版」toolbar 入口或同功能 Drawer；换模板 SHALL 回到 Home。Editor SHALL 提供显式「返回主页」入口。

#### Scenario: 返回主页
- **WHEN** 用户在 Editor 点击「返回主页」
- **THEN** 回到 Home 卡片网格
