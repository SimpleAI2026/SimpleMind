# Spec Delta

## ADDED Requirements

### Requirement: AI 与外观设置分键持久化
SimpleMind SHALL 继续传入固定 `settings-storage-key="simplemind-simplechat"`，使 AI 配置持久化到 localStorage `simplemind-simplechat:ai-settings`，外观 `themeId`/`toolStyle` 持久化到 `simplemind-simplechat:settings`，且 SHALL NOT 使用上游全局默认键 `simplechat:global-ai-settings` 或按导图 `settings` 键保存共享配置。跨导图共享的 `rememberKey=false` 会话 Key SHALL 仅保留在页面内存而不写入 localStorage。

#### Scenario: 持久化 Key 只写入共享 AI 设置键
- **WHEN** 用户在 Chat ⚙ 填写 Base URL、Model、Provider 与 API Key 并勾选 `rememberKey=true` 保存
- **THEN** 该 API Key 写入 `simplemind-simplechat:ai-settings`，且不写入 `simplechat:global-ai-settings`、不为 `simplemind-chat-*` 历史键创建含该 Key 的设置副本

#### Scenario: 外观设置保存不覆盖 AI 设置
- **WHEN** 已保存云端 AI 配置后用户在 Chat ⚙ 切换主题或修改工具样式并保存
- **THEN** `simplemind-simplechat:settings` 保存更新后的 `themeId`/`toolStyle`，`simplemind-simplechat:ai-settings` 中的 Base URL、Model 与已记住 API Key 保持不变

#### Scenario: 不记住 Key 跨导图仅驻留内存
- **WHEN** 用户保存 `rememberKey=false` 的非空 API Key 后切换导图 `storage-key`（`settings-storage-key` 不变）
- **THEN** 新导图仍解析到同一会话 API Key，localStorage 中不含该 Key 的持久化副本

### Requirement: 跨版本聊天设置幂等迁移
在 `<simple-chat>` 首次挂载前，宿主 SHALL 幂等准备 `simplemind-simplechat:ai-settings`：目标键已存在或本次 AI 迁移已完成时 SHALL NOT 覆盖；否则依次从旧共享 `simplemind-simplechat:settings`、旧 `simplechat:settings`、非空 `simplemind-chat-*:settings` 候选或 legacy 宿主 `chat*` 配置挑选有效值迁移，只有 `rememberKey=true` 时写入 `apiKey`，迁移来源中的 `themeId`/`toolStyle` SHALL 在不覆盖已有外观字段的前提下保留到共享 `:settings`，且 SHALL NOT 删除来源旧键。

#### Scenario: 已完成旧迁移的用户升级到新版
- **WHEN** localStorage 已有 `simplemind-simplechat-settings-migrated='1'` 和含 AI 配置的 `simplemind-simplechat:settings`，但尚无 `simplemind-simplechat:ai-settings`
- **THEN** 首次挂载前把该 `:settings` 中的 AI 字段迁入 `simplemind-simplechat:ai-settings`，且 `rememberKey=false` 时来源 `apiKey` 不写入新键

#### Scenario: 已存在的共享 AI 设置不被覆盖或复活
- **WHEN** `simplemind-simplechat:ai-settings` 已存在（或 AI 迁移完成标记已写入），即使旧 `:settings` 或 legacy 宿主值仍不同
- **THEN** 保持现有 `simplemind-simplechat:ai-settings` 不变，用户清空 AI 设置后也不会从旧键自动恢复旧 Key

#### Scenario: 迁移保留外观字段且不污染来源键
- **WHEN** 从 `simplemind-chat-map-b:settings` 迁移含 `rememberKey=true`、`apiKey`、`themeId` 与 `toolStyle` 的记录
- **THEN** AI 字段写入共享 `:ai-settings`、外观字段保留到共享 `:settings`（已有外观字段优先），原 `simplemind-chat-map-b:settings` 内容不被改写

### Requirement: 停止中状态文案本地化
宿主传给 SimpleChat 的 `labels` SHALL 包含 `stopping` 字段，中文环境为「停止中…」，英文环境为「Stopping…」，与 `stop` 标签一样随界面语言切换更新。

#### Scenario: 英文界面停止阶段按钮文案
- **WHEN** 界面语言为 `en-US` 且 SimpleChat 进入停止中状态
- **THEN** 宿主传入的 `labels.stopping` 为英文 `Stopping…` 而非中文默认文案

### Requirement: 消息时间戳与日期分隔线默认展示及开关
SimpleMind 嵌入的 SimpleChat 在默认内置模式下 SHALL 为用户与助手消息常显本地 `HH:mm` 时间戳（`title` 含完整时间）并按本地日历日显示 `.sc-date-divider` 分隔线；宿主默认 `features`（`{ githubLink: false }`）SHALL NOT 关闭 `messageTime`，同时 SHALL 支持通过 `SimpleChatSidebar` 的 `features.messageTime` 关闭或恢复时间戳与分隔线且不重建引擎或清空已渲染消息。

#### Scenario: 一轮对话后显示消息时间与当天分隔线
- **WHEN** 用户在 SimpleMind 右侧面板完成同一本地日历日的一轮用户消息与助手回复
- **THEN** 用户与助手消息内均出现匹配 `HH:mm` 且 `title` 非空的 `.sc-msg-time`，消息列表恰好有 1 个 `.sc-date-divider`，颜色变量继承宿主 `--sc-muted` / `--sc-border`

#### Scenario: messageTime 透传开关不重建引擎
- **WHEN** 宿主将传给 `SimpleChatSidebar` 的 `features.messageTime` 设为 `false` 后再恢复为 `true`
- **THEN** 关闭时所有 `.sc-msg-time` 与 `.sc-date-divider` 计算样式 `display` 为 `'none'` 且 DOM 节点仍存在，恢复后计算样式 `display` 不再为 `'none'`，引擎实例与消息文本保持不变
