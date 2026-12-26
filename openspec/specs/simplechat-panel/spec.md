# simplechat-panel Specification

## Purpose

定义 Editor 右侧 AI 面板中嵌入的 SimpleChat 聊天面板：来源、布局、宽度、主题、系统提示、云端配置归属、工具权限、历史存储与默认开合。依据当前 `src/components/SimpleChatSidebar.js`、`src/views/EditorView.vue`、`src/ai/simpleChatTools.js`、`src/vendor/simplechat/` 与 `AGENTS.md` 的 SimpleChat 章节。

## Requirements

### Requirement: 右侧面板嵌入本地 SimpleChat
Editor 右侧 AI 面板 SHALL 嵌入本地 `src/components/SimpleChatSidebar.js`，它包装 `<simple-chat>` 并使用 `layout="panel"`，用于多轮聊天与工具调用。Web Component 与宽度工具 SHALL 来自 vendored ESM `src/vendor/simplechat/simplechat.min.js`。项目 SHALL NOT 使用 Yarn portal 或 npm `@simplechat/*`；SimpleChat 变更 SHALL 在兄弟仓库执行 `cd ../SimpleChat && yarn build:min` 同步。

#### Scenario: 打开右侧 AI 面板
- **WHEN** 用户打开 Editor 右侧 AI 面板
- **THEN** 面板内渲染 `layout="panel"` 的 `<simple-chat>`

### Requirement: 面板宽度可拖动
右侧聊天面板宽度 SHALL 可通过左缘 resize handle 拖动，范围 320–720px，并与 SimpleChat `--sc-width`、localStorage `simplechat:sidebar-width` 和宿主 `--ai-panel-width` 保持同步。

#### Scenario: 拖动后刷新
- **WHEN** 用户拖动面板宽度后刷新页面
- **THEN** 面板按 `simplechat:sidebar-width` 中保存的宽度恢复

### Requirement: 面板默认收起并记忆开合
右侧 AI 面板 SHALL 默认收起。开合状态 SHALL 写入 localStorage `simplemind-ai-panel-open`；没有记录或值非法时 SHALL 视为关闭。面板关闭时 SHALL 显示边缘展开按钮。

#### Scenario: 首次访问
- **WHEN** 用户首次进入 Editor 且没有 `simplemind-ai-panel-open` 记录
- **THEN** 右侧 AI 面板处于收起状态

### Requirement: 主题与系统提示自动注入
SimpleChat 皮肤 SHALL 跟随 SimpleMind 当前主题（`--sc-*` / themeCss）。系统提示 SHALL 由知识库 `systemPrompt`、当前选中节点与思考模型自动注入；宿主传给 SimpleChat 的配置 SHALL 只包含自动系统提示与 temperature。

#### Scenario: 切换选中节点
- **WHEN** 用户在脑图中选中另一个节点
- **THEN** 注入 SimpleChat 的系统提示包含新选中节点的信息

### Requirement: 云端配置归 Chat 设置所有
云端 `apiBaseUrl` / `apiKey` / `model`（OpenAI 兼容）SHALL 由 Chat 右上角 ⚙ 配置并写入 localStorage；宿主设置 SHALL NOT 再编辑这些字段，只可一次性迁移旧宿主值。该云端通道与内置 AI 通道相互分离。Built-in AI（Chrome Prompt API / Gemini Nano）SHALL 由 SimpleChat ⚙ 自带的 Chrome 内置 AI provider 面板提供；宿主 SHALL NOT 通过 `setHostSettingsSlot` 注入宿主 Nano 卡片。Chat ⚙ 还提供 Provider、主题与工具样式设置。

#### Scenario: 配置云端模型
- **WHEN** 用户在 Chat 右上角 ⚙ 中填写 Base URL、Key 与 Model
- **THEN** 配置保存在 SimpleChat 的 localStorage 中，宿主设置面板不出现这些输入项

### Requirement: 最小权限宿主工具
宿主 SHALL 只向 SimpleChat 注册 `get_selected_node`（读取选中节点）与 `add_child_nodes`（在选中节点下写入子节点）两个工具。

#### Scenario: 聊天调用工具
- **WHEN** SimpleChat 请求宿主工具列表
- **THEN** 只有 `get_selected_node` 与 `add_child_nodes`

### Requirement: 聊天历史按导图隔离
聊天历史的 `storageKey` SHALL 绑定当前导图根节点 `uid`，格式为 `simplemind-chat-<uid>`；没有 uid 时 SHALL 使用 `simplemind-chat-default`。

#### Scenario: 打开不同导图
- **WHEN** 用户打开根节点 uid 不同的导图
- **THEN** 聊天面板使用对应的 `simplemind-chat-<uid>` 历史
