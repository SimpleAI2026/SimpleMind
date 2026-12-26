# Proposal

## Why

改版前应用是单页 `App.vue`，打开即脑图画布；思考模版入口藏在工具栏「设置思考模版」按钮打开的右侧 Drawer 中，没有独立 Home，也没有 `AGENTS.md`。用户要求科技感主页、模板卡片平铺，并去掉脑图页的思考模版入口。

## What Changes

- 新增 vue-router：`/` Home，`/map` Editor。
- Home Header 左品牌 `SimpleMind`，右语言下拉 + 主题下拉；Home 视觉随主题变化，主题只来自 `getThemeList()`。
- Home 卡片网格：第一张永远「创建（+）」，其余为 `thinkingModels` 的 example 全量平铺（不按 method 分组标题）。
- 「创建」进入新建 Editor；模板卡进入 Editor 并加载对应模板。
- Editor 移除「设置思考模版」toolbar 按钮与 Drawer，新增显式「返回主页」。
- 新建根目录 `AGENTS.md` 固化导航与主题规则；更新 README 样例图。

## Capabilities

### New Capabilities

- `home-navigation`: Home 默认入口、Header、主题来源、模板卡片网格与 Editor 返回主页。

### Modified Capabilities

- `editor-toolbar`: 移除「设置思考模版」按钮，并在最前加入「返回主页」。

## Impact

- 代码：路由、Home 视图、Editor 工具栏、`AGENTS.md`、README 样例图。
- 本地分支 `feat/homepage-redesign`，已合入 `main` 并推送 `SimpleAI2026/SimpleMind`。状态：已完成。
- 不在范围：重做 AI 链路、改工具栏其它按钮顺序、新建设置信息架构、换 UI 库。
- 历史资料：本目录 `design.md` 是原 `plan/homepage-redesign.md` 的逐字副本（其中的 `AGENTS.md` 草案仍引用旧 `plan/ui-polish.md`）。当前行为以 `openspec/specs/home-navigation/spec.md` 与 `openspec/specs/editor-toolbar/spec.md` 为准。
