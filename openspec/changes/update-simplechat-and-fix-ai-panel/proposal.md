# Proposal

## Why

SimpleChat 在 `70b13e2` 引入了新一轮嵌入契约（`setTools`、部分 `setConfig`、`labels`/`features`、原生插槽与 `part`、`sc-stream-*`/`sc-error`/`sc-thread-change` 事件、`focusComposer`/`sendMessage`/`stop`/会话接口），SimpleMind 工作区中的 `simplechat.min.js` 已与兄弟仓库最新 `dist` 字节一致，但本地 Vue 包装器、宿主工具、面板挂载和画布布局仍按旧版方式接入。由此产生一组已定位并在 Chrome 中复现的问题：

- **云端聊天配置被宿主清空**：本地 wrapper 每次 `setConfig` 都传 `apiKey: ''`（以及空 `apiBaseUrl`/`model`），并把 `open` 切换也绑定到 `applyConfig()`；新版 SimpleChat 将显式空 `apiKey` 视为宿主强制覆盖，导致 Chat ⚙ 保存的 Key 失效，provider 回落到 `chrome-ai`，而 Nano 不支持工具调用。
- **工具读不到选中节点**：`node.getData()` 在 `simple-mind-map` 中返回扁平字段，工具却读取 `raw.data`，实测选中「主题」后 `get_selected_node` 返回 `text/note/nextSystemPrompt/uid` 全空，现有单测因 mock 错结构而假绿。
- **多轮写图嵌套错位与错误写入风险**：`INSERT_MULTI_CHILD_NODE` 默认激活新子节点，实测首次给「主题」插入两个子节点后，系统提示中的当前选中节点变为第一个新子节点，下一次调用把后续节点插到孙级；同时工具会回退到右键遗留的 `currentNode`、把空白标题改成「未命名」，并在概要节点跳过插入等情况下仍返回 `ok: true`。
- **关闭面板销毁聊天与流式任务**：`<aside v-if="aiPanelOpen">` 关闭即卸载元素，触发 `disconnectedCallback()` 中止流式生成并丢失组件内状态；工具栏「AI生成」在面板已打开时直接 return，不执行聚焦输入框。`storage-key` 变化还通过 `:key` 强制重建组件。
- **脑图部分或全部不显示、浏览器布局异常**：窗口/容器尺寸变化没有驱动 `mindMap.resize()`（实测视口从 1440 缩到 768 后容器变为 368px，SVG 仍为 1040px、根节点停在 `x=518`；关闭面板后在 390px 视口中根节点完全落在视口外）；面板宽度接近视口宽度时容器被挤成窄条（实测 800px 视口只剩 95px，SVG 735px 被裁切），固定顶中工具栏（z-index 100）被 AI 面板（z-index 120）覆盖。
- **扩展云端请求权限不足**：`extension/manifest.json` 只有 `permissions: ["storage"]`，缺少 SimpleChat OpenAI 兼容接口所需的 `host_permissions`，扩展页面跨域请求容易受 CORS 阻断，且 manifest 描述仍写着 "No API keys"。

## What Changes

- **同步 SimpleChat 分发产物与包装器契约**
  - 在 SimpleChat 仓库执行 `yarn build:min` 重新生成并同步 vendor，核对 `src/vendor/simplechat/index.js` 的宽度常量/函数及 `listThemes`/`getTheme`/`getThemeCss`/`DEFAULT_MODEL`/`SimpleChatElement` 导出，保持不用 npm `@simplechat/*` 或 Yarn portal。
  - 对齐上游 Vue wrapper：`setConfig` 只发送显式定义的字段（含 `provider` 等，支持 `null` 清除覆盖，绝不默认补空 `apiKey`）；`open` 变化只改 `el.open`；`tools` 通过 `setTools()` 对账；增加 `labels`、`features`、`onUploadFile` props，转发 `settings`/`upload-error`/`stream-start`/`stream-end`/`error`/`thread-change` 与带 `phase` 的 `resize`，补齐 `focusComposer`、`sendMessage`、`stop`、`newThread`、`selectThread`、`setTools` 等 expose 方法。
  - 宿主启用本地化 `labels` 与嵌入式 `features`（默认隐藏 `githubLink`，保留关闭/设置/会话/主题与工具样式控制）；移除仅在首开期间屏蔽关闭事件的 `aiPanelCloseArmed`  hack，改由单一 `sc-close` 监听保证一次关闭只发一次状态更新。
- **修复面板开合、聚焦与历史切换**
  - 首次打开仍懒加载 SimpleChat；首次挂载后关闭改为隐藏外层容器并同步 `:open="false"`，不再卸载元素，因此关闭面板不中止流式生成、不丢草稿/会话，重开沿用同一组件实例。
  - 工具栏「AI生成」在面板关闭时打开，在已打开时调用 `focusComposer()` 聚焦输入框；移除 `SimpleChatSidebar` 上的强制 `:key` 重建，改由 `storage-key` 属性触发隔离切换并保留已注册工具。
  - 在兄弟仓库 SimpleChat 按 OpenSpec 补充 `settings-storage-key`（`settingsStorageKey`）属性，将设置存储命名空间与历史 `storage-key` 解耦（缺省仍回退 `storage-key` 保持兼容），且仅历史键变化而设置键不变时保留内存中的会话 Key；SimpleMind 传入固定共享的 `settings-storage-key="simplemind-simplechat"` 与 `settingsStorageKey` 包装器 prop，历史仍按 `simplemind-chat-<uid>` 隔离，⚙ 配置与 `rememberKey=false` 会话 Key 在所有导图间共享。
  - 保持 Chat ⚙ 对云端 Base URL / Key / Model / Provider / 主题 / 工具样式的所有权，宿主只注入自动系统提示与 `temperature`；Nano（`chrome-ai`）下工具不可用通过本地化 `composerHint` 提示与无工具版系统提示共同说明（避免系统提示声称可调用工具导致 Nano 口头谎称已改图），不注入宿主 Nano 设置卡片，也不回退其他云端通道。
- **修复最小权限工具的正确性与选中态稳定性**
  - `get_selected_node` 按 `MindMapNode.getData()` 扁平返回结构读取 `text`、`note`、`nextSystemPrompt`、`uid`，子节点数优先取 `getPureData()`/纯数据树或兼容字段，并兼容纯数据 mock。
  - 聊天读写目标统一以真实激活节点（`activeNodes` / `renderer.activeNodeList`）为准，去掉右键遗留 `currentNode` 兜底；`add_child_nodes` 仅写入选中节点（权限不扩大到任意节点）。
  - 参数 schema 支持可选 `expectedTargetUid`（来自上一次 `get_selected_node`）：若当前选中节点已变化则不写入并返回可重试错误；插入前保存目标，插入后清除被自动激活的新子节点并恢复原选中父节点（调用 `CLEAR_ACTIVE_NODE` 后目标节点 `active()`），使多轮连续添加落在同一父节点下。
  - 对无效节点、概要节点（`isGeneralization`）、不属于当前脑图实例的节点、空数组、超长数组（上限 20 项/次）或含空白 `text` 的项原子失败，不再生成「未命名」垃圾节点，也不在未实际插入时误报成功；工具 handler 成功返回含父节点 `uid`/`text` 与实际新增数量的结果对象、失败抛出 `Error`（匹配 SimpleChat `ToolRegistry` 错误工具卡契约，避免 `{ok:false}` 被显示成成功绿点）。
- **修复画布尺寸同步与浏览器/窄屏展示**
  - 对 `#mindMapContainer` 建立 `ResizeObserver`（并保留窗口 `resize` 兜底），容器宽度、窗口或面板布局变化后在 DOM 更新与 `requestAnimationFrame` 中合并执行 `mindMap.resize()`，不在容器宽/高为 0 时调用；卸载时断开 observer 并取消帧任务，不派发全局伪造 `resize`。
  - 面板宽度和可见画布宽度联动设下限：桌面停靠模式下有效面板宽度不超过「视口宽减最小可见画布宽（默认 360px）」；中等宽度及以下（默认 `< 960px` 断点）切换为覆盖式面板（宽度 `min(面板宽, 100vw)`），避免画布只剩几十像素。
  - 停靠模式下桌面工具栏仍以顶部悬浮条呈现，但水平中心跟随可见画布中心、最大宽度限制在可见画布内，不被 AI 面板遮挡，也不遮挡聊天头部按钮；按钮冻结顺序与移动端（`<= 600px`）左上竖排不变。
- **补齐扩展云端通道配置与双形态验收**
  - `extension/manifest.json` 的 `permissions` 仍只有 `storage`（不为内置 AI 增加 API 权限）；新增 `host_permissions: ["https://*/*", "http://localhost/*", "http://127.0.0.1/*"]` 专用于用户配置的 SimpleChat OpenAI 兼容接口及本地服务，更新描述文案并在设计中记录扩展权限提示影响。
  - 增加按真实 `MindMapNode` 结构的工具测试、官方 `setTools`/部分 `setConfig` 语义的 wrapper 测试、非卸载开合/聚焦/事件测试、`ResizeObserver` 与布局避让测试；在真实 Chrome 桌面宽屏、窗口缩放、320–720px 面板宽度、窄屏/移动端及 unpacked MV3 扩展页面上验证并截图确认。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `simplechat-panel`: 更新本地包装器契约、`labels`/`features`/事件/控制方法、非卸载开合与聚焦、`storage-key` 切换、宽度与覆盖/停靠避让规则，以及两个最小权限工具的数据读取、写入校验和选中态保持语义。
- `builtin-ai`: 细化工具栏「AI生成」在面板已打开时的聚焦行为，保持 Built-in AI 为次要通道且不回退云端。
- `performance/runtime-baseline`: 增加窗口与容器尺寸变化驱动的脑图重算约束（非零尺寸、帧级合并、SVG 尺寸与容器一致、清理监听器且不破坏懒加载与 `100vh` 基线）。
- `editor-toolbar`: 修改桌面工具栏在 AI 面板停靠时的水平定位与宽度约束（在可见画布内居中、避让面板），保持冻结按钮顺序与移动端左上竖排锚点。
- `chrome-extension`: 修改「扩展构建与权限」以区分 `permissions`（仍仅 `storage`、不为内置 AI 申请 host 权限）与 SimpleChat 云端接口所需 `host_permissions`，并更新扩展描述要求。

## Impact

- **代码与样式**：`src/components/SimpleChatSidebar.js`、`src/ai/simpleChatTools.js`、`src/views/EditorView.vue`、`public/app.css`、`src/locales/zh-CN.json`、`src/locales/en-US.json`、`extension/manifest.json`、`src/vendor/simplechat/*`，以及根 `AGENTS.md` 中 SimpleChat 与扩展权限说明的同步。
- **跨仓库前置改动（SimpleChat）**：在 `../SimpleChat` 按其 OpenSpec 与 `AGENTS.md` 规则新增 `settings-storage-key` 解耦设置/历史命名空间并补充测试，执行 `yarn build:min` 生成并同步 `simplechat.min.js`（该脚本默认同时写 SimpleExcalidraw vendor，仅检查不改动其逻辑）。
- **测试**：重写/补充 `tests/SimpleChatSidebar.spec.js`、`tests/SimpleChatIntegration.spec.js`、`tests/simpleChatTools.spec.js`、`tests/app.css.spec.js`、`tests/App.spec.js`，新增或修正扩展 manifest 断言与真实 DOM 结构的脑图 mock，消除当前假绿测试。
- **构建与依赖**：不新增 npm 运行时依赖，不使用 `@simplechat/*`；执行 `cd ../SimpleChat && yarn build:min` 同步 vendor，并验证 `yarn test`、`yarn build`、`yarn build:extension` 与 bundle 检查。
- **与进行中变更的关系**：`perf-and-ui-polish`（25/27 任务）已占用 `ui/editor-shell`、`performance/editor-runtime` 等尚未合入主规格的 delta 路径，本变更不重复声明这些路径为 modified capability，而是修改主规格中已有的 `simplechat-panel`、`performance/runtime-baseline`、`editor-toolbar` 等能力；实施时基于其现有工作区成果增量修改 `EditorView.vue` / `app.css`，不回退其已完成改动。
- **浏览器与权限兼容性**：Web 版无新增权限；Chrome 扩展更新后 `host_permissions` 可能触发「读取和更改网站数据」权限提示，仅用于扩展页面内 SimpleChat 的 OpenAI 兼容请求，Prompt API 内置 AI 不依赖也不滥用这些 host 权限。Chrome Prompt API 版本门槛保持 AGENTS.md 约定（扩展 138+、网页约 148+）。
