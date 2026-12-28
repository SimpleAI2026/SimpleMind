# Spec Delta

## MODIFIED Requirements

### Requirement: 扩展构建与权限
扩展 SHALL 为 Manifest V3，由 `yarn build:extension` 构建并输出到 `dist-extension/`，使用相对资源路径。manifest 的 `permissions` 数组 SHALL 只包含 `storage`；SHALL NOT 为内置 AI 申请 host 权限或额外 API 权限。为使用户在 SimpleChat ⚙ 配置的 OpenAI 兼容接口（含本地服务）能从 `chrome-extension://` 页面跨域请求，`host_permissions` SHALL 限定为 `https://*/*`、`http://localhost/*`、`http://127.0.0.1/*`。扩展描述 SHALL 同时说明内置 Gemini Nano 与 SimpleChat 聊天能力，不再宣称「No API keys」。扩展 SHALL 面向 Chrome 138+，使用默认 MV3 页面 CSP，不加载远程脚本或 eval。

#### Scenario: 构建扩展
- **WHEN** 执行 `yarn build:extension`
- **THEN** `dist-extension/` 包含 `manifest.json`、`background.js` 与应用页面，manifest 的 `permissions` 数组只有 `storage`，且包含约定的三项 `host_permissions`

#### Scenario: 内置 AI 不依赖 host 权限
- **WHEN** 使用 Chrome Built-in AI（`LanguageModel` / Prompt API）调用 `generateText` 或 SimpleChat `chrome-ai` provider
- **THEN** 调用只使用端侧 Prompt API，不因 `host_permissions` 发起第三方云端请求，也不要求配置 API Key

#### Scenario: 扩展内 SimpleChat 云端跨域请求可用
- **WHEN** 在 Chrome 加载 `dist-extension`  unpacked 扩展，并在 Editor 右侧 SimpleChat ⚙ 配置支持 OpenAI 兼容协议的 HTTPS 或本地 `127.0.0.1` 服务
- **THEN** 从扩展页面发出的聊天请求不被浏览器因缺少目标 host 权限而拦截（目标服务自身鉴权或服务端错误除外），聊天与云端工具调用流程可运行

#### Scenario: 扩展描述与脚本来源合规
- **WHEN** 检查 `dist-extension/manifest.json` 与页面资源引用
- **THEN** 描述文案反映「Chrome 内置 AI + SimpleChat 面板」双通道，所有 script 均为包内相对路径资源，无远程脚本地址
