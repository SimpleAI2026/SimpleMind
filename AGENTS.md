# AGENTS.md — SimpleMind

## 产品导航
- 应用默认进入 **Home（科技感主页）**，不是直接进入脑图画布。
- Home Header：**左侧**品牌文案 `SimpleMind`；**右侧**语言下拉 + 主题下拉。
- Home 视觉主题必须跟随主题下拉；主题数据源仅为 `getThemeList()` / 设置中的同一套主题，禁止另造主题表。
- Home 主体为模板 **卡片网格**：第一张永远是「创建（+）」；其余为 `thinkingModels` 示例展平后的模板卡。
- 点击「创建」→ 进入脑图 Editor（新建）；点击模板卡 → 进入 Editor 并加载对应模板。
- 脑图 Editor **不得**再提供「设置思考模版」toolbar 入口或同功能 Drawer；换模板回 Home。
- Editor 提供显式 **「返回主页」** 入口。

## 计划与变更（OpenSpec）

新功能、重构或行为变化一律走 OpenSpec（`proposal → specs → design → tasks`），不新建 `plan/` 目录。`openspec/specs/<capability>/spec.md` 是现状基线，先查再动手。旧 `plan/` 文档已迁入 `openspec/changes/archive/`（原文逐字保存在各归档的 `design.md`）。

1. `openspec --version`（本机 CLI 位于 `/Users/linkxzhou/.local/bin/openspec`）；未安装用 `curl -fsSL https://openspec.dev/cli/install.sh | sh`。未初始化则 `openspec init`（已初始化过其他工具用 `openspec update`）。
2. `openspec new change <change-id> --description "…"`，`<change-id>` 用动词开头的 kebab-case。
3. 按 `openspec instructions --change <id> <artifact>` 依次产出 `proposal.md`、`specs/**`、`design.md`、`tasks.md`；纯重构 / 工具 / 文档类在 `.openspec.yaml` 设 `skip_specs: true`，不编造需求。产物按 `openspec/config.yaml` 使用 zh-CN，保留英文结构标题与 SHALL/MUST。
4. `openspec validate <change-id> --strict` 通过后按 `tasks.md` 实施，完成后 `openspec archive <change-id>`，delta 合入 `specs/`。

当前基线：`home-navigation`、`editor-toolbar`、`chrome-extension`、`builtin-ai`、`simplechat-panel`、`testing-coverage`、`performance/runtime-baseline`。进行中的变更见 `openspec list`。

## 技术栈
- 保持 Vue 3 + Vite + Ant Design Vue + simple-mind-map 现有栈；路由使用 vue-router（`/` Home，`/map` Editor），勿换框架。

## UI 约束
- Editor 工具栏按钮顺序遵守 `openspec/specs/editor-toolbar/spec.md` 冻结序列（原 ui-polish 冻结序列去掉「设置思考模版」按钮后其余顺序不变）：
  `[- 100% +][<][>][+][🗑][↓][⇅][▦][⚙][AI生成]`（返回主页为导航入口，置于工具栏最前）。


## Chrome 扩展与内置 AI
- 主交付形态可为 **Chrome 扩展（MV3）**；构建产物目录 `dist-extension/`（`yarn build:extension`）。
- Built-in 本地生成通道（`generateText` / `BuiltinPromptAI`）AI **只走** Chrome Built-in AI（Prompt API / `LanguageModel` / 端侧 Gemini Nano）。**禁止**为该通道要求配置 API Key / Endpoint / 云端模型名，**禁止**云端 Chat Completions 回退。右侧 SimpleChat 面板的云端通道与 ⚙ 配置相互独立（见下节）。
- 传输层抽象为 `generateText(prompt) → string`，实现仅为 `BuiltinPromptAI`；继续复用 `buildPrompt` / `extractIdeas`。
- Nano 不足时：缩小规模（降 count / 1 层）或明确失败提示，不得接第三方云端 Key。
- 扩展内设置优先 `chrome.storage.local`；Web 仍可用 `sessionStorage`。
- 扩展需 Chrome **138+**；工具栏图标打开 **主窗口标签页**（全页 Home/Editor），编辑器 **右侧为 SimpleChat AI 面板**（可在 Chat ⚙ 选 Chrome 内置 AI）；不以「整站塞进 Side Panel」为主入口。
- MV3 权限最小化：`permissions` 仅 `["storage"]`，不为内置 AI 申请权限；`host_permissions` 固定为 `["https://*/*", "http://localhost/*", "http://127.0.0.1/*"]`，仅供扩展页内 SimpleChat 的 OpenAI 兼容跨域请求使用（`LanguageModel` 不依赖也不使用这些权限）。默认 MV3 CSP，禁 eval/远程脚本。
- Editor 工具栏顺序规则（ui-polish）仍然适用；**无**「设置思考模版」toolbar 按钮。

## SimpleChat（右侧聊天面板）
- Editor **右侧 AI 面板**嵌入本地 `src/components/SimpleChatSidebar.js`（包一层 `<simple-chat>`，`layout="panel"`），用于多轮聊天 + 工具调用。
- Web Component + 宽度工具来自 vendored ESM：`src/vendor/simplechat/simplechat.min.js`（样式在 Shadow DOM 内，无需另拷 CSS）。
- 本地包装器对齐上游 Vue 契约：`config` 只经 `setConfig()` 传已定义字段（`undefined` 跳过、`null` 清除覆盖，**绝不补空 `apiKey`**）；`open` watcher 只改 `el.open`；`tools` 经 `setTools()` deep watch 对账；支持 `labels`/`features`/`onUploadFile`/`settingsStorageKey` props，原生监听 `sc-close`/`sc-resize`（含 `phase`）/`sc-settings`/`sc-upload-error`/`sc-stream-start`/`sc-stream-end`/`sc-error`/`sc-thread-change` 并在卸载解绑，expose 含 `focusComposer`/`sendMessage`/`stop`/`newThread`/`selectThread`/`setTools` 等。
- 右侧聊天面板宽度可拖动（左缘 resize handle，320–720px），与 SimpleChat `--sc-width` / localStorage `simplechat:sidebar-width` / 宿主 `--ai-panel-width` 同步。布局避让：视口 `>=960px` 为右侧停靠（有效面板宽 ≤ `100vw - 360px`，画布与工具栏随可见画布收缩居中、不与面板重叠），`<960px` 为覆盖式（宽 `min(面板宽,100vw)`），画布容器保持非零且由 `ResizeObserver` + window resize + 面板开合经单一 rAF 合并驱动 `mindMap.resize()`（宽高为 0 时跳过，不伪造 window resize）。
- **工具栏「AI生成」**打开右侧 SimpleChat 面板，已打开时调用 `focusComposer()` 关闭内部设置抽屉并聚焦输入框（主路径）。BuiltinPromptAI 生成保留为次要能力，**不得**把「AI生成」改成云端回退。
- SimpleChat 皮肤跟随 SimpleMind 当前主题（`--sc-*` / themeCss）；系统提示从知识库 `systemPrompt` + 选中节点 + 思考模型 **自动注入**。`provider === 'chrome-ai'`（Nano 不支持工具）时改用无工具系统提示并在 `composerHint` 提示切换 OpenAI 兼容通道，避免口头谎称改图。
- 云端 `apiBaseUrl` / `apiKey` / `model`（OpenAI 兼容）由 **Chat 右上角 ⚙** 配置并写入 localStorage；宿主设置不再编辑这些字段（`simpleChatConfig` 只传 `systemPrompt` + `temperature`）。与内置 AI 通道分离。
- **Built-in AI（Chrome Prompt API / Gemini Nano）** 由 SimpleChat ⚙ 自带的 Chrome 内置 AI provider 面板提供；Mind **不再**通过 `setHostSettingsSlot` 注入宿主 Nano 卡片（仅挂载时 `setHostSettingsSlot(null)` 一次）。工具栏「AI生成」/ BuiltinPromptAI 仍可用。
- 宿主只注册最小权限工具：`get_selected_node`（按扁平 `getData()` 读取真实激活节点）与 `add_child_nodes`（仅在真实激活节点下写子节点；拒绝右键遗留 `currentNode` 兜底、概要节点、异实例/脱离节点、空或超 20 项、空白 `text`；支持可选 `expectedTargetUid` 校验）。成功返回纯结果对象，**失败一律 throw Error**（上游 `ToolRegistry` 记为 `status: 'error'` 错误工具卡）；插入后核验增量并恢复父节点选中态，避免多轮插入嵌套漂移。`features` 默认 `{ githubLink: false }`。
- 聊天历史 `storageKey` 绑定当前导图 root `uid`（`simplemind-chat-<uid>`），设置命名空间用固定 `settings-storage-key="simplemind-simplechat"`（localStorage 键 `simplemind-simplechat:settings`），跨导图共享 ⚙ 配置和 `rememberKey=false` 会话 Key 而不在 per-map 设置键复制密钥；旧设置仅一次性幂等迁移到共享键。
- 面板首开懒加载；首次挂载后常驻（`<aside v-if="aiPanelMounted" v-show="aiPanelOpen">`），**不得**加随导图/开合变化的 `:key` 或 `v-if="aiPanelOpen"` 卸载元素（否则 `disconnectedCallback` 中止流、丢草稿/会话）。关闭即隐藏外层并同步 `el.open=false`；不用 `aiPanelCloseArmed` 时间窗屏蔽关闭事件。
- **无** Yarn portal / npm `@simplechat/*`。改 SimpleChat 后在兄弟仓库执行 `cd ../SimpleChat && yarn build:min`（默认自动拷贝到本仓库及 SimpleExcalidraw 的 vendor 目录）。
- 聊天右上角 ⚙：Base URL / Key / Model / Provider（含 Chrome 内置 AI）/ 主题 / 工具样式。右侧 AI 面板默认收起，开合状态写入 `localStorage`（`simplemind-ai-panel-open`；无记录/非法值则默认关）。

