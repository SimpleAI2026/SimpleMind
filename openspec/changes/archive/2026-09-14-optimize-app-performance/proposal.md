# Proposal

## Why

SimpleMind 是浏览器端 SPA，规划时没有性能基线。读代码发现的风险包括：每次 `data_change` 同步整图写入 `sessionStorage`、简单/详细模式整树深拷贝并 `view.reset`、导出插件全部打进入口包、AI 完成后主线程处理大 JSON 并在 Loading 中展示完整 Prompt、卡片模板内嵌示例数据、PDF worker 走 jsDelivr CDN、触摸监听绑在 `window` 上、全部示例模板进入模块图。

## What Changes

- P0：`data_change` 保存 debounce 400 ms + 相同 JSON 跳过写入 + 隐藏/卸载时 flush；模式切换去掉二次深拷贝与 `view.reset`，优先 `updateData`；导出/导入插件动态 `import()`；Loading 不再塞 Prompt 全文，`console.log` 走 DEV 门控。
- P1：卡片模板去内嵌数据并 compact stringify；PDF 本地 worker + 累计 ≥ 20k 字符提前 break；TouchEvent 监听绑到 `mindMap.el` 且 `{ passive: true }`；主题 `setThemeConfig` debounce 120 ms，`structuredClone` 复制。
- P2：模板改 `import.meta.glob` 按需加载并删除死文件 `bayesian-thinking1..json`；`#mindMapContainer` 改为 `100vh`；抽屉内容 `v-if="drawerOpen"` 按需渲染。
- 结果：入口 `index-*.js` 从 1832.11 KB / gzip 604.05 KB 降到 1130.45 KB / gzip 342.86 KB；`yarn test` 128 条全绿。

## Capabilities

### New Capabilities

- `performance/runtime-baseline`: 已落地且后续不得回退的保存、代码分割、资源加载与布局性能约束。

### Modified Capabilities

## Impact

- 代码：`src/App.vue`（后拆为 `src/views/EditorView.vue`）、`src/storage.js`、`src/utils.js`、`src/libai.js`、`src/parser.js`、`src/plugins/TouchEvent.js`、`src/const.js`、`public/app.css`。
- 未做 / 推迟：卡片 iframe 内虚拟滚动；`jsonrepair` / AI 解析进 Worker；降低 `max_tokens`；超配额改 IndexedDB；移出 `public/math*.html` + `amc801.html`；Lighthouse TBT / 真机 Performance 基线。
- 历史资料：本目录 `design.md` 是原 `plan/performance-analysis.md` 的逐字副本。当前行为以 `openspec/specs/performance/runtime-baseline/spec.md` 为准。
