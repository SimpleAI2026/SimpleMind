# Spec Delta

## MODIFIED Requirements

### Requirement: 内置 AI 为次要生成能力
BuiltinPromptAI 生成 SHALL 保留为次要能力；工具栏「AI生成」的主路径是打开 / 聚焦右侧 SimpleChat 面板。当面板已打开时，点击「AI生成」SHALL 调用面板输入框聚焦能力（必要时关闭 SimpleChat 内部设置抽屉）并将焦点放入聊天输入框，SHALL NOT 重跑宿主 `setConfig`、清空草稿、重建聊天组件或切换到其他生成通道。

#### Scenario: 点击工具栏 AI生成
- **WHEN** 用户点击工具栏「AI生成」
- **THEN** 打开或聚焦右侧 SimpleChat 面板，而不是直接发起云端生成

#### Scenario: 面板已打开且设置抽屉遮挡输入框
- **WHEN** SimpleChat 面板已打开、内部 ⚙ 设置抽屉正打开覆盖输入区，用户在聊天输入框已有未发送草稿时点击工具栏「AI生成」
- **THEN** 设置抽屉关闭、焦点落在可见输入框上，已有草稿与当前会话保持不变，面板组件实例不被重建
