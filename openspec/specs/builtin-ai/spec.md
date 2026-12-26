# builtin-ai Specification

## Purpose

定义 SimpleMind 宿主自身的 AI 生成通道：`generateText` 只走 Chrome Built-in AI。右侧 SimpleChat 面板的云端配置属于另一条通道，见 `openspec/specs/simplechat-panel/spec.md`。依据当前 `src/ai/generateText.js`、`src/ai/BuiltinPromptAI.js` 与 `AGENTS.md`。

## Requirements

### Requirement: generateText 只走内置 AI
宿主的文本生成传输层 SHALL 为 `generateText(prompt) → string`，其实现 SHALL 仅为 `BuiltinPromptAI`（Chrome Prompt API / `LanguageModel` / 端侧 Gemini Nano）。`generateText` SHALL NOT 调用云端 Chat Completions，SHALL NOT 要求用户为该通道配置 API Key / Endpoint / 云端模型名。Prompt 构建与结果解析 SHALL 继续复用 `buildPrompt` / `extractIdeas`。

#### Scenario: 调用 generateText
- **WHEN** 宿主通过 `generateText` 生成文本
- **THEN** 请求由 `BuiltinPromptAI` 经 `LanguageModel` 完成，不发起云端请求

### Requirement: 内置 AI 不可用时不回退云端
内置模型不可用、能力不足或输出失败时，系统 SHALL 缩小生成规模（降低数量 / 只生成一层）或给出明确失败提示，SHALL NOT 把 `generateText` 或 BuiltinPromptAI 改为云端 Key 回退。

#### Scenario: 模型不可用
- **WHEN** `LanguageModel` 不存在或其可用性为 unavailable
- **THEN** 界面提示不可用或建议缩小规模，不切换到第三方云端接口

### Requirement: 内置 AI 为次要生成能力
BuiltinPromptAI 生成 SHALL 保留为次要能力；工具栏「AI生成」的主路径是打开 / 聚焦右侧 SimpleChat 面板。

#### Scenario: 点击工具栏 AI生成
- **WHEN** 用户点击工具栏「AI生成」
- **THEN** 打开或聚焦右侧 SimpleChat 面板，而不是直接发起云端生成
