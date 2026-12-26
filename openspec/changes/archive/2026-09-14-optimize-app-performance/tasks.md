# Tasks

## 1. P0

- [x] 1.1 `data_change` 保存 debounce 400 ms，相同 JSON 跳过 `setItem`，`visibilitychange=hidden` / `pagehide` / 卸载时 flush。
- [x] 1.2 简单/详细模式切换：抽出 `combineText`，去掉二次深拷贝，优先 `updateData`，不再 `view.reset`。
- [x] 1.3 导出/导入插件与 PDF/XMind/Markdown 解析器动态加载。
- [x] 1.4 Loading 只展示 `pleaseWait`（宽 480）；生产路径大 `console.log` 走 DEV 门控。

## 2. P1

- [x] 2.1 卡片模板去内嵌数据（27.6 KB → 7.6 KB），compact stringify，`buildCardHtml`。
- **未完成（推迟 / 可选，未做）**：2.2 （推迟）卡片 iframe 内虚拟滚动。
- [x] 2.3 PDF 本地 worker；累计 ≥ 20k 字符提前 break。
- [x] 2.4 TouchEvent 监听绑到 `mindMap.el`，全部 `{ passive: true }`。
- [x] 2.5 主题颜色 `setThemeConfig` debounce 120 ms；`structuredClone` + JSON 回落。

## 3. P2

- [x] 3.1 模板 `import.meta.glob` 按需加载；删除 `bayesian-thinking1..json`。
- [x] 3.2 `#mindMapContainer` `min-height/height: 100vh`；抽屉内容 `v-if="drawerOpen"`。

## 4. 推迟项

- **未完成（推迟 / 可选，未做）**：4.1 `jsonrepair` / AI 解析进 Worker。
- **未完成（推迟 / 可选，未做）**：4.2 超配额改 IndexedDB（可选）。
- **未完成（推迟 / 可选，未做）**：4.3 移出 `public/math*.html` + `amc801.html`（未证实无外链）。
- **未完成（推迟 / 可选，未做）**：4.4 Lighthouse TBT / 真机 Performance 测量。
- [x] 4.5 迁移原计划到本归档，当前行为由 `openspec/specs/performance/runtime-baseline/spec.md` 描述。
