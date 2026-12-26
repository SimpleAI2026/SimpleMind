# Spec Delta

## ADDED Requirements

### Requirement: 扩展主标签页入口
Chrome 扩展 SHALL 为 Manifest V3，构建产物 SHALL 输出到 `dist-extension/`。点击扩展工具栏图标 SHALL 在 Chrome 主窗口标签页打开（或聚焦已有）全页应用；SHALL NOT 以把整站放进 Side Panel 作为主入口。扩展 SHALL 面向 Chrome 138+，权限 SHALL 尽量只包含 `storage`。

#### Scenario: 点击扩展图标
- **WHEN** 用户点击扩展工具栏图标
- **THEN** 在主窗口标签页打开 SimpleMind 全页 Home / Editor

### Requirement: 扩展存储
扩展内设置与导图数据 SHALL 优先使用 `chrome.storage.local`；Web 版 SHALL 继续可用 `sessionStorage`。

#### Scenario: 扩展中保存设置
- **WHEN** 用户在扩展页面修改设置
- **THEN** 设置写入 `chrome.storage.local`
