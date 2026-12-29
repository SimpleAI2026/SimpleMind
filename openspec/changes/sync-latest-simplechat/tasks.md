# Tasks

## 1. 安全构建并定向同步最新 SimpleChat vendor

- [x] 1.1 记录 SimpleMind、SimpleChat、SimpleExcalidraw 的 `git status --short` 摘要与 SimpleExcalidraw `src/vendor/simplechat/` 文件哈希作为保护基线；在 `../SimpleChat` 确认工作区干净且 HEAD 为 `929140f`，执行 `yarn build:min --no-copy`（不带 `--with-env`），将 `dist/simplechat.min.js`、`simplechat.min.d.ts`、`simplechat.manifest.json` 复制到 SimpleMind `src/vendor/simplechat/`
- [x] 1.2 用 `cmp` 核对 3 个 vendor 文件与上游 `dist/` 完全一致，核对 manifest `sourceCommit` 等于上游 `git rev-parse HEAD`、`sha256` 与本地 `.js` SHA-256 一致，确认未使用 portal/`@simplechat/*` 依赖，并在 `tests/SimpleChatIntegration.spec.js` 增加 manifest 哈希、40 位 `sourceCommit` 与现有 vendor re-export 完整性断言（本步先用 `-t` 运行 manifest 与 vendor 导出用例验证；完整文件在 2.3 完成 `:ai-settings` 适配后跑通）

## 2. 适配 `:ai-settings` / `:settings` 存储拆分与幂等迁移

- [x] 2.1 修改 `src/views/EditorView.vue`：定义 `CHAT_SHARED_AI_SETTINGS_LS_KEY`（`simplemind-simplechat:ai-settings`）、`CHAT_SHARED_APPEARANCE_LS_KEY`（`simplemind-simplechat:settings`）与 `CHAT_AI_SETTINGS_MIGRATED_KEY`（`simplemind-simplechat-ai-settings-migrated`），按 design D3 重写 `toSharedAiSettingsPayload`（对齐上游 sanitize 字段、`rememberKey=false` 不落 `apiKey`）与 `migrateSharedChatSettingsOnce`（目标已存在不覆盖；标记已为 `'1'` 且目标缺失写 `'{}'` 阻断上游回读旧 `:settings`；否则依次从旧共享 `:settings`、`simplechat:settings`、评分排序的 `simplemind-chat-*:settings`、非默认 legacy 宿主 `chat*` 迁移，外观 `themeId`/`toolStyle` 只补缺失键写入共享 `:settings`，不删除来源键、不写旧迁移标记）
- [x] 2.2 更新 `tests/App.spec.js` 迁移单测：清理新旧键与新旧标记，覆盖从按导图旧设置挑选最高分记录并拆分 AI/外观字段、`rememberKey=false` 不落 Key、旧迁移标记已为 `'1'` 但旧共享 `:settings` 有 AI 数据仍迁移到 `:ai-settings`、目标已存在不覆盖、AI 标记 `'1'` 且目标缺失写 `'{}'` 不复活旧 Key、新 Key 只出现在 `simplemind-simplechat:ai-settings`，运行 `yarn vitest run tests/App.spec.js` 通过
- [x] 2.3 更新 `tests/SimpleChatIntegration.spec.js` 真实运行时测试：在 Chat ⚙ 保存后断言持久化 Key 位于 `simplemind-simplechat:ai-settings` 而非 `simplechat:global-ai-settings`，保存/切换外观或工具样式后 `:settings` 更新且不丢 `:ai-settings` 配置；保留跨导图 `rememberKey=true/false` 共享、会话 Key 不落 localStorage、工具保留、非卸载关闭草稿保留断言，运行 `yarn vitest run tests/SimpleChatIntegration.spec.js` 通过
- [x] 2.4 更新根 `AGENTS.md`、`README.md`、`README_EN.md`：说明 AI 设置持久化键为 `simplemind-simplechat:ai-settings`、外观为 `simplemind-simplechat:settings`、固定命名空间 `simplemind-simplechat` 下 `rememberKey=false` 会话 Key 存于 SimpleChat 页面级内存且不写 localStorage、旧配置一次性迁移到 `:ai-settings`；补充 vendor 目录包含 `.d.ts` 与 manifest 及定向 `--no-copy` 拷贝方式（避免默认拷贝覆盖 SimpleExcalidraw），运行文档 grep 确认无残留的「AI 设置存于 `simplemind-simplechat:settings`」旧陈述

## 3. 补齐 `labels.stopping` 本地化

- [x] 3.1 在 `src/locales/zh-CN.json` 与 `src/locales/en-US.json` 分别新增 `simpleChatStopping`（`停止中…` / `Stopping…`），在 `src/ai/simpleChatTools.js` 的 `buildSimpleChatLabels` 中返回 `stopping: translate('simpleChatStopping')`，在 `tests/simpleChatTools.spec.js` 断言中英文 `stopping` 值与中英 key 集合一致，并在 `tests/SimpleChatIntegration.spec.js` 真实元素用例断言 `el.labels.stopping` 随语言切换生效，运行 `yarn vitest run tests/simpleChatTools.spec.js tests/SimpleChatSidebar.spec.js tests/SimpleChatIntegration.spec.js` 通过（含在新 vendor 上运行的真实 `ToolRegistry` 契约测试）

## 4. 全量门禁与浏览器端到端验收

- [x] 4.1 在 SimpleMind 运行 `yarn test`、`yarn build`、`yarn build:extension` 与 `yarn check:bundle` 全部通过；确认 `package.json`/`yarn.lock` 未新增 `@simplechat/*` 或 portal 依赖，并确认 `../SimpleExcalidraw` vendor 哈希与 1.1 基线一致、`../SimpleChat` 源码无改动
- [x] 4.2 用本机 Chrome + Playwright（临时脚本/服务/截图均放 `/tmp`，结束后关闭进程）对 Web 预览版做端到端验收：①预置旧 `simplemind-simplechat:settings`（含 `rememberKey:true` Key、`themeId`/`toolStyle`）和旧迁移标记 `'1'` 后首次打开 Editor，确认 `<simple-chat>` 挂载前已生成 `simplemind-simplechat:ai-settings` 且引擎读到旧 Base URL/Model/Key；②在真实 Chat ⚙ 保存新配置后确认只写 `:ai-settings`（Key 落点正确）、切节点与开关面板不丢 Key/草稿；③切换导图标识后配置与会话共享仍生效、工具仍注册；④中英文 `stopping` 标签生效且页面无未预期 console/page error；如环境支持，再以 persistent context 加载 `dist-extension` 验证 unpacked 扩展页可打开聊天面板且设置读写正常

## 5. 同步 `d17a317` 消息时间功能并验收

- [x] 5.1 在 `../SimpleChat`（已确认 HEAD 为 `d17a317` 且工作区干净）执行 `yarn build:min --no-copy`（不带 `--with-env`），仅将 `dist/simplechat.min.js`、`simplechat.min.d.ts`、`simplechat.manifest.json` 复制到 SimpleMind `src/vendor/simplechat/`；用 `cmp` 核对 3 个文件字节一致，核对 manifest `sourceCommit === HEAD` 且 `.js`/`.d.ts` 哈希匹配，并确认 SimpleExcalidraw vendor 哈希与基线不变、`../SimpleChat` 源码无改动
- [x] 5.2 在 `tests/SimpleChatIntegration.spec.js` 增加真实运行时测试：预置 `:ai-settings` OpenAI 配置并 mock SSE `fetch`，通过真实 `el.sendMessage` 产生一轮消息后断言用户与助手 `.sc-msg-time`（`HH:mm` 与非空 `title`）和恰好 1 个 `.sc-date-divider` 渲染；通过已挂载 `SimpleChatSidebar` 的 `features` prop 切换 `messageTime: false/true` 断言计算 `display` 隐藏/恢复且节点与 `el.engine` 引用保留，清理 `fetch` stub，运行 `yarn vitest run tests/SimpleChatIntegration.spec.js` 通过
- [x] 5.3 更新 `AGENTS.md`、`README.md`、`README_EN.md` 补充默认消息时间戳/跨天日期分隔线与 `features.messageTime` 开关说明（含 `simplechat.min.js` 对应上游 `d17a317`）；随后运行 `yarn test`、`yarn build`、`yarn build:extension` 与 `yarn check:bundle` 全部通过，确认 `package.json`/`yarn.lock` 未引入 `@simplechat/*` 或 portal 依赖
- [x] 5.4 用 Playwright + 本机 Chrome（临时脚本、服务与截图均放 `/tmp`，验收后关闭进程并清理）对生产构建 Web 页做端到端验收：通过本地 CORS SSE mock 完成一轮真实对话，断言面板内 `.sc-msg-time`（`HH:mm`、非空 `title`）与 `.sc-date-divider` 可见且计算颜色取到 `--sc-muted`，调用 `el.setFeatures({ messageTime: false })` 后两者计算 `display: none`、恢复 `messageTime: true` 后重新可见，全程 console/page error 为 0

## Workflow follow-up

- 本变更实施完成后保持未归档状态并告知用户原因：先评审/归档（或同步修订其旧 `:settings` 场景文本）`update-simplechat-and-fix-ai-panel`，再执行 `openspec archive sync-latest-simplechat`（delta 全部为独立 ADDED 块，不会覆盖同名 MODIFIED 文本，但仍需消除旧 ADDED 场景中的 `:settings` 旧陈述）。
- 归档后复跑 `openspec validate --strict` 与 `openspec list` 检查主规格一致性。
