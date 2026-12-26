# Spec Delta

## ADDED Requirements

### Requirement: 内置 AI 唯一生成通道
按本计划落地时，AI 生成 SHALL 只走 Chrome Built-in AI（Prompt API / `LanguageModel`）。传输层 SHALL 抽象为 `generateText(prompt) → string`，实现 SHALL 仅为 `BuiltinPromptAI`，并继续复用 `buildPrompt` / `extractIdeas`。应用 SHALL NOT 要求用户配置 API Key / Endpoint / 云端模型名，SHALL NOT 提供云端 Chat Completions 回退。

#### Scenario: 生成子节点
- **WHEN** 用户触发内置 AI 生成
- **THEN** 请求由 `BuiltinPromptAI` 通过 `LanguageModel` 完成，不调用云端 `/chat/completions`

### Requirement: 内置模型能力不足
Nano 输出不足或失败时，系统 SHALL 缩小生成规模或给出明确失败提示，SHALL NOT 接入第三方云端 Key。

#### Scenario: 模型不可用
- **WHEN** `LanguageModel` 不可用或生成失败
- **THEN** 界面提示原因或建议缩小规模，不切换到云端接口
