# Tasks

## 1. 停靠工具栏紧凑居中 CSS 与单元断言

- [x] 1.1 修改 `public/app.css` `@media (min-width: 960px)` 内的 `.app-shell.ai-panel-open .toolbar`（改为 `width: max-content`、保留居中 `left`、新增 `max-width: calc(100vw - var(--ai-panel-effective-width) - var(--space-4) * 2)` 与 `box-sizing: border-box`，移除固定画布宽 `width`）与 `.toolbar-inner`（改为 `width: max-content`，保留 `max-width: 100%`、`box-sizing: border-box`、`overflow-x: auto`）；同步在 `AGENTS.md`「UI 约束」补充停靠态工具栏紧凑包裹按钮组并在可见画布居中的规则
- [x] 1.2 更新 `tests/app.css.spec.js` AI 侧栏样式用例：用 `mediaBlock(css, '@media (min-width: 960px)')` 断言 `.app-shell.ai-panel-open .toolbar` 为 `width: max-content` 且不含旧的 `width: calc(100vw - var(--ai-panel-effective-width)`、含对应 `max-width` 上限，`.toolbar-inner` 为 `width: max-content` + `max-width: 100%` + `overflow-x: auto`；运行 `yarn vitest run tests/app.css.spec.js tests/App.spec.js` 全部通过（含冻结按钮顺序断言）

## 2. 构建与真实浏览器几何验收

- [x] 2.1 运行 `yarn build` 和 `yarn build:extension` 通过；用 Playwright + 本机 Chrome 对生产 `dist` 做真实几何测量（脚本/截图均放 `/tmp` 并在结束后清理与关闭进程）：①1440×900、面板 400px 时 `.toolbar` 与 `.toolbar-inner` 中心均在可见画布中心 520px（±2px），外框宽与首尾按钮跨度之差 `< 40px`，外框右边缘在面板左边缘左侧，保存修复后截图并核对视觉居中；②1000×900、面板偏好 720px（有效面板 640px、可见画布 360px）时外框宽 ≤329px、中心在 x=180（±2px）、不越面板左边缘，滚动 `.toolbar-inner` 到底后末尾「AI生成」按钮进入外框可见矩形且按钮 title 顺序符合冻结序列；③关闭 AI 面板后中心回到视口 50% 且外框仍紧凑；④390×844 视口打开面板时工具栏保持左上竖排（`flex-direction: column`）且 `document.documentElement.scrollWidth <= window.innerWidth`；全程 console/page error 为 0

## Workflow follow-up

- 全部任务完成后运行 `openspec validate fix-docked-toolbar-width --strict`，执行 `openspec archive fix-docked-toolbar-width`（delta 仅新增独立 Requirement，不与其他未归档 MODIFIED 冲突），归档后检查主 `openspec/specs/editor-toolbar/spec.md` 与 `openspec list`，并清理 `/tmp` 临时文件。
