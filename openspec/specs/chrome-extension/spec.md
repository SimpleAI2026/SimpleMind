# chrome-extension Specification

## Purpose

定义 SimpleMind 作为 Chrome 扩展（Manifest V3）的构建产物、入口方式、路由与存储。依据当前 `extension/manifest.json`、`extension/background.js`、`vite.extension.config.js`、`src/router/history.js`、`src/storage.js` 与 `AGENTS.md`。

## Requirements

### Requirement: 扩展构建与权限
扩展 SHALL 为 Manifest V3，由 `yarn build:extension` 构建并输出到 `dist-extension/`，使用相对资源路径。扩展权限 SHALL 只包含 `storage`，SHALL NOT 为内置 AI 申请 host 权限。扩展 SHALL 面向 Chrome 138+。

#### Scenario: 构建扩展
- **WHEN** 执行 `yarn build:extension`
- **THEN** `dist-extension/` 包含 `manifest.json`、`background.js` 与应用页面，manifest 权限只有 `storage`

### Requirement: 主标签页入口
点击扩展工具栏图标 SHALL 在 Chrome 主窗口标签页打开全页 Home / Editor；若已有扩展页面标签，SHALL 聚焦该标签而不是重复新建。扩展 SHALL NOT 以把整站放进 Side Panel 作为主入口。编辑器右侧 SHALL 为 AI 面板。

#### Scenario: 首次点击图标
- **WHEN** 用户点击扩展图标且没有已打开的扩展页面
- **THEN** 新建一个主窗口标签页加载 `index.html`

#### Scenario: 已有扩展页面
- **WHEN** 用户点击扩展图标且扩展页面已在某个标签中打开
- **THEN** 该标签被激活并尽量聚焦其窗口

### Requirement: 扩展路由与存储
扩展内路由 SHALL 使用 Hash 路由。扩展内设置与导图数据 SHALL 优先使用 `chrome.storage.local`；Web 版 SHALL 使用 `sessionStorage`。

#### Scenario: 扩展内进入 Editor
- **WHEN** 用户在扩展页面从 Home 进入 Editor
- **THEN** 路由以 Hash 形式切换，不依赖服务器回退
