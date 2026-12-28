# Tasks

## 1. 上游 SimpleChat 解耦 `settings-storage-key`（`../SimpleChat`）

- [x] 1.1 记录 `../SimpleMind`、`../SimpleChat`、`../SimpleExcalidraw` 的 `git status` 与已有未提交 diff 摘要作为保护基线，并在 `../SimpleChat` 按 `AGENTS.md` 创建 OpenSpec change `decouple-chat-settings-key`，用中文产出 `proposal.md`、`specs/embed-sdk/spec.md`（或对应 capability delta）、`design.md`、`tasks.md`，通过 `cd ../SimpleChat && openspec validate decouple-chat-settings-key --strict` 验证
- [x] 1.2 在 `packages/element/src/SimpleChatElement.ts` 增加 `observedAttributes` 的 `'settings-storage-key'`、`settingsStorageKey` getter/setter 与 `settingsStorageKeyValue()`（空值回退 `storageKeyValue()`），将 `loadPersistedSettings`/`savePersistedSettings` 及设置表单回填、`settingsRememberKey` 初始化等设置读写点切到该键，同时保证 `createStore`/`ut` 等历史存储仍只用 `storageKeyValue()`；处理 `attributeChangedCallback` 中 `settings-storage-key` 变化时保留 `currentThreadId` 与已注册工具并按新设置键更新 engine 配置/会话 Key，且为 `attributeChangedCallback` 补 null/未连接防护。通过新写的 `settings-storage-key` 单元测试（缺省回退、持久化读写落点）验证
- [x] 1.3 修改 `switchStorageKey`：当有效 `settingsStorageKeyValue()` 未因本次历史键切换而改变时保留 `this.sessionApiKey`（仅历史隔离），在 `settings-storage-key` 显式切换到不同设置键时清理属于旧设置命名空间的 `sessionApiKey` 并重读持久化 Key；在 `packages/element/src/__tests__/` 覆盖 `rememberKey=true` 跨历史键共享、`rememberKey=false` 会话 Key 跨历史键保留且不写 localStorage、历史消息列表仍按 `storage-key` 隔离、缺省无 `settings-storage-key` 时保持旧行为。运行这些定向测试通过验证
- [x] 1.4 同步更新 `../SimpleChat/README.md`、`README_EN.md` 与 `AGENTS.md` 中 `settings-storage-key`/`settingsStorageKey` 的嵌入说明（与 `storage-key` 历史隔离的分工），并在 `../SimpleChat` 运行 `yarn test`（总通过率 ≥95% 且无失败回退）与 `yarn typecheck` 全部通过验证

## 2. Vendor 同步与本地 `SimpleChatSidebar` 包装器对齐

- [x] 2.1 在 `../SimpleChat` 执行 `yarn build:min`，在 SimpleMind 验证 `cmp -s src/vendor/simplechat/simplechat.min.js ../SimpleChat/dist/simplechat.min.js` 退出码为 0，检查 `src/vendor/simplechat/index.js` 导出的宽度常量/函数、`listThemes`/`getTheme`/`getThemeCss`/`DEFAULT_MODEL`/`SimpleChatElement` 均可 import，并检查兄弟仓库 SimpleExcalidraw 的变更仅为构建脚本自动同步的 vendor 产物
- [x] 2.2 参照 `../SimpleChat/packages/vue/src/SimpleChatSidebar.ts` 重写 `src/components/SimpleChatSidebar.js`：`config` 只传已定义键（`undefined` 跳过、`null` 透传清除），移除 `apiKey`/`apiBaseUrl`/`model` 默认空串与直接属性赋值，VNode 只保留必要布局/存储属性；新增 `labels`、`features`、`onUploadFile`、`settingsStorageKey` props，通过 `setTools()` deep watch 对账，单独处理 `open` watcher 只改 `el.open`；补齐上游对齐的事件监听与卸载移除、`resize` 的 `phase` 转发及全部约定 expose 方法
- [x] 2.3 重写 `tests/SimpleChatSidebar.spec.js`，Fake 元素实现 `setConfig`/`setTools`/`setLabels`/`applyThemeCss`/`setTheme`/`setUploadHandler`/`focusComposer` 等真实方法并记录调用；覆盖：不补空 `apiKey`、同名工具 handler 更新与移除生效、`open` 切换不重跑 `setConfig`/`applyThemeCss`、`labels`/`features` 原地更新、六类事件按 `detail` 转发与卸载解绑、`resize` 带 `phase`、一次 `sc-close` 只发一次 `update:open(false)`+`close`、所有 expose 方法转发、无 `settingsStorageKey` 时不输出空 attribute；运行 `yarn vitest run tests/SimpleChatSidebar.spec.js` 通过

## 3. 宿主最小权限工具与 Nano 提示契约修复

- [x] 3.1 重写 `src/ai/simpleChatTools.js` 中的数据读取与返回/错误契约：`get_selected_node` 按 `MindMapNode.getData()` 扁平结构读取 `text`/`note`/`nextSystemPrompt`/`uid` 和真实 `childCount`（兼容纯树形 mock），成功返回纯结果对象；`add_child_nodes` 支持可选 `expectedTargetUid` 与 `children` 1–20 上限校验、目标为当前真实激活节点且属于当前脑图树、拒绝概要节点/异实例或已脱离节点/空白或非法 `text`，所有失败统一 `throw new Error(清晰原因)` 而非返回 `{ok:false}`。更新 `tests/simpleChatTools.spec.js` 用扁平 `getData()` 和可模拟树变化的 `execCommand` 替身覆盖所有成功/失败分支，运行 `yarn vitest run tests/simpleChatTools.spec.js` 通过
- [x] 3.2 在 `src/ai/simpleChatTools.js` 实现写入后核验子节点数增量、通过 `CLEAR_ACTIVE_NODE` + 最新父节点实例 `active()`（或轻量 mock 的 `SET_NODE_ACTIVE` 回退）恢复原父节点选中态，并返回 `{ added, texts, parentUid, parentText }`；更新工具 `description` 与 `DEFAULT_CHAT_SYSTEM_PROMPT` 引导模型先 `get_selected_node` 并可传 `expectedTargetUid`；新增「连续两次添加都落在原父节点同级」和「选中中途变化带 `expectedTargetUid` 拒绝写入」测试，并用 SimpleChat/上游 `ToolRegistry.run` 语义验证 throw 后工具消息状态为 `status: 'error'`（失败工具卡显示 error），定向测试通过
- [x] 3.3 在 `src/ai/simpleChatTools.js` 的 `buildAutoChatSystemPrompt` 增加 `toolsAvailable`（默认 `true`）：`false` 时改用不含工具调用承诺、禁止声称已改图且引导去 ⚙ 切换 OpenAI 兼容 Provider 的无工具系统提示，同时继续注入选中节点文本/思考模型/知识库；在 `src/locales/zh-CN.json`、`en-US.json` 添加 `simpleChat*` 标签与 Nano `composerHint` 提示键。为 `toolsAvailable=false` 与本地化 labels 增加单元测试并通过

## 4. Editor 面板生命周期、共享设置与上下文集成

- [x] 4.1 修改 `src/views/EditorView.vue`：`.app-shell` 绑定 `'ai-panel-open'` 类；`<aside>` 改为 `v-if="aiPanelMounted"` + `v-show="aiPanelOpen"`（`aiPanelMounted` 首次打开成功后才置 true，恢复 localStorage 为开时初始即 true），移除 `<SimpleChatSidebar>` 的 `:key="chatStorageKey"`；删除 `aiPanelCloseArmed`/`armAiPanelClose` 及其调用，统一 `onAiPanelClose`/`onAiPanelOpenUpdate` 幂等关闭并持久化
- [x] 4.2 在 `src/views/EditorView.vue` 修改 `openAiPanel`/`aiGenerate`：面板已打开时调用 `chatSidebarRef.value?.focusComposer()` 聚焦并关闭内部设置抽屉（不清草稿/会话、不重复 `setConfig`），关闭时先同步宽度再打开并在 `nextTick` 聚焦；更新 `tests/App.spec.js` 中 `aiGenerate`、立即关闭（不再检查 `aiPanelCloseArmed`）和懒挂载断言，使相关定向用例通过
- [x] 4.3 在 `src/views/EditorView.vue` 定义并传入 `settings-storage-key="simplemind-simplechat"`（`CHAT_SETTINGS_STORAGE_KEY`），实现**同步且在 `<SimpleChatSidebar>` 首次挂载前执行**的幂等一次性迁移（共享设置键已存在不覆盖，否则从 `simplechat:settings`/非空旧 `simplemind-chat-*:settings` 迁移，或迁移 legacy 宿主值，保留 `rememberKey` 规则并写迁移完成标记），不再按导图键重复迁移；删除每次打开重复调用 `clearChatHostSettingsSlot` 的冗余（仅在挂载初始化时确保 `setHostSettingsSlot(null)` 一次）
- [x] 4.4 在 `src/views/EditorView.vue` 将 `selectedNodeForChat` 与工具 `getActiveNodes` 统一改为只用真实激活节点（`activeNodes` / `renderer.activeNodeList`），去掉 `currentNode` 右键兜底；维护 `chatProvider` ref（挂载/打开后读 `el.provider`，`@settings` 用 `detail.provider` 更新，事件 detail 不读 Key），传入 `simpleChatLabels`（Nano 时 `composerHint` 显示工具限制提示）、`simpleChatFeatures = { githubLink: false }`、`simpleChatConfig`（仅 `systemPrompt` + `temperature`，`toolsAvailable` 传入系统提示构建器）。扩充 `tests/SimpleChatIntegration.spec.js` 使用**真实** vendored `<simple-chat>` 验证：`settingsStorageKey` 属性存在、共享设置键保存配置后切换导图 `storage-key` 保留 Key/Base URL/Model 且 `rememberKey=false` 会话 Key 不写入 localStorage、组件实例不因 `:key` 或关闭重建、工具在切换后仍注册；运行相关 Editor 测试文件通过

## 5. 画布尺寸同步与停靠/覆盖/工具栏布局修复

- [x] 5.1 在 `src/views/EditorView.vue` 将 `scheduleMindMapResize`/`runMindMapResize` 统一为 rAF 合并调度（同帧至多一次 `mindMap.resize()`，`phase:'end'` 或面板开合最终态在最近一帧立即执行，移除旧 140ms 防抖与 `aiPanelResizeTimer` 竞态），调用前检查容器 `getBoundingClientRect()` 宽/高均 `> 0`；绝不派发伪造 `window` resize 事件。在 `tests/App.spec.js` 更新/新增 rAF 合并、`phase` move/end 处理、零尺寸跳过、关闭后面板 DOM 更新后再重算、不派发全局 resize 的用例并通过
- [x] 5.2 在 `src/views/EditorView.vue` 的 MindMap 创建后为 `#mindMapContainer` 建立 `ResizeObserver`（无 `ResizeObserver` 环境安全跳过），注册 `window` `resize` 监听，在 MindMap 初始化完成与面板宽度恢复完成后各调度一次 resize；在顶层 `onUnmounted` 中 `disconnect` observer、移除 window 监听、取消未执行 rAF。补充卸载清理测试（含异步模板路径进入后卸载）并通过 `yarn vitest run tests/App.spec.js` 验证
- [x] 5.3 修改 `public/app.css`：`#mindMapContainer` 明确 `width:100%; max-width:100%; height:100vh`；统一 `.ai-side-panel` 基础覆盖宽度为 `min(var(--ai-panel-width,400px),100vw)` 并删除原 720px 断点中冲突宽度规则；新增 `@media (min-width:960px)` 停靠规则：`.app-shell.ai-panel-open` 下定义 `--ai-panel-effective-width: min(var(--ai-panel-width,400px), calc(100vw - 360px))`，画布 `width`/`max-width` 为 `calc(100% - var(--ai-panel-effective-width))`，面板宽为 `var(--ai-panel-effective-width)`；同断点停靠态 `.toolbar` 的 `left` 设为 `calc((100vw - var(--ai-panel-effective-width)) / 2)`、`.toolbar-inner` `max-width` 限制在可见画布内，关闭面板恢复视口水平居中；`@media (max-width:600px)` 左上竖排不变。同步更新 `tests/app.css.spec.js`（替换旧 `92vw`/`max-width: calc(...)` 断言为新停靠/覆盖规则）并通过

## 6. MV3 扩展权限与仓库约定同步

- [x] 6.1 修改 `extension/manifest.json`：保持 `"permissions": ["storage"]`，新增 `"host_permissions": ["https://*/*", "http://localhost/*", "http://127.0.0.1/*"]`，`description` 改为同时反映 SimpleChat（OpenAI 兼容）与 Chrome 内置 Gemini Nano 双通道且不再写 `No API keys`，不加其他权限；新增 manifest 断言测试（可新建聚焦的 `tests/extensionManifest.spec.js` 或并入现有扩展构建相关测试文件）验证精确键值与默认 CSP 兼容（无远程脚本），运行该测试通过
- [x] 6.2 更新根 `AGENTS.md` 的 SimpleChat 与 Chrome 扩展段落：记录新版包装器（`setTools`、部分 `setConfig`、事件/expose、`labels`/`features`）、非卸载常驻关闭、`storage-key` 历史隔离与 `settings-storage-key="simplemind-simplechat"` 共享设置解耦、工具 throw-on-error 与父节点选中恢复、仅最小权限两工具，以及 `host_permissions` 仅为扩展页 SimpleChat 云端请求服务而内置 AI 不依赖；检查 README/文档无与新行为冲突的陈述

## 7. 全量门禁与真实 Chrome / 扩展端到端验收

- [x] 7.1 在 SimpleMind 运行 `yarn test`（全套 Vitest 通过）、`yarn build`、`yarn build:extension` 与 `yarn check:bundle`，确认无新增运行时 npm 依赖（`package.json`/`yarn.lock` 不引入 `@simplechat/*`）、无失败测试或 bundle 尺寸约束回退；在 `../SimpleChat` 复跑 `yarn test` 与 `yarn typecheck` 确认同步产物无后续漂移
- [x] 7.2 用本机 Chrome + Playwright（临时脚本与截图放 `/tmp`，不入仓库）针对 dev/preview Web 版做端到端验证并留存指标断言：①1440×900 初始收起时无 `<simple-chat>`；②面板已打开且内部设置抽屉打开、输入框有草稿时点击「AI生成」关闭抽屉并聚焦输入框；③流式 SSE 回复中关闭面板，确认组件仍连接 DOM、同一实例继续完成流、重开草稿/会话保留；④⚙ 保存云端配置（分别测 `rememberKey=true/false`）后切换节点、切换导图根 uid、关开面板，Key/provider/model 均不被清空；⑤真实选中节点调用 `get_selected_node` 返回非空 text/uid，连续两次 `add_child_nodes` 生成同级子节点，携带过期 `expectedTargetUid` 与非法空白子项被 ToolRegistry 记录为 error 工具卡；⑥`>=960px` 停靠时 `aside` 宽度 ≥ 最小画布余量、工具栏矩形不与面板相交且按钮顺序不变，1440→1024/800/390/360 缩放后开关面板 SVG 尺寸等于容器、无横向滚动条且根节点在可视区域内；⑦320/720px 宽度恢复、浅/深主题、`zh-CN`/`en-US`、`githubLink:false` 与 Nano `composerHint` 显示正确，全程无未预期 console/page error
- [x] 7.3 以 headed Chrome（`--load-extension=<repo>/dist-extension` 或 Playwright persistent context）加载 unpacked 扩展并打开主标签页，验证 `chrome-extension://` 页面 Hash 路由、相对静态资源、懒加载 SimpleChat 与响应式布局正常；在本地 `127.0.0.1` 启动 OpenAI 兼容 SSE mock 服务（CORS 不带通配或用跨源响应头模拟严格 CORS，验证扩展 `host_permissions` 放行跨域请求），在 Chat ⚙ 指向该服务并发送带工具调用（含一次故意失败的工具）的消息，确认聊天流成功、工具正常插入导图且失败工具卡呈 error 态；内置 AI `generateText` 路径测试确认未因扩展配置改走云端
- [x] 7.4 清理仓库内临时测试产物（截图、临时 server/脚本均放 `/tmp` 并在结束后关闭 vite/server/浏览器），用 `git status --short` 与 `git diff --stat` 对照 1.1 基线确认：没有误删/覆盖预先存在的未提交改动，`simplechat.min.js` 与上游一致，本变更只包含预期代码/样式/manifest/文档/测试与 OpenSpec 产物

## Workflow follow-up

- 在 `../SimpleChat` 完成其实现与测试评审后执行 `openspec archive decouple-chat-settings-key`（若 SimpleMind 集成期间又改动上游行为，须重新构建并同步 vendor 再归档）。
- 满足项目评审要求后，在 SimpleMind 执行 `openspec archive update-simplechat-and-fix-ai-panel`，将 delta 合入 `openspec/specs/`（如 `perf-and-ui-polish` 同期归档，确认 `editor-toolbar`/`performance` 相关文本无冲突后再归档本变更）。
- 归档后复跑 `openspec validate` 与 `openspec list` 检查变更列表状态。
