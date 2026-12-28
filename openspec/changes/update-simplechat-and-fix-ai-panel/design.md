# Design

## Context

动机与问题清单见 `proposal.md`，行为契约见本变更 `specs/` 下 5 个 delta。以下为排查与 Chrome 实测确认的技术事实，实施时不应再按猜测改代码：

| 问题域 | 代码/上游事实 | 实测证据 |
| --- | --- | --- |
| Vendor 版本 | `src/vendor/simplechat/simplechat.min.js` 与 `../SimpleChat/dist/simplechat.min.js` 的 SHA-256 完全相同（`db6582…`）；`src/vendor/simplechat/index.js` 已 re-export `listThemes` 等新导出，但处于未提交状态 | 2026-12-28 `cmp` 退出码 0；上游 `70b13e2` 引入新嵌入契约，`27e7310` 仅文件模式变化 |
| 云端 Key 被清空 | 本地 wrapper `applyConfig()` 传 `apiKey: cfg.apiKey ?? ''`；上游 `SimpleChatElement.setConfig` 将 `apiKey: ''` 记入 `hostOverrides` 且 `resolveConfig()` 的 `explicitEmptyKey` 强制返回空 Key | 预置 `rememberKey:true, apiKey:'sk-saved-secret'` 后渲染 SimpleMind 面板，`el.engine.config.apiKey` 为 `''`，`provider` 解析为 `chrome-ai`（`supportsTools=false`） |
| 跨导图 ⚙ 配置丢失 | 上游 `settingsStorageKey(storageKey)` 固定为 `` `${storageKey}:settings` ``，`switchStorageKey()` 还会清空 `this.sessionApiKey`；宿主却把 `storage-key` 设为 `simplemind-chat-<rootUid>` 并加 `:key` 重建 | 在导图 A 键写入设置后切到另一个 `storage-key`，`engine.config` 的 base 变空、model 回退到 env 默认（实测 `Pro/moonshotai/Kimi-K2.5`）、Key 为空 |
| 读节点为空 | `MindMapNode.getData()`（`node_modules/simple-mind-map/src/core/render/node/MindMapNode.js:1029`）返回扁平 `this.nodeData.data`；`src/ai/simpleChatTools.js:27` 却读取 `raw.data` | Chrome 选中「主题」调用 `get_selected_node`，返回 `text/note/nextSystemPrompt` 全空、`uid:null`；现有 mock 写成 `{data:{...}}` 导致测试假绿 |
| 连续插入嵌套错位 | `Render.insertMultiChildNode` 调用 `getNewNodeBehavior(false, true)`，默认行为下 `focusNewNode=true` 并清除原激活列表 | 首次添加 `AI子1/AI子2` 后，自动系统提示中的 `Current selected node` 变为 `AI子1`；第二次添加把 `AI孙1` 插到了 `AI子1` 下 |
| 失败工具卡显示成功 | 上游 `ToolRegistry.run` 仅当 handler **throw** 时返回 `{ok:false,error}` 并落库 `status:'error'`；返回 `{ok:false,error}` 会被当作正常 result 序列化且工具卡为 `done` | 源码核对 `ToolRegistry.ts`、`ChatEngine.ts:249-265` 与上游 `fail_tool` 测试（`SimpleChatElementStability.test.ts:550`） |
| 关闭即中止与丢状态 | `<aside v-if="aiPanelOpen">` 移除节点触发 `disconnectedCallback()` → `stopCurrentTurn()`；且 `layout="panel"` 下 `open=false` 本身不会加 `data-closed`（`closed` 仅对 `layout==="sidebar"` 计算，`SimpleChatElement.ts:1845`） | 关闭后旧 `<simple-chat>` `isConnected=false`，重开 `sameElement=false`；重开后存储的 model 读到了但 Key 仍被 wrapper 清空 |
| 画布 SVG 与容器脱节、面板挤压与遮挡 | `simple-mind-map` 的 `resize()` 不会自动随 window resize 调整（`index.js:325`）；宿主只在面板开合/宽度事件调度 resize；面板 `max-width` 无最小可用画布保护，`.toolbar` `z-index:100` 低于面板 `120` | 1440→1024 视口缩放后容器 624px、SVG 仍 1040px；1440 下平移根节点再开合正常恢复，但窗口缩到 800px 且面板宽约 705px 时容器只剩 95px、SVG 735px，根节点在面板下方不可见，工具栏右半被面板盖住 |
| Nano 口头谎称改图 | `DEFAULT_CHAT_SYSTEM_PROMPT` 无条件声明“你可以通过工具…添加子节点”；但 `chrome-ai` 下 `ChatEngine` `toolsEnabled=false` 不发送工具 schema | 默认环境 `provider` 为 `chrome-ai`、`supportsTools=false` 时，系统提示仍含完整工具指令 |
| 扩展云端请求权限与 CSP | `extension/manifest.json` `permissions` 为 `["storage"]` 且无 `host_permissions`；描述仍为 `No API keys`；bundle 内无 `eval`/`new Function`/WASM | manifest 源码检查；脚本静态扫描 `evalCalls=0, newFunction=0, wasm=false`，满足默认 MV3 `script-src 'self'` |

约束：
- 根 `AGENTS.md` 规定：不用 npm `@simplechat/*` 或 portal；宿主只注册 `get_selected_node`、`add_child_nodes`，写工具只能在选中节点下写；Chat ⚙ 管云端字段；不注入宿主 Nano 卡片；工具栏按钮顺序冻结；内置 `generateText` 不回退云端。
- 工作区已有大量**预先存在**的文件模式变化（`100644→100755`）及 `perf-and-ui-polish` 的未归档改动（25/27 任务，delta 能力为 `ui/editor-shell`、`performance/editor-runtime` 等）。实施只准做增量编辑，禁止 `git checkout --` / `git reset` 覆盖现有工作，也不回退 `perf-and-ui-polish` 已完成成果。
- `../SimpleChat` 有其独立 `AGENTS.md`、OpenSpec 流程与 ≥95% 测试通过率门禁，跨仓库改动须在该仓库内按其规则完成。

## Goals / Non-Goals

**Goals:**
- 让本地 Vue 包装器与 SimpleChat `70b13e2` 嵌入契约对齐，宿主 `systemPrompt`/`temperature` 更新不再干扰 Chat ⚙ 配置、会话、流式任务或主题层。
- 通过上游 `settings-storage-key` 机制让设置/会话 Key 跨导图共享、历史按导图隔离，且不在 localStorage 中复制多份 API Key。
- 修复工具读取结构、写入目标污染、多轮嵌套漂移、错误工具卡状态与空节点校验，保持最小权限模型。
- 让面板关闭不销毁组件/流，首次打开仍懒加载，工具栏「AI生成」具备可靠的打开/聚焦行为。
- 让任何窗口尺寸、面板宽度（320–720px）下画布 SVG 尺寸与容器同步、导图可见、工具栏不与停靠面板重叠，并在 Web 与 MV3 扩展双形态完成真实浏览器验收。

**Non-Goals:**
- 不引入 npm `@simplechat/core|element|vue`，不改 Yarn workspace/portal 依赖方式。
- 不给宿主新增删除/移动/重命名工具，不允许按任意 `targetUid` 写非选中节点，不改变 `generateText` 只走 `BuiltinPromptAI` 的规则。
- 不在 SimpleMind 宿主设置里重建云端 Base URL/Key/Model 输入框，不通过 `setHostSettingsSlot` 注入 Nano 卡片，不为 Nano 增加假工具调用支持。
- 不修改 `SimpleChat` 的 OpenAI SSE 协议、主题包列表或附件格式；不重做 `perf-and-ui-polish` 的 Home 视觉与 Modal 配色设计。
- 不调整冻结工具栏按钮顺序，不将桌面工具栏改到底栏/右侧栏/占满宽度的顶栏。

## Decisions

### D1. 上游仅做一个正交的设置键解耦，vendor 继续走 `build:min`

在 `../SimpleChat` 新建 verb-first 的 OpenSpec change（建议 `decouple-chat-settings-key`），最小改动 `SimpleChatElement.ts` 与相关测试/文档：

1. `static observedAttributes` 增加 `'settings-storage-key'`；新增 getter/setter `settingsStorageKey`（对应字符串属性，空值表示未指定）。
2. 私有 helper `settingsStorageKeyValue(): string` 返回 `this.getAttribute('settings-storage-key') || this.storageKeyValue()`。所有设置持久化读写点（`loadPersistedSettings` / `savePersistedSettings`，包括 `resolveConfig`、`setTheme`、`setToolStyle`、`saveSettings`、初始化 `settingsRememberKey` 等）统一改用 `settingsStorageKeyValue()`，**历史 IndexedDB/store 命名空间仍使用 `storageKeyValue()`**（`ut(e)`/`createStore(e)` 路径不变）。
3. `attributeChangedCallback` 处理 `settings-storage-key`：值未变忽略；变化时保留当前历史引擎与 `currentThreadId`，用同一 `storage-key` 更新设置解析——最稳妥是复用 `ensureEngine(true)` 的“保留 `prevTools`/`prevThreadId` 重建 engine”路径，或在仅设置键变化时 `engine.updateConfig(resolveConfig())` 并重新加载 `sessionApiKey`/`settingsRememberKey` 与设置表单字段（注意若换到另一个有 `rememberKey:true` 的设置键，新设置应生效；切到无 Key 的设置键时应清掉属于旧设置命名空间的内存 `sessionApiKey`）。属性与元素未连接时不触发引擎副作用。
4. `switchStorageKey(nextKey)` 中：比较 `settingsStorageKeyValue()` 在切换前后的值——由于 `switchStorageKey` 只改历史 `storage-key` 而 `settings-storage-key` 属性不变，当设置了非空 `settings-storage-key`（或有效设置键不变）时**不要清空 `this.sessionApiKey`**；用共享设置键调用 `createEngine` / `resolveConfig` 后内存会话 Key 继续生效。无显式 `settings-storage-key`（回退到 `storageKey`）的旧宿主行为保持原样（历史键即设置键变化时清空会话 Key）。
5. `labels`/`features` 与 `setTools` 既有行为不改；为 `settings-storage-key` 增补单元测试（缺省回退、`rememberKey:true` 跨历史键共享、`rememberKey:false` 会话 Key 跨历史键保留且不写 localStorage、显式切换设置键隔离、历史库仍按 `storage-key` 分离），更新上游 `README`/`AGENTS.md` 与 `openspec` delta，`openspec validate --strict`、`yarn test`、`yarn typecheck` 通过。

随后在 `../SimpleChat` 执行 `yarn build:min`。该脚本会重新生成 `src/styles.ts`（`generateElementStyles`）、写 `dist/simplechat.min.js`，并默认拷贝到 SimpleMind 与 SimpleExcalidraw 的 vendor 目录；实施时检查 `../SimpleChat` 与兄弟仓库 diff，确认 SimpleExcalidraw 只是同一构建器产物同步、不手工改其代码。

在 SimpleMind：
- 核对 `src/vendor/simplechat/index.js` re-export 与 `scripts/browser-entry.ts` 完全一致（当前列出的导出已齐），`README.md` 保留构建说明。
- **备选方案（拒绝）**：在宿主把设置 JSON 从一个 `simplemind-chat-*:settings` 复制到另一个键。拒绝原因：会把 `rememberKey:true` 的 API Key 扩散到 N 个 localStorage 键，且无法干净覆盖 `rememberKey:false` 的 `sessionApiKey`（上游会清空它且表单不会回填内存 Key）。

### D2. 本地 `SimpleChatSidebar.js` 按上游 Vue wrapper 重写，而不是继续打补丁

以 `../SimpleChat/packages/vue/src/SimpleChatSidebar.ts` 的结构为蓝本写成纯 JS（保留 JSDoc/数组常量），不引入 TS 或上游 npm 包：

- **Props**：在现有 props 基础上新增 `labels: Object (default () => ({}))`、`features: Object (default () => ({}))`、`onUploadFile: { type: Function, default: null }`、`settingsStorageKey: { type: String, default: '' }`。`config` 同步键列表为 `['apiBaseUrl','apiKey','model','systemPrompt','provider','temperature','maxTokens','headers','maxMessages','maxToolRounds']`，只把 `v !== undefined` 的键放进 `partial` 传给 `el.setConfig(partial)`（`null` 原样传递由上游清除覆盖）。宿主 `simpleChatConfig` 只含 `{ systemPrompt, temperature }`，因此不会携带任何 `apiKey` 空字符串。删除 `el.apiKey = ...` / `el.systemPrompt = ...` 直接属性写入（避免绕过 `setConfig` 的清空/合并逻辑重复执行）。
- **VNode 属性最小化**：`h('simple-chat', ...)` 只传 `ref`、`class`、`style: themeStyle || undefined`、`open`、`layout`、`position`、`storage-key`、非空 `settings-storage-key`（`settingsStorageKey || undefined`）。移除硬编码的空 `'api-base-url'`、`model` 属性以及重复的 `'theme-id'` vnode 属性（`themeId` 统一由 `setTheme(tid, { persist:false })` 或缺省 `setTheme('', {persist:false})` 处理，避免属性回调和 `setTheme` 双路径）。
- **`open` 语义**：单独 `watch(() => props.open, v => { if (elRef.value) elRef.value.open = v })`，不再调用 `applyConfig()`。`themeId/theme` 与 `themeCss` 拆成两个独立 watcher（沿用当前已满足 `perf-and-ui-polish` 分离要求的写法），`themeCss` 只在字符串变化时调用 `applyThemeCss`。
- **工具对账**：用 `el.setTools(props.tools || [])`（若极旧元素无 `setTools` 再降级逐名 `registerTool`，但 vendored 新版必有 `setTools`）。不再用“工具名拼接 key + 只调 `registerTool`”导致旧 handler/已删工具残留；watcher 监听 `() => props.tools`（`deep: true`）。
- **事件监听单一通道**：在 `onMounted` 用 `listen(el, type, fn)` 辅助函数添加原生 `addEventListener` 并登记清理函数，`onBeforeUnmount` 统一 `removeEventListener`。移除 vnode 上的 `onScClose` 以免属性/事件混用。`sc-close` 内只执行 `emit('update:open', false)` 和 `emit('close')` 各一次（不再额外监听 DOM 外的 close）。按上游映射转发：
  - `sc-settings` → `settings(detail)`
  - `sc-upload-error` → `upload-error(detail)`
  - `sc-stream-start` → `stream-start(detail)`
  - `sc-stream-end` → `stream-end(detail)`
  - `sc-error` → `error(detail)`
  - `sc-thread-change` → `thread-change(detail)`
  - `sc-resize` → `resize({ width, ...(detail.phase ? { phase: detail.phase } : {}) })`，忽略非有限 `width`。
- **`labels` / `features` / 上传处理**：挂载时依次 `applyConfig()`、`applyThemeId()`、`applyThemeCss()`、`setTools()`、`el.setLabels(props.labels || {}, { replace: true })`、`el.features = props.features || {}`、`el.setUploadHandler(props.onUploadFile ?? null)`，最后 `el.open = props.open`。`labels` 使用 `{ deep: true }` watch 调 `setLabels(v || {}, { replace: true })`（replace 保证删除某项覆盖时恢复内置默认）；`features` deep watch 赋 `el.features = v || {}`；`onUploadFile` watch 调 `setUploadHandler`。这些都不在 `setConfig` watcher 中调用，不重建 engine。
- **Expose**：保留现有全部方法并新增 `setUploadHandler`、`focusComposer`、`sendMessage`、`stop`、`newThread`、`selectThread`、`setTools`；未挂载时 `sendMessage` resolve `{ ok:false, reason:'busy', message:'组件尚未挂载' }`（与上游 wrapper 一致选 `'busy'`）。

### D3. 首开懒加载 + 挂载后常驻隐藏，去掉关闭防抖 hack 与强制 `:key`

模板结构改为：
- `.app-shell` 增加 `:class="{ 'ai-panel-open': aiPanelOpen }"`。
- `<aside>` 改为 `v-if="aiPanelMounted"` + `v-show="aiPanelOpen"`（Vue 对外层 `aside` 设置 `display:none`，`<simple-chat>` 不离开 DOM，`isConnected` 始终为 true）。`aiPanelMounted` 初值为 `aiPanelOpen.value`，在 `openAiPanel()` 成功同步宽度后置为 true；从未打开时不渲染 `<simple-chat>`，保留首屏与 Editor 初始 bundle 懒加载。
- `<SimpleChatSidebar>` 移除 `:key="chatStorageKey"`，保留 `:open="aiPanelOpen"`、`layout="panel"`、`position="right"`、`:config`、`:tools`、`:storage-key="chatStorageKey"`、`:settings-storage-key="CHAT_SETTINGS_STORAGE_KEY"`、`:theme-style`、`:theme-css`、`:labels`、`:features`，事件绑定 `@close="onAiPanelClose"`、`@update:open="onAiPanelOpenUpdate"`、`@resize="onChatPanelResize"`、`@settings="onSimpleChatSettings"`。
- 删除 `aiPanelCloseArmed`、`armAiPanelClose` 及所有调用点（首开两次 `nextTick` 的人为窗口既无必要又会吞掉用户立即关闭的真实操作）。上游组件在 `open`/`layout` 属性变化时不发 `sc-close`（仅用户点击 `[data-act="close"]` 处理函数发出，见上游 `SimpleChatElement.ts:1530`），因此无需屏蔽首开事件；`onAiPanelClose` 幂等地 `aiPanelOpen.value = false` 并写 `localStorage`。
- 关闭时只做 `v-show` 隐藏 + `el.open = false`；因 `layout="panel"` 下 `open` 属性只影响 `data-closed` 的非 sidebar 分支（仍为 false），真正隐藏由外层 `v-show` 完成，而 `display:none` 不会触发 `disconnectedCallback`，流式回复继续。重开时 `v-show` 恢复显示，并在 `nextTick` 后调度一次画布 rAF resize。
- `openAiPanel()`：若 `aiPanelOpen.value` 已为 true，则 `await nextTick()` 后调用 `chatSidebarRef.value?.focusComposer?.()` 并返回；若为 false，先 `syncSimpleChatWidth()`（失败则保持关闭并报错，行为与现有测试一致），设 `aiPanelMounted = true`、`aiPanelOpen = true`，`await nextTick()` 后调用 `focusComposer()`。工具栏 `aiGenerate` 继续调用 `openAiPanel()`。
- 初始从 `localStorage` 恢复打开时，`onMounted` 尽早 `syncSimpleChatWidth()` 并 `scheduleMindMapResize`，且脑图 `new MindMap(...)` 完成后也调度一次 resize，消除首开异步宽度与 MindMap 构造先后导致的竞态。

### D4. 设置迁移到共享 `settings-storage-key`，会话 Key 由上游保留

常量：`CHAT_SETTINGS_STORAGE_KEY = 'simplemind-simplechat'`，对应 localStorage 设置键 `simplemind-simplechat:settings`。编辑器侧：

1. `settings-storage-key` 通过 D2 的 prop → attribute 传入；`storage-key` 仍为 `simplemind-chat-<rootUid>`，IndexedDB 历史 store 继续按 `ut(storageKey)` 隔离。
2. 迁移旧配置改为**一次性**写入共享键，不再按每张导图 `chatStorageKey` 重复迁移（旧逻辑会在每张新导图把默认 siliconflow Base URL/Model 再写一遍）：
   - 若 `localStorage.getItem('simplemind-simplechat:settings')` 已存在：不覆盖。
   - 若不存在：先从兼容默认键 `simplechat:settings`（如存在）或现有非空 `simplemind-chat-*:settings`（优先含 `apiKey` 或有效 `apiBaseUrl`/`model` 的条目）挑选一份完整 JSON 复制到 `simplemind-simplechat:settings`；若没有这些条目且用户有非默认 legacy 宿主值（或沿用当前 `chatApiBaseUrl`/`chatModel` 迁移语义），再执行一次旧宿主 `chatApiBaseUrl`/`chatModel`/`chatApiKey`（`rememberKey` 为 true 才带 `apiKey`）迁移。
   - 迁移必须在 `<SimpleChatSidebar>` 首次挂载（`settings-storage-key` 元素连接并首次 `resolveConfig`）**之前**执行：放在 setup 同步代码或 `openAiPanel` 设置 `aiPanelMounted=true` 之前同步完成；并在成功后写入标记 `simplemind-simplechat-settings-migrated='1'`（或直接以共享键已存在作为幂等判据）。若之后用户手动清空共享键，不因切导图重新用旧 host 默认值复活。
3. `rememberKey=false` 的会话 Key 由 D1 上游改动保证在切换 `storage-key` 时保留在 `this.sessionApiKey`；由于面板关闭也不再卸载元素，同一个 `<simple-chat>` 实例内的 `sessionApiKey` 在关闭重开与跨导图切换中都存活，且不进入 localStorage、不进入 hostOverrides。
4. `onSimpleChatSettings(detail)` 处理保存后的宿主联动：更新本地 `chatProvider.value = detail?.provider || el.provider || chatProvider.value`，供 Nano 提示与系统提示切换使用（无需也不允许从 `detail` 读取 API Key，因为上游契约保证 `detail` 不含 Key）。

### D5. `labels` 本地化与 Nano 下系统提示/提示条不夸大工具能力

- `src/locales/zh-CN.json` 与 `en-US.json` 增加聊天标签键（如 `simpleChatTitle`、`simpleChatPlaceholder`、`simpleChatHint`、`simpleChatNanoToolHint`、`simpleChatSend`、`simpleChatStop` 等）。`simpleChatLabels` computed 组装上游支持的字段（`title`、`placeholder`、`composerHint`、`send`、`stop`、`emptyTitle`、`emptySubtitle` 等），其余标签在英文模式下可传完整覆盖以保证英文界面，中文默认沿用 SimpleChat 中文默认文案。
- `features` 宿主常量设为 `{ githubLink: false }`（嵌入侧栏隐藏 GitHub 图标链接，给标题与四个功能按钮留空间；其余开关保留上游默认 true）。不隐藏 `closeButton`、`settingsButton`、`threadsButton`、`newButton`、`providerPicker`、`themePicker`、`toolStyleEditor`。
- `chatProvider` 初值在元素挂载/面板打开后读 `el.provider`，并在 `sc-settings` 保存时更新（`detail.provider`）。判定 `toolsAvailable = computed(() => chatProvider.value !== 'chrome-ai')`。
- `buildAutoChatSystemPrompt(ctx)` 新增可选参数 `toolsAvailable`（默认 `true`，不传时兼容旧测试）：
  - `true`：使用现有 `DEFAULT_CHAT_SYSTEM_PROMPT`（补充一条建议：模型可用 `get_selected_node` 返回的 `uid` 作为 `add_child_nodes` 的可选 `expectedTargetUid`，以避免选中变化误写）。
  - `false`（`chrome-ai`）：不拼接工具清单指令，改用 `NO_TOOL_CHAT_SYSTEM_PROMPT`，明确“当前为端侧内置 AI 通道，不具备读取/修改脑图工具；不要声称已添加或修改节点；直接给出基于已注入上下文的文字建议，并提示如需自动写入请在 ⚙ 切换 OpenAI 兼容 Provider”。选中节点文本与思考模型、知识库仍照常注入，因此 Nano 仍能围绕当前选中节点讨论。
  - 同时当 `toolsAvailable` 为 false 时，`simpleChatLabels.composerHint` 使用 `simpleChatNanoToolHint`（在输入框上方/下方常驻可见，不只藏在 ⚙ 抽屉里），并在 `composerHint` 区域避免拥挤：样式上允许自然换行（上游已有窄屏 `.sc-hint` 规则）。

### D6. 宿主工具按真实 `MindMapNode` 与 `ToolRegistry` 异常契约实现

`src/ai/simpleChatTools.js` 调整：

1. **只注册两个工具名不变**：`get_selected_node`、`add_child_nodes`。
2. **读取字段规范化 helper**：
   - 优先取 `node.getData()`；若返回值含 `raw.data` 且自身无扁平文本键（兼容树形纯数据 `{data,children}`），取 `raw.data`；否则直接把 `raw` 当作扁平节点数据（真实 `MindMapNode` 路径）。`node` 本身若无 `getData` 则兼容 `node.data`（扁平）或 `node`。
   - `text = data.text || ''`、`note = data.note || ''`、`nextSystemPrompt = data.nextSystemPrompt || ''`、`uid = data.uid ?? node.uid ?? null`。
   - `childCount` 优先 `Array.isArray(node.children) ? node.children.length`；其次 `raw?.children?.length` / `getPureData()?.children?.length`，最终 0。
   - `get_selected_node` 成功返回 `{ text, note, nextSystemPrompt, uid, childCount }`（纯对象，不带包装）；无选中节点时 `throw new Error('未选中节点：请先在脑图中点击选中一个节点 / No node selected')`。
3. **选中目标一致性**：`EditorView` 中 `selectedNodeForChat` 与传给工具的 `getActiveNodes` 都只基于 `activeNodes.value`（必要时回退 `mindMapRef.value?.renderer?.activeNodeList`），**删除 `currentNode.value` 兜底**。右键菜单 `currentNode` 仍供右键菜单自身/工具栏按钮使用，不再悄悄充当 AI 写图目标。
4. **`add_child_nodes` 参数 schema**：
   - `children`（required，array，`minItems:1, maxItems:20`，item object `required:['text']`、string `text`、`note`、`nextSystemPrompt`，`additionalProperties:false`）。
   - 新增可选 `expectedTargetUid: { type: 'string', description: 'Optional uid returned by get_selected_node; fail without writing if selection changed' }`；顶层保留 `additionalProperties: false`。
5. **写入校验与执行**（全部失败路径 `throw new Error(...)`，不返回 `{ok:false}`）：
   - `mm = getMindMap()` 存在，且选中目标 `target` 为真实当前激活节点（`activeNodes[0]`）。
   - 目标归属校验：`target.mindMap` 若存在必须 `=== mm`；且在 `mm.renderer.root` 子树中能找到同一节点实例（或同 `uid` 的有效挂载节点）且 `!target.isGeneralization`。概要节点 `isGeneralization` 抛错“概要节点不支持作为插入目标，请选择普通主题节点”。
   - `expectedTargetUid` 为非空字符串时，若 `String(targetUid) !== expectedTargetUid` 抛错“当前选中节点已变化（期望 X，实际 Y），请重新调用 get_selected_node 确认后再添加”。同时把 `expectedTargetUid` 写入 `description` 引导模型携带，减少用户中途点选其他节点时的错写。
   - `children` 必须数组且长度 1–20；每一项必须为非空对象且 `String(item.text ?? '').trim()` 非空（拒绝 `null`、数字空值、`{}`、纯空白），否则整批抛错不执行 `execCommand`；`note`/`nextSystemPrompt` 有非空字符串才附加（去除首尾空白）。不再把空文本转成「未命名」。
   - 执行前记录目标 `uid`、当前纯数据树子节点数（`target.getPureData?.()?.children?.length ?? target.children?.length ?? 0`）。执行 `mm.execCommand('INSERT_MULTI_CHILD_NODE', [target], ideas)`。
   - 执行后在 `mm.renderer.root` 重新按 `uid` 找到最新父节点实例 `freshTarget`，核对子节点数增量 `added = afterCount - beforeCount`；`added <= 0` 时抛错“未成功插入子节点”。（对 mock 环境可用 `execCommand` 调用及 `getPureData` 模拟树更新来测试，避免只断言 mock 被调用就算真实成功；至少保留一次集成测试用真实 MindMap 数据验证增量。）
   - **恢复原父节点选中态**：调用 `mm.execCommand('CLEAR_ACTIVE_NODE')`（触发 renderer `clearActiveNode()` 清空新激活子节点并 emit `node_active([], ...)`），随后若 `freshTarget?.active` 为函数调用 `freshTarget.active()`（内部会清列表、加入激活列表并 `emitNodeActiveEvent`，从而触发 EditorView `activeNodes` 更新为新父节点），无 `active` 方法的轻量 mock 则回退 `mm.execCommand('SET_NODE_ACTIVE', freshTarget, true)`。恢复完成后 `selectedNodeForChat` 与 `autoChatSystemPrompt` 自动回到原父节点。
   - 成功 resolve `{ added, texts: ideas.map(n => n.data.text), parentUid: ..., parentText: ... }`。
6. **系统提示更新防抖注意**：`add_child_nodes` 恢复选中态会短暂触发两次 `activeNodes` 更新（先空后父节点），`autoChatSystemPrompt` computed 随之更新两次，但只走 wrapper 的 `setConfig({systemPrompt, temperature})`，不会重建主题层或触碰云端 Key，开销仅为两次配置更新；实现时可用 `watch`/`computed` 自然合并（同 tick 内 Vue computed 失效合并为一次最终值），无需额外复杂状态机。

### D7. 统一 rAF 尺寸同步 + ResizeObserver，并修正停靠/覆盖 CSS

JS（`EditorView.vue`）：
- 用单一 `scheduleMindMapResize({ immediate = false } = {})` 收口所有来源：面板 `watch(aiPanelOpen)`、`onChatPanelResize`、容器 `ResizeObserver`、窗口 `resize`、MindMap 初始化完成。
- 统一通过 `requestAnimationFrame` 调度（`flush:'post'` 的 watch 在 nextTick 后或直接 rAF 调度），若已有未执行 rAF 则只记录请求不叠加回调（同帧最多一次 `mindMap.resize()`）。拖拽 `move` 阶段跟随容器 CSS 变量即时变化并走同一 rAF 合并；`phase === 'end'` 时取消旧帧立即排入最近一帧执行最终精确尺寸（无需旧 140ms 滞后导致拖拽中 SVG 长时间保持旧宽度；如保留轻量 debounce 也必须由 `phase:'end'` 立即触发终态）。
- `runMindMapResize` 执行前读取 `#mindMapContainer.getBoundingClientRect()`，仅当 `width > 0 && height > 0` 且 `mindMapRef.value` 存在时调用 `mindMap.resize()`；try/catch 仅兜底并记录 debug/warn（不要静默吞掉持续错误）。绝不 `window.dispatchEvent(new Event('resize'))`。
- 在 MindMap 实例创建后创建 `new ResizeObserver(() => scheduleMindMapResize({ immediate: true }))` 并 `observe(mindMapContainerEl)`；同时注册 `window.addEventListener('resize', onWindowResize)`（`onWindowResize` 调 `scheduleMindMapResize`）作为无 `ResizeObserver` 环境（测试 jsdom）兜底。把监听器注册放在 setup/挂载的可靠路径，确保 `onUnmounted` 顶层清理函数能拿到并执行 `observer.disconnect()`、`removeEventListener` 与 `cancelAnimationFrame`。

CSS（`public/app.css`）——用 CSS 变量做单一宽度来源，不在 JS 里另算一套像素数：
- 保留根变量 `--ai-panel-width`（用户期望宽度，320–720px，JS 继续写 `document.documentElement.style` 并同步宿主状态）。定义停靠断点 `@media (min-width: 960px)` 下的 `--ai-panel-effective-width: min(var(--ai-panel-width, 400px), calc(100vw - 360px))`（因为断点 ≥960，`100vw - 360` 恒 ≥600，无需 `max()` 兜底；如考虑浏览器解析差异也可写成 `max(0px, min(...))`）。
- 基础（含 `<960px` 覆盖态）：
  - `#mindMapContainer { width: 100%; max-width: 100%; height: 100vh; }`（满足 `100vh` 基线）。
  - `.ai-side-panel { position: fixed; top: 0; right: 0; width: min(var(--ai-panel-width, 400px), 100vw); max-width: 100vw; height: 100vh; ... }`，去掉原 `92vw` 与 `100vw` 两条 media 宽度不一致规则，统一 `min(var(--ai-panel-width), 100vw)`。
  - `.app-shell.ai-panel-open #mindMapContainer.with-ai-panel` 在 `<960px` 下保持 `width:100%; max-width:100%`（覆盖式，画布不被压缩）。
- 停靠态 `@media (min-width: 960px)` 下 `.app-shell.ai-panel-open`：
  - `#mindMapContainer.with-ai-panel`：`width: calc(100% - var(--ai-panel-effective-width)); max-width: calc(100% - var(--ai-panel-effective-width));`。
  - `.ai-side-panel`：`width: var(--ai-panel-effective-width);`（覆盖基础规则），内部 `<simple-chat>` 保持 `width:100%; height:100%`（上游 `layout="panel"` 的 `.sc-root` 本来就是 `width:100%`）。
  - `.toolbar`（仍 `position:fixed; top:var(--space-4); transform:translateX(-50%); z-index:100`）：`left: calc((100vw - var(--ai-panel-effective-width)) / 2);`。此时 `transform` 仍是相对自身宽度的 `-50%`，所以实际中心恰好是可见画布中心 `(100vw - W)/2`。`.toolbar-inner` 设 `max-width: calc(100vw - var(--ai-panel-effective-width) - var(--space-4) * 2); overflow-x:auto;`（保留原有横向滚动兜底），保证工具栏外框位于可见画布内、不与右侧面板相交。
  - 面板关闭（无 `.ai-panel-open`）时自动恢复 `left:50%` 与 `max-width:calc(100vw - ...)` 的原视口居中规则。
- 移动端 `@media (max-width: 600px)` 原工具栏左上竖排规则保持不变（由于断点 600 < 960，不与停靠覆盖冲突）。
- 保留 `overflow: hidden` 在 `.ai-side-panel` 上防止内部抽屉外溢；设置抽屉打开时检查 320px 最小宽度下 `.sc-settings-drawer` 内输入行可纵向滚动、无横向溢出（若上游在极窄宽度有轻微挤压，使用公开 `::part(settings-drawer)` 或 `themeCss` 局部覆盖，不改 Shadow DOM 内部 DOM）。

### D8. MV3 权限最小化说明与双通道描述

修改 `extension/manifest.json`：
- `"permissions": ["storage"]` 不变。
- 新增 `"host_permissions": ["https://*/*", "http://localhost/*", "http://127.0.0.1/*"]`（与 SimpleChat 自家 `extension/manifest.json` 完全一致）。
- `"description"` 改为如实描述双通道，例如 `"Local mind maps with SimpleChat (OpenAI-compatible cloud) and Chrome Built-in Gemini Nano AI."`（或中文/双语等长描述）。
- 不新增 `tabs`、`scripting`、`activeTab` 或内容脚本；`background.js` 只做图标点击打开/聚焦标签，不代发 AI 请求；内置 `LanguageModel` 不依赖 `host_permissions`。
- 在 `AGENTS.md` 的 Chrome 扩展/AI 约束中同步说明：`permissions` 仍只有 `storage`，额外 `host_permissions` 专门供扩展页内 SimpleChat 云端请求使用，以及 `settings-storage-key="simplemind-simplechat"` 与历史键分离。

## Risks / Trade-offs

- **[跨仓库依赖风险：上游 `settings-storage-key` 未合入就构建 SimpleMind，旧 min 包不识别属性]** → 必须先完成 `../SimpleChat` 的 OpenSpec/代码/单测并执行 `yarn build:min` 后再改 SimpleMind 集成测试；在 SimpleMind `SimpleChatIntegration.spec.js` 与浏览器验收中断言 `customElements.get('simple-chat')` 原型具备 `settingsStorageKey` setter 且设置键为 `simplemind-simplechat:settings`。
- **[`build:min` 默认连带写 `../SimpleExcalidraw/src/vendor/`，造成额外工作区变更]** → 运行前记录该目录状态；运行后确认内容仅为同一上游版本产物（不手工回滚或改 SimpleExcalidraw 源码逻辑），最终汇报中如实列出被脚本自动更新的兄弟仓库文件。
- **[`host_permissions` 增加扩展更新权限提示，用户看到“读取和更改所有网站数据”担忧]** → 只加精确的三项模式（HTTPS 全网 + 本地 HTTP loopback，不加所有 `http://*/*`），在 README/AGENTS 说明用途仅为扩展页内 OpenAI 兼容 fetch（HTTPS 覆盖任意用户自填云端域名故需通配）；若未来 SimpleChat 支持按域名运行时申请权限，可再迁移到 `optional_host_permissions`（本变更不做）。`permissions` 数组仍只含 `storage`。
- **[面板首次挂载后常驻，DOM/IndexedDB 连接在关闭期间保留]** → 一个 Editor 只保留一个 `<simple-chat>` 实例，离开 Editor 路由仍会卸载并触发 `disconnectedCallback` 清理；相比每次重开重建引擎、重订阅和重读历史，常驻开销更低。后台流继续消耗的是用户主动发起且未点停止的请求，符合非破坏性关闭语义。
- **[停靠态可见画布窄至 360px 时工具栏横向滚动]** → 工具栏 `.toolbar-inner` 已有 `overflow-x:auto` 且按钮 `flex-shrink:0`，所有按钮仍可达、DOM 顺序不变；相比让面板盖住工具栏按钮（现状）可发现性更好。用户仍可通过左缘 handle 把面板调窄获得更多画布宽度。
- **[拖拽期间 `mindMap.resize()` 内部触发重绘，若图很大每帧一次仍有成本]** → 只在容器尺寸真正变化时 rAF 调度一次，并用 `ResizeObserver` 自然按渲染帧触发；若性能实测仍有压力，可在 `move` 阶段仅更新 CSS 容器宽度并延迟 SVG resize 到 `phase:'end'` 后执行（但需同步更新 `performance/runtime-baseline` 的帧级场景表述，保持规格一致）。
- **[工具恢复选中态时 `CLEAR_ACTIVE_NODE` + `active()` 触发两次 `node_active` 事件，可能影响其他监听器]** → 当前 Editor 仅有一个轻量 `activeNodes.value = activeNodeList` 监听器；同 tick computed 合并后 `setConfig` 只同步最新父节点提示。实施测试断言最终 `activeNodes[0]` 为原父节点且无 `node_active` 引发的异常渲染循环。
- **[既有单测 mock 了大量旧接口（`registerTool`、错误返回 `{ok:false}`、140ms 定时器、`aiPanelCloseArmed`），改契约会导致成片测试红]** → 不是简单删断言保绿；将 `FakeSimpleChat` 更新为实现 `setConfig`/`setTools`/`setLabels`/`setUploadHandler`/`focusComposer` 等的测试替身，`simpleChatTools.spec.js` mock 改成真实 `getData()` 扁平结构并用可模拟 `execCommand` 后树变化的测试数据，另加真实 `simple-mind-map`（浏览器或集成测试）验收节点树层级。同步更新 `App.spec.js` 中 `resize` 合并与关闭状态的断言。
- **[工作区预先存在大量 755 模式变更和 `perf-and-ui-polish` 未提交内容，误操作会丢用户工作]** → 实施前保存基线 diff 列表；只用局部 Edit，不使用会重置工作区或整个文件覆盖回 HEAD 的命令；完成检查 `git diff` 仅包含本变更预期文件的内容增量（vendor 为构建产物）。

## Migration Plan

1. **基线与保护**：记录 SimpleMind、`../SimpleChat` 与（因 `build:min` 可能触及）`../SimpleExcalidraw` 的 `git status`；确认无 OpenSpec change 同名冲突（SimpleMind 用 `update-simplechat-and-fix-ai-panel`）。实施本计划时先申请/确认进入 apply 阶段。
2. **SimpleChat 上游 OpenSpec + 实现**：
   - 在 `../SimpleChat` 按 AGENTS 执行 `openspec new change "decouple-chat-settings-key" --description "…"`，产出中文 proposal/specs/design/tasks 并 `openspec validate --strict`。
   - 修改 `SimpleChatElement.ts`（含 `observedAttributes`、`settingsStorageKey`、统一 `settingsStorageKeyValue()`、`attributeChangedCallback` 分支、`switchStorageKey` 保留会话 Key 条件），补 `packages/element/src/__tests__/` 单测与 README/AGENTS 说明。
   - 运行 `cd ../SimpleChat && yarn test && yarn typecheck`（通过率门禁 ≥95%，且新增测试全绿）与 `openspec validate decouple-chat-settings-key --strict`。按上游流程在交付时 archive（或按其仓库流程先完成 apply 验证并归档，使 `openspec/specs/embed-sdk` 基线一致）。
3. **同步 vendor 到 SimpleMind**：
   - 执行 `cd ../SimpleChat && yarn build:min`。
   - 在 SimpleMind 校验 `cmp -s src/vendor/simplechat/simplechat.min.js ../SimpleChat/dist/simplechat.min.js` 为 0，检查 `src/vendor/simplechat/index.js` 所需导出均可 import。
4. **SimpleMind 代码与测试落地（按依赖顺序）**：
   - 重写 `src/components/SimpleChatSidebar.js`（D2）→ 更新 `tests/SimpleChatSidebar.spec.js`。
   - 更新 `src/ai/simpleChatTools.js`（D6）与 `src/locales/*.json`、系统提示函数（D5）→ 更新 `tests/simpleChatTools.spec.js`（含 `ToolRegistry` 抛错→`status:'error'` 的集成断言，可用上游导出的引擎或浏览器测试验证）。
   - 更新 `src/views/EditorView.vue`（懒挂载常驻、去 `:key`、共享 `settings-storage-key` 与一次性迁移、`chatProvider` 联动、ResizeObserver/rAF、工具目标只用 activeNodes）→ 更新 `tests/App.spec.js`、`tests/SimpleChatIntegration.spec.js`、`tests/SimpleChatLoadFailure.spec.js`。
   - 更新 `public/app.css`（D7 宽度/断点/工具栏避让）与 `tests/app.css.spec.js`。
   - 更新 `extension/manifest.json` 与 manifest 测试（无专门 manifest 测试则加入现有 extension 相关测试文件，不为纯 manifest 测试新建过度脚手架，可放 `tests/const.spec.js` 或现有相关 spec），更新 `AGENTS.md` 对应段落。
5. **迁移用户已有配置**：
   - 首次运行新版本时自动把既有 `simplemind-chat-*:settings` 或 `simplechat:settings` 中有效配置迁移到唯一的 `simplemind-simplechat:settings`（幂等、不覆盖已存在的共享设置），旧的分导图设置键保留但不删除（避免误删用户历史备份；因为新代码只读共享设置键，旧键不再干扰）。
   - 回滚策略：代码回滚到旧版本时旧版仍读 `simplemind-chat-<uid>:settings`；为确保用户升级后若需回滚不丢新配置，可在迁移时不破坏旧键，但**不在设计外自动回写**（回滚属于手动运维场景）。若需无损回滚新产生的设置，手动复制 `simplemind-simplechat:settings` 回对应 `simplemind-chat-<uid>:settings` 即可。
6. **门禁与真实浏览器/扩展验收**：
   - 在 SimpleMind 运行 `yarn test`、`yarn build`、`yarn build:extension` 与 `yarn check:bundle`（如存在相关脚本约束）。
   - 启动 Web 预览，用本机 Chrome/Playwright 脚本验证桌面 1440×900、窗口缩至 1024/800/390/360 后开关面板、面板拖到 320 与 720px（或保存宽度后刷新）、浅色/深色主题、`zh-CN`/`en-US` 切换、⚙ 保存 Key 后选中其他节点/切换导图/关闭重开配置保留、工具连续两次写入层级与选中父节点稳定、关闭流式过程中不中断；检查无 console error、`document.documentElement.scrollWidth <= innerWidth`、SVG `width` 与容器一致、工具栏与停靠面板矩形不相交。
   - 在 Chrome 以 `--load-extension=<绝对路径>/dist-extension` 加载 unpacked 扩展（必要时非 headless 或支持扩展的 headed Chromium），点击工具栏图标打开主标签页，验证 Hash 路由、相对资源、SimpleChat 懒加载与面板展示；通过本地 `127.0.0.1` mock OpenAI SSE 服务（已在 `host_permissions` 中）或 HTTPS mock 验证扩展页跨域 `chat/completions` 请求可达且工具卡能正确显示 done/error。
   - 清理临时脚本/截图到 `/tmp`（不留在仓库），检查 `git status` 确认没有测试/构建产生的新增未跟踪杂物（构建输出目录按 `.gitignore` 处理）。
