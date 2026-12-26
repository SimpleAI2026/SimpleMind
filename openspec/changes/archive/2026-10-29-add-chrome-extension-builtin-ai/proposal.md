# Proposal

## Why

下一迭代主交付物定为 Chrome 扩展（Manifest V3）。当时 AI 走 `src/libai.js` 的 OpenAI 兼容 `/chat/completions`，设置需要填写 API / Secret / Model；扩展场景下密钥配置重、隐私敏感。用户确认接入浏览器内置 AI（Prompt API / 端侧 Gemini Nano），并且不保留云端 Key，请求模块全部去掉。

## What Changes

- 抽象传输层 `generateText(prompt) → string`，唯一实现为 `BuiltinPromptAI`（`LanguageModel`）；继续复用 `buildPrompt` / `extractIdeas`。
- 删除 `requestCompletions` / endpoint / Bearer Key 以及 Settings 中 API / Secret / Model 表单项；Web 与扩展统一只走内置 AI。
- 新增 MV3 扩展壳，构建输出 `dist-extension/`（`yarn build:extension`），权限尽量只有 `storage`；扩展内设置优先 `chrome.storage.local`。
- 扩展主入口：点击工具栏图标在 **Chrome 主窗口标签页** 打开全页 Home / Editor，编辑器 **右侧为内置 AI 面板**；不再以「整站塞进 Side Panel」为主入口（按反馈调整）。
- Nano 能力不足时缩小规模或明确失败提示，禁止云端 Key 回退。
- 扩展需 Chrome 138+。

## Capabilities

### New Capabilities

- `chrome-extension`: MV3 扩展构建、主标签页入口与扩展存储。
- `builtin-ai`: 内置 AI 生成通道、可用性状态与禁止云端回退。

### Modified Capabilities

## Impact

- 代码：`src/ai/*`、`src/libai.js`、`src/storage.js`、`extension/`、`vite.extension.config.js`、设置 UI、i18n、README / AGENTS。
- 状态：已完成（P0–P1）。P2「右键选中网页文本发送到 SimpleMind」划词导入未确认、未做；P3 Chrome Web Store 上架材料与隐私说明未在本计划中记录为完成。
- 后续变化（非本计划内容）：Editor 右侧 AI 面板后来改为嵌入 SimpleChat，云端配置改由 Chat ⚙ 管理；本归档保留计划当时「不保留云端 Key」的原始表述。当前行为以 `openspec/specs/chrome-extension/spec.md`、`openspec/specs/builtin-ai/spec.md` 与 `openspec/specs/simplechat-panel/spec.md` 为准。
- 历史资料：本目录 `design.md` 是原 `plan/chrome-extension-builtin-ai.md` 的逐字副本。
