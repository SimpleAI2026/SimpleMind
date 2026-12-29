# Design

## Context

本变更最初针对 `../SimpleChat` 提交 `929140f` 制定（当时 SimpleMind vendor 为当日 13:23 的中间构建）；随后上游新增提交 `d17a317`（`feat: 增加时间`），本变更同步目标随之更新为 `d17a317`。上游自 `929140f` 起包含：

- AI 设置与外观设置分离：显式非空 `settings-storage-key` 时，AI 读写 `${ns}:ai-settings`（经 `loadPersistedAiSettings` / `savePersistedAiSettingsPatch`），外观读写 `${ns}:settings`（经 `saveAppearanceSettingsPatch`）；未传显式设置命名空间时 AI 使用全局 `simplechat:global-ai-settings`。
- `rememberKey=false` 的会话 Key 不再存于元素实例字段，而是存于 `aiSettingsRuntime` 的模块级 `sessionAiKeys` Map（以 AI 设置键 `simplemind-simplechat:ai-settings` 为索引），同页同命名空间共享、跨 `storage-key` 保留、不写 localStorage。
- Chat ⚙ 的 `saveSettings()` 每次保存都会同时写 AI patch 与外观 patch（外观至少含解析后的 `themeId`），`sc-settings` 的 `detail` 不含 `apiKey`。
- `SimpleChatLabels` 新增可选 `stopping`；`build:min` 新增 `.d.ts` 与 manifest（含 `version`、`sourceCommit`、`sha256`、`files`）输出，默认不带 `--with-env` 时不内联 `.env` 或 shell 中的 OpenAI Key。
- `d17a317` 在内置模式消息流为用户/助手消息常显 `.sc-msg-time`（本地 `HH:mm`、悬停 `title` 完整时间）并在日期变化处插入 `.sc-date-divider`（key 前缀 `__date__:`，乐观 typing 与非法 `createdAt` 不生成多余分隔线）；`SimpleChatFeatures` 新增 `messageTime?: boolean`（默认 `true`），通过 `hidden` 与内置 `[hidden] { display: none !important; }` 控制显隐，不重建引擎、不影响流式；样式使用 `var(--sc-muted)` 与 `var(--sc-border)`。`browser-entry.ts` 导出面与 Vue `SimpleChatSidebar.ts` props/emits 契约不变。

约束：SimpleMind 不使用 npm `@simplechat/*` 或 Yarn portal；SimpleExcalidraw 工作区当前有大量未提交改动（含 `src/vendor/simplechat/*`），不能被本次构建脚本自动覆盖；`../SimpleChat` 源码无需修改。`update-simplechat-and-fix-ai-panel` 已 23/23 完成但未归档，其 delta 仍描述旧的单一 `:settings` 存储。

## Goals / Non-Goals

**Goals:**
- SimpleMind vendor 与 `../SimpleChat` HEAD（`d17a317`）重新生成的安全产物字节一致，并具备可核对的 manifest（`sourceCommit` 等于 HEAD、`sha256` 匹配）。
- 保留 SimpleMind「所有导图共享 Chat ⚙ 配置、历史按导图隔离」的产品行为，完整衔接新版 `:ai-settings` / `:settings` 双键。
- 已运行过上一版迁移（旧标记为 `'1'`）与从未运行过旧迁移的两类用户都不丢配置、不覆盖新版已保存配置、不把 `rememberKey=false` 的 Key 落盘。
- 补齐 `stopping` 中英标签，保持既有包装器与工具契约不回退。
- 让 `d17a317` 的消息时间戳与跨天分隔线在 SimpleMind 面板按上游默认开启展示，且宿主 `features.messageTime` 透传可正常显隐。

**Non-Goals:**
- 不接入上游新增的 `backend="external"` 外部后端模式，不修改 SimpleMind 工具或系统提示逻辑；不强制把 `messageTime` 改成 `false`（采用上游默认 `true`）。
- 不切换到上游全局 `simplechat:global-ai-settings`（避免与其他嵌入 SimpleChat 的应用互相串配置）。
- 不修改 `../SimpleChat` 源码、不归档其 OpenSpec 变更，也不改动 `../SimpleExcalidraw` 的任何文件。
- 不替用户归档前一份 `update-simplechat-and-fix-ai-panel` 变更。

## Decisions

### D1. 用 `build:min --no-copy` 构建后定向拷贝到 SimpleMind

在 `../SimpleChat` 运行 `yarn build:min --no-copy`（绝不使用 `--with-env`），确认生成 `dist/simplechat.min.js`、`dist/simplechat.min.d.ts`、`dist/simplechat.manifest.json` 后，将这三个文件复制到 `src/vendor/simplechat/`。保留现有 `README.md` 与 `index.js`（`index.js` re-export 的名称在新版 `browser-entry.ts` 中全部保留）。

- 备选 A：直接 `yarn build:min` 默认拷贝。否决原因：脚本会同时覆写 `../SimpleExcalidraw/src/vendor/simplechat`，而该仓库已有大量未提交改动。
- 备选 B：`--copy-to` 指向 SimpleMind vendor。可行但会覆盖 vendor README 为通用模板；`--no-copy` + `cp` 最小副作用且字节一致。

验证：`cmp` 比较三个文件与上游 `dist/` 一致；校验 manifest 的 `sourceCommit` 与 `git -C ../SimpleChat rev-parse HEAD` 一致、`sha256` 与本地文件 SHA-256 一致；检查 bundle 不包含 `sk-` 等本机 Key（上游默认构建已保证 `__SIMPLECHAT_ENV_DEFAULTS__` 为 `{}`）。

### D2. 保留固定命名空间 `simplemind-simplechat`，显式区分 AI 与外观键

继续传 `:settings-storage-key="CHAT_SETTINGS_STORAGE_KEY"`（`simplemind-simplechat`）与 `:storage-key="chatStorageKey"`。常量定义：

- `CHAT_SHARED_AI_SETTINGS_LS_KEY = 'simplemind-simplechat:ai-settings'`：宿主 AI 迁移目标键、集成测试断言 AI 持久化的键。
- `CHAT_SHARED_APPEARANCE_LS_KEY = 'simplemind-simplechat:settings'`：外观持久化键，也是旧版共享设置的迁移来源键。

不采用上游全局默认 AI 键，因为这会让 SimpleMind 与同源其他使用 SimpleChat 的页面共享 API Key/Provider，违背 SimpleMind 独立命名空间约定；显式命名空间下上游天然使用 `simplemind-simplechat:ai-settings`，且 `sessionAiKeys` 也以此键为索引，因此跨导图 `rememberKey=false` 会话 Key 继续共享，甚至跨同页同命名空间实例共享。

### D3. 独立的 AI 迁移标记 + 非破坏迁移函数

新增 `CHAT_AI_SETTINGS_MIGRATED_KEY = 'simplemind-simplechat-ai-settings-migrated'` 作为 AI 迁移完成标记；不再写入旧标记 `simplemind-simplechat-settings-migrated`，也不再向旧共享 `:settings` 写入 AI 配置（避免在 `:settings` 新增 `apiKey` 副本）。旧标记只作为已存在 localStorage 中的无关遗留值保留不删；旧共享 `:settings` 是迁移候选来源之一。

执行时机保持现有两处：setup 同步执行（早于 `<SimpleChatSidebar>` 异步加载与挂载）以及 `openAiPanel()` 成功加载 vendor 后、设置 `aiPanelMounted=true` 前再次调用（幂等兜底）。`migrateSharedChatSettingsOnce()` 规则：

1. `store = panelStorage()` 不可用则返回。
2. **目标已存在**：`store.getItem(CHAT_SHARED_AI_SETTINGS_LS_KEY) !== null` 时，仅确保 `CHAT_AI_SETTINGS_MIGRATED_KEY='1'`，绝不改写目标内容并返回。
3. **目标缺失但 AI 迁移标记已为 `'1'`**：写入占位 `'{}'` 到 `CHAT_SHARED_AI_SETTINGS_LS_KEY` 后返回。这是为了阻断上游 `loadPersistedAiSettings` 的「目标为 `null` 时回读 `${ns}:settings` 并回填」逻辑，防止用户手动清除 `:ai-settings` 后旧 Key 从旧 `:settings` 复活。
4. **首次迁移**（目标缺失且 AI 迁移标记不为 `'1'`）：按以下顺序挑选 AI 来源对象 `picked`（要求解析结果为非数组对象且含有效 AI 种子：`provider`/`apiBaseUrl`/`model`/`systemPrompt`/`apiKey` 任一非空字符串，或 `rememberKey === true`）：
   1. `simplemind-simplechat:settings`（覆盖旧迁移标记已为 `'1'`、配置只在旧共享 `:settings` 的升级用户）。
   2. `simplechat:settings`。
   3. 所有非空 `simplemind-chat-*:settings` 候选按 `scorePersistedChatSettings` 降序排序后的第一项。
   4. 以上皆无时，读取 `loadSettingsFromStorage(settings.value)` 的 legacy `chatApiBaseUrl`/`chatModel`/`chatApiKey`/`chatRememberKey`；纯默认 SiliconFlow Base/Model 且无 Key 时视为无有效来源。
5. 有序列化 `picked` 时写入 `toSharedAiSettingsPayload(picked)`，否则写入 `'{}'`；随后写入 `CHAT_AI_SETTINGS_MIGRATED_KEY='1'`。`toSharedAiSettingsPayload` 对齐上游 `sanitizeAiSettings` 结构：始终含布尔 `rememberKey`；仅写入非空 trim 后的 `apiBaseUrl`/`model`/`systemPrompt`、合法 `provider`（`openai`/`chrome-ai`），且仅 `rememberKey === true` 时写入非空 `apiKey`；绝不写 `themeId`/`toolStyle`。
6. **外观字段保留**：若 `picked` 含非空 `themeId` 或对象 `toolStyle`，构造仅含这两个键的 `appearancePatch`，与现有 `simplemind-simplechat:settings` 解析对象合并（`{ ...appearancePatch, ...existingAppearance }`，已有外观键优先）后写回 `:settings`。来源旧键一律不改写、不删除，保证回滚能力。

### D4. `labels.stopping` 本地化与测试策略

- `src/locales/zh-CN.json` 增加 `"simpleChatStopping": "停止中…"`，`src/locales/en-US.json` 增加 `"simpleChatStopping": "Stopping…"`（`simpleChatTools.spec.js` 已断言两语言键集合完全相同）。
- `src/ai/simpleChatTools.js` 的 `buildSimpleChatLabels` 返回 `stopping: translate('simpleChatStopping')`。上游 `setLabels` 遍历其内置 key 白名单（新版已含 `stopping`），会自动采用该值。
- 本地 Vue 包装器 `src/components/SimpleChatSidebar.js` 已与上游 `packages/vue/src/SimpleChatSidebar.ts` 对齐（上游本次仅 mode 变化，逻辑无新增 props/emits），因此无需修改包装器代码；若全量测试发现差异再最小修正。

测试更新：
- `tests/App.spec.js`：清理 `:ai-settings`、`:settings`、新旧迁移标记；迁移测试改断言 `:ai-settings` 含 AI 字段且不含 `themeId`/`toolStyle`，外观字段进 `:settings`；补充「旧标记已为 `'1'` 但旧 `:settings` 有 AI 配置仍迁移到 `:ai-settings`」和「AI 标记为 `'1'` 且 `:ai-settings` 被清空时写入 `{}` 防上游回读复活」场景；`storedKeys` 断言只在 `simplemind-simplechat:ai-settings` 出现新 Key。
- `tests/SimpleChatIntegration.spec.js`（使用真实 vendored runtime）：
  - 校验 manifest `sourceCommit` 为 40 位 hex、`sha256`/`files` 哈希与 `readFileSync` + `node:crypto` 计算的 `simplechat.min.js` / `simplechat.min.d.ts` 一致，并断言 `vendor` 导出完整。
  - `saveChatSettings` 后断言 Key 在 `simplemind-simplechat:ai-settings`、不在 `simplechat:global-ai-settings`；`:settings` 不含该 API Key。
  - 保留切导图、系统提示变化、`rememberKey=false` 会话 Key 跨导图保留且不写 localStorage、工具保留、非卸载关闭保留草稿等真实 DOM 断言。
- `tests/simpleChatTools.spec.js`：断言 `zhLabels.stopping === '停止中…'`、`enLabels.stopping === 'Stopping…'`；现有真实 `ToolRegistry` 契约测试直接跑在新 bundle 上。

文档同步：
- `AGENTS.md`：将「localStorage 键 `simplemind-simplechat:settings`」改为「AI 键 `simplemind-simplechat:ai-settings`，外观键 `simplemind-simplechat:settings`」并说明会话 Key 存于 SimpleChat 页面级内存、一次性迁移到 `:ai-settings`；同步 `yarn build:min` 可带 `--no-copy` 定向拷贝以免触碰 SimpleExcalidraw。
- `README.md` / `README_EN.md`：更新设置存储键说明，并补充 vendor 目录含 `.min.js`、`.min.d.ts`、`.manifest.json`。

### D5. `messageTime` 默认开启、透传验证与测试方式

- 源码层面无需改动 `EditorView.vue` 或 `buildSimpleChatLabels`：SimpleMind 传 `:features="{ githubLink: false }"`，`SimpleChatSidebar` 通过 `el.features = v`（上游 setter 走 `setFeatures(v, { replace: true })`）设置覆盖项，上游 `features` getter 与 `DEFAULT_FEATURES` 合并后 `messageTime` 仍为 `true`；`simpleChatThemeStyle` 已提供 `--sc-muted` 与 `--sc-border`，时间戳文字和分隔线自然跟随 SimpleMind 主题。
- `SimpleChatSidebar` 的 `features` deep watcher 会把 `messageTime: false/true` 原地写入 `el.features`，上游 `applyFeatures()` 只改已有 `.sc-msg-time` / `.sc-date-divider` 的 `hidden` 属性，不重建引擎、不重排消息节点。
- 单元/集成测试（`tests/SimpleChatIntegration.spec.js`）：预置 `simplemind-simplechat:ai-settings` 为合法 OpenAI 配置（`base`/`model`/`apiKey`/`provider:'openai'`）后挂载真实 Editor，用 `vi.stubGlobal('fetch', ...)` 返回标准 SSE `Response`，调用公开方法 `el.sendMessage('...')` 走完真实引擎与 DOM 渲染流程，断言用户/助手 `.sc-msg-time` 文本匹配 `^\d{2}:\d{2}$` 且 `title` 非空、同天恰好 1 个 `.sc-date-divider`；再直接对挂载的 `SimpleChatSidebar` Vue 包装器执行 `setProps({ features: { githubLink: false, messageTime: false } })` 与恢复 `true`，断言计算 `display` 切换、DOM 节点保留、`el.engine` 引用不变。测试后 `vi.unstubAllGlobals()` 并确保无残留定时/流任务（`sendMessage` 完成即终态）。
- 文档在 `AGENTS.md`、`README.md`、`README_EN.md` 的 SimpleChat 段落补充：消息时间与日期分隔线默认展示，可通过 `features.messageTime` 控制。

## Risks / Trade-offs

- **[用户手动清空 `simplemind-simplechat:ai-settings` 后上游自动从旧 `:settings` fallback]** → 迁移函数在 AI 迁移标记已为 `'1'` 且目标缺失时写入 `'{}'`，阻断上游回读旧键复活已清除的 Key。
- **[旧 `:settings` 中历史遗留的 `apiKey` 字段仍留在 localStorage]** → 保留来源键是既有回滚策略，不主动删除；本次迁移不新增含 Key 的 `:settings` 副本，测试针对迁移后新保存的 Key 断言唯一落点。
- **[前一份未归档变更的 delta 仍写旧 `:settings`，后归档会覆盖或产生矛盾]** → 本变更 delta 全部采用独立 `ADDED Requirements`（不改写同名 MODIFIED 块），并在提案/任务中明确暂不自动执行 `openspec archive`；后续归档前先归档或修订 `update-simplechat-and-fix-ai-panel` 中关于 `:settings` 的旧场景文本。
- **[SimpleExcalidraw 被默认构建脚本连带写入]** → 使用 `yarn build:min --no-copy` 并只 `cp` 到 SimpleMind，执行后用 `git -C ../SimpleExcalidraw status` 对照确认未新增本次改动。

## Migration Plan

1. 记录 `../SimpleChat`、`../SimpleExcalidraw` 与本仓库 `git status` 基线。
2. 在 `../SimpleChat` 执行 `yarn build:min --no-copy`，核对 manifest `sourceCommit` 与 sha256 后复制 3 个产物文件到 SimpleMind。
3. 实施 D3 迁移与 D4 标签，更新测试与文档，先跑定向 Vitest，再跑全量 `yarn test`、`yarn build`、`yarn build:extension`、`yarn check:bundle`。
4. 用本机 Chrome/Playwright（临时脚本与截图放 `/tmp`）在 Web 预览页验证：旧 `:settings` 数据自动迁移到 `:ai-settings`、⚙ 保存 Key 落点正确、切导图与会话 Key 共享、工具调用与面板开关正常；如有 Playwright + Chrome 环境再验证 MV3 unpacked 扩展基本加载。
5. 回滚：代码与 vendor 回滚到上一提交即可；旧键未删除、旧 `:settings` 未被剥离，因此回滚不丢旧配置；新版在 `:ai-settings` 中新增的修改不会自动回写旧 `:settings`（与既有「不自动回写」回滚策略一致）。
