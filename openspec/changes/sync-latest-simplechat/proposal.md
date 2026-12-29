# Proposal

## Why

兄弟仓库 `SimpleChat` 先是在 `929140f` 引入了新一轮稳定性与界面修复并**BREAKING** 拆分设置存储（显式 `settings-storage-key` 时 AI 写 `${ns}:ai-settings`、外观写 `${ns}:settings`），随后在 `d17a317`（`feat: 增加时间`）新增默认开启的消息时间戳与跨天日期分隔线及 `features.messageTime` 开关。本变更最初按 `929140f` 实施（当时未提交、未归档），现直接将同步目标推进到最新 `d17a317`，使 SimpleMind 一次获得新版持久化契约、`labels.stopping` 与消息时间展示能力。

## What Changes

- 从兄弟仓库 `../SimpleChat` 当前 HEAD（`d17a317`）重新执行安全构建（不内联 `.env` / 环境密钥），仅将 `simplechat.min.js`、`simplechat.min.d.ts`、`simplechat.manifest.json` 同步到 SimpleMind 的 `src/vendor/simplechat/`，不触碰工作区已有大量未提交改动的 `../SimpleExcalidraw`。
- 保持 `settings-storage-key="simplemind-simplechat"` 作为跨导图共享命名空间（不使用上游新的全局默认 AI 键），使 AI 配置与持久化 Key 落在 `simplemind-simplechat:ai-settings`，外观 `themeId`/`toolStyle` 落在 `simplemind-simplechat:settings`，聊天历史继续按 `simplemind-chat-<uid>` 隔离。
- 在 `<simple-chat>` 首次挂载前同步执行幂等迁移：不覆盖已存在的 `simplemind-simplechat:ai-settings`；否则从旧共享 `:settings`（即使旧迁移标记已为 `'1'`）、`simplechat:settings`、非空 `simplemind-chat-*:settings` 或 legacy 宿主 `chat*` 值挑选有效配置写入 `:ai-settings`，并仅将 `rememberKey === true` 的 API Key 写入 localStorage；迁移所得 `themeId`/`toolStyle` 在不覆盖已有外观字段的前提下保留到共享 `:settings`，旧键不删除以保留回滚能力。
- `buildSimpleChatLabels` 增加 `stopping` 标签与 `zh-CN`/`en-US` 文案，覆盖新版停止中按钮状态。
- 引入 `d17a317` 的消息时间能力：默认在用户/助手消息下方展示本地 `HH:mm` 时间戳（`title` 悬停完整时间）与跨天日期分隔线（`.sc-date-divider`）。SimpleMind 保持 `simpleChatFeatures = { githubLink: false }`（上游默认 `messageTime: true` 生效），主题色沿用 `--sc-muted` / `--sc-border`，并保证 `SimpleChatSidebar` 的 `features` prop 能透传 `messageTime: false/true` 即时显隐而不重建引擎。
- 保持既有本地包装器契约、最小权限双工具、面板非卸载常驻、宽度/布局避让、Chat ⚙ 配置归属及内置 AI 无云端回退规则不变；同步更新 `AGENTS.md`、`README.md`、`README_EN.md` 中的设置键说明。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `simplechat-panel`: 更新共享设置命名空间的持久化键分工与跨版本幂等迁移要求，补充新版 `labels.stopping` 本地化、默认消息时间戳/跨天分隔线与 `messageTime` 开关以及 vendor 产物元数据一致性要求。

## Impact

- **代码与文案**：`src/views/EditorView.vue`、`src/ai/simpleChatTools.js`、`src/locales/zh-CN.json`、`src/locales/en-US.json`。
- **vendored 产物**：`src/vendor/simplechat/simplechat.min.js`、新增 `simplechat.min.d.ts` 与 `simplechat.manifest.json`；`index.js` 现有 re-export 不变且不引入 npm `@simplechat/*`。
- **测试与文档**：`tests/App.spec.js`、`tests/SimpleChatIntegration.spec.js`、`tests/simpleChatTools.spec.js`，以及根 `AGENTS.md`、`README.md`、`README_EN.md`。
- **跨仓库边界**：不修改 `../SimpleChat` 源码，不写入 `../SimpleExcalidraw`；本变更独立存在，归档顺序需排在已完成的 `update-simplechat-and-fix-ai-panel` 之后或先协调其旧 `:settings` delta 文本，避免旧 delta 后归档时覆盖新约定。
