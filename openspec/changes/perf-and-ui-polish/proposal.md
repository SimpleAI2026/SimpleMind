# Proposal

## Why

SimpleMind 已演进为「Home 主页 + Editor 画布 + 右侧 SimpleChat」结构，但当前实现仍按旧单页形态打包与渲染，产生可见的性能与视觉问题：

- **首屏过重**：`src/router/index.js` 静态引入 Home 与 Editor；Home 的 `useAppSettings` 又经 `src/utils.js` 连带引入 `simple-mind-map`、插件与 `card.html`。实测 `yarn build` 入口 `index-*.js` 为 **1,276.67 kB / gzip 385.33 kB**，且入口包含 SimpleChat vendor（`simplechat.min.js` 146 KB / gzip 39.7 KB）。
- **AI 面板交互掉帧风险**：SimpleChat 拖拽宽度时每个 `pointermove` 都触发 `mindMap.resize()` 并额外派发全局 `resize`；面板开合时的 resize 发生在 DOM class 更新之前。
- **资源清理不完整**：`EditorView` 在异步 `onMounted` 末尾才注册 `onUnmounted`，模板进入路径在 `await` 之后会丢失注册上下文；且从未调用 `mindMap.destroy()`，`simple-mind-map` 的 window/body 监听在离开 Editor 后残留。
- **视觉不统一**：`public/app.css` 未定义全局字体栈，Home 原生文本回退到浏览器默认衬线字体；`index.html` `lang=""`；深色画布主题时 Home 已有暗色变量，但 Editor 工具栏/设置/卡片/AI Prompt 浮层仍是固定浅色；`ai-prompt-modal-wrap` 未套用其他 Modal 的 chrome 壳层；存在已移除抽屉/Nano 卡片遗留的死 CSS。
- **Home 视觉与绘制成本**：33 张卡片全部叠加 `backdrop-filter: blur(8px)`；页面不是纵向 flex，内容少时页脚悬在页面中部；卡片缺少 focus/active 状态与 reduced-motion 处理。

现在完成一轮「启动/运行时性能 + 样式系统/HOME/Editor 视觉」收口，避免后续功能继续叠加回归，并建立可验证的构建与样式约束。

## What Changes

- **启动与代码分割**
  - `/map`（EditorView）改为路由级按需加载；Home 首次进入不再加载 `simple-mind-map`、插件、`card.html` 与 SimpleChat vendor。
  - 将 `getThemeList()` 拆到不依赖 `simple-mind-map` 的轻量模块，Home 的主题列表与 CSS 变量只依赖主题数据。
  - SimpleChat vendor 仅在 AI 面板首次打开时加载；编辑器顶部不再静态导入 `src/vendor/simplechat/index.js`（或提供不拉入 runtime 的宽度 helper 边界）。
  - BuiltinPromptAI 的 `libai.js` / `jsonrepair` 保持次要路径，改为按需加载（打开 AI Prompt 或使用扩写时）。
- **编辑器运行时**
  - AI 面板宽度更新即时走 CSS 变量；`mindMap.resize()` 改为 DOM 更新后（`nextTick`/`flush: 'post'` 或 `ResizeObserver`）且按帧/防抖合并；删除无意义的 `window.dispatchEvent(new Event('resize'))`。
  - Editor 卸载清理同步注册在 setup 顶层：flush 保存、移除 document/window 监听、清定时器、调用 `mindMap.destroy()`。
  - 主题切换只触发一次有效布局/主题应用；SimpleChat 的 config 与 theme 更新拆分 watcher，选中节点变化只更新配置，不重复重建主题层。
  - 卡片视图生成前先让 loading 状态绘制，再执行 `getData` + `buildCardHtml`。
- **视觉系统**
  - 全局字体栈、排版与圆角/阴影/动效 token；Home 与 Editor chrome 共用同一套变量；清理死 CSS（`.thinking-item*`、`.builtin-ai-status`、`.ai-side-panel-header/title/body/generate`）。
  - 深色主题跟随：基于主题 `dark` 标记为 Home、Editor chrome、Ant Design Vue（`darkAlgorithm`）与各 Modal 切换暗色 token；不新增独立浅/深色开关。
  - 全局 `:focus-visible` 环、`prefers-reduced-motion`、`html lang` 随语言设置同步；页面基础背景与字体渲染优化。
- **Home 美化**
  - 纵向 flex 布局使页脚沉底；页头/页脚/网格统一间距与最大宽度；主题选择器在暗色主题下文字与下拉对比正确。
  - 卡片减少逐卡 `backdrop-filter` 绘制成本，改用实色/高不透明度表面 + 轻微边框/阴影层级；添加 hover（仅 `hover:hover`）/active/focus 状态、移动端描述行数与间距；模板网格加 `content-visibility: auto` 等离屏优化。
- **Editor 与浮层视觉**
  - 工具栏保持冻结顺序与锚点，仅统一按钮状态、暗色 token、分组分隔和移动端竖轨疏密。
  - 设置 Modal、AI Prompt Modal、卡片 Modal、右键菜单、AI 侧栏与边缘开关统一 chrome 壳层（背景/边框/圆角/阴影/关闭按钮/间距）；右键菜单增加视口边缘避让。
  - 窄屏下 AI 侧栏宽度上限与断点修正，避免覆盖全部画布。

**非目标**：不重排/删减工具栏控件或移动锚点；不新增搜索、筛选、快捷键面板、小地图等新功能；不改模板顺序与数据；不改 AI 通道（仍为 Built-in AI + SimpleChat 既有配置）；不替换 Vue/Ant Design Vue/simple-mind-map；不重写 `card.html` 内部配色引擎。

## Capabilities

### New Capabilities

- `performance/startup-loading`: Home 首屏与 Editor/SimpleChat/次要 AI 模块的加载边界与构建产物约束。
- `performance/editor-runtime`: 编辑器运行时交互性能、面板/画布重排合并与卸载清理。
- `ui/design-system`: 全局字体与设计 token、深色主题跟随、焦点/动效可访问性及 `html lang`。
- `ui/home`: Home 主页布局、页头选择器、模板卡片网格与页脚的视觉和绘制优化。
- `ui/editor-shell`: Editor 工具栏、Modal、AI 侧栏、右键菜单的视觉一致性、响应式与死样式清理。

### Modified Capabilities

无。仓库为首次初始化 OpenSpec，尚无既有 `openspec/specs/` 能力。

## Impact

- 代码：`src/router/index.js`、`src/composables/useAppSettings.js`、新增轻量主题列表模块、`src/utils.js`、`src/components/SimpleChatSidebar.js`、`src/views/EditorView.vue`、`src/views/HomeView.vue`、`src/libai.js`（按需加载）、`public/app.css`、`index.html`。
- 构建：入口 chunk 拆出 Editor/SimpleChat/次要 AI 块；不新增运行时依赖；`vite.config.js` 仅在需要时增加 chunk 命名。
- 测试：更新 `tests/App.spec.js`、`tests/HomeView.spec.js`、`tests/app.css.spec.js` 的 mock/断言，新增懒加载、resize 合并、卸载清理、暗色变量与低动态偏好测试；基线为 19 个测试文件 / 190 条用例全绿。
- 兼容性：设置/导图存储格式与路由不变；Web 与 Chrome 扩展（MV3，Chrome 138+）同时受益；不引入新的浏览器权限或云端依赖。
