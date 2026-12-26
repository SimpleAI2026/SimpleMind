# Design

## Context

动机与范围见 `proposal.md`；行为契约见各 capability 的 `spec.md`。本文件记录当前实现事实、基线与技术取舍。

### 当前基线（本仓库实测）

| 项 | 数值 / 事实 |
| --- | --- |
| 生产构建入口 | `index-DtTAYShN.js` **1,276.67 kB / gzip 385.33 kB**（`yarn build`，2026-12-26） |
| 扩展构建 | `yarn build:extension` 成功，入口同为单一大 chunk |
| SimpleChat vendor | `src/vendor/simplechat/simplechat.min.js` **146,050 B / gzip 39,691 B**，被打进入口（产物含 `sc-builtin-ai-status`） |
| 模板 chunk | 模板 JSON 已按 `import.meta.glob` 拆成独立小块，首屏不加载 |
| 测试基线 | 19 个测试文件 / **190** 条用例全部通过；覆盖率阈值 lines/statements/functions 95%、branches 90% |
| 依赖 | Vue 3.5、Vite 7、Ant Design Vue 4、simple-mind-map 0.14.0-fix.1、vue-router 4；无新增运行时依赖 |

### 已定位问题（源码证据）

**启动/加载链**

1. `src/router/index.js:2-3` 静态导入 `HomeView` 与 `EditorView`，入口必然包含 Editor 与 `simple-mind-map`。
2. `src/composables/useAppSettings.js:3` 从 `src/utils.js` 导入 `getThemeList`；`src/utils.js:4-17` 顶层导入 `simple-mind-map`、`TouchEvent`、`Drag`、`MindMapLayoutPro`、`Themes`、`card.html?raw`。即使路由拆分，Home 仍会被 `utils.js` 拖入编辑器引擎。
3. `src/components/SimpleChatSidebar.js:13` 顶层导入 vendor；`src/views/EditorView.vue:399-400` 静态导入该组件与 `src/vendor/simplechat/index.js`（该文件 re-export 自 `simplechat.min.js`）。AI 面板默认关闭且 `v-if="aiPanelOpen"`，但 vendor 仍进入入口。
4. `src/views/EditorView.vue:398` 静态导入 `src/libai.js`，后者导入 `jsonrepair`（`lib/esm/regular/jsonrepair.js` 约 23 KB / gzip 5.6 KB），仅在次要内置 AI 流程使用。

**运行时**

5. **面板拖拽逐事件重绘**：SimpleChat vendor 在拖拽时每个 `pointermove` 触发 `applyPanelWidth(..., { emit: true })` → `sc-resize`；`EditorView.vue:544` `onChatPanelResize` → `applyAiPanelWidth`（`:513`）→ `mindMapRef.resize()`（触发整图 `render()`，见 `simple-mind-map/index.js:325-341`）并在 `:522` 派发 `window.dispatchEvent(new Event('resize'))`。源码与依赖中没有任何 `window.addEventListener('resize')`（SimpleChat / simple-mind-map / src 均无），该派发为纯开销。SimpleChat 在 `pointerup` 还会再发一次最终宽度事件。
6. **开合时机错误**：`watch(aiPanelOpen, ...)`（`:1240`）默认 `flush: 'pre'`，回调中的 `applyAiPanelWidth` 在 DOM 添加 `.with-ai-panel` 前调用 `mindMap.resize()`，量到的是旧容器宽度。
7. **卸载清理丢失 + 引擎未销毁**：`onMounted(async () => { ... })`（`:1247`）内部在 `await loadExampleTemplate(...)`（`:1267`、`:1285`）之后才调用 `onUnmounted`（`:1373`）。Vue 3 在异步 hook 返回 Promise 后重置 `currentInstance`，模板进入路径会警告且不注册卸载钩子；并且即使注册，也从未调用 `mindMap.destroy()`。`simple-mind-map` 的 `Event` 会绑定 `window` 的 `mousemove/mouseup/keyup` 与 `document.body` 的 `mousedown/click`，仅 `destroy()` 解绑（`node_modules/simple-mind-map/src/core/event/Event.js:50-78`）。
8. **主题双次渲染**：Editor 的 theme 分支先 `setTheme(theme)`，随后回写 `settings.backgroundColor/lineColor/lineWidth`；这会再次触发同一 watcher，在 120 ms 后调用 `setThemeConfig(...)`，造成第二次整图应用。
9. **聊天主题过度重建**：`SimpleChatSidebar` 的单一 watcher 同时监听 config（含 `systemPrompt`，随选中节点变化）与 theme/themeCss；每次节点切换都执行 `setConfig` + `setTheme` + `applyThemeCss`，后两者都会 `rebuildThemeLayers()`。
10. **卡片 loading 不可见**：`showCardModal` 在同一同步 tick 内设置 `isCardLoading=true`、执行 `getData(true)` + `buildCardHtml`、再在 `finally` 置回 `false`，加载指示几乎无法绘制。

**视觉与样式**

11. `public/app.css:19-21` 的 `body` 只有 `margin: 0`，无全局字体栈；`HomeView.vue` scoped 样式也无 `font-family`，Home 原生文本回退浏览器默认衬线字体；`index.html:2` `lang=""`。
12. `public/app.css:1-17` 的 chrome 变量为固定浅色；Home 已按 `target.dark` 生成暗色变量（`useAppSettings.js`），但 Editor 的工具栏、设置/AI Prompt/卡片 Modal、右键菜单仍固定浅色；两个 `a-config-provider` 只传 `colorPrimary` 与 `borderRadius`，未传暗色 algorithm 与字体 token。Ant Modal/Select 下拉默认 teleport 到 `body`，仅给 `.app-shell` 设置变量无法覆盖浮层。
13. 主题选项内联样式 `color: item.dark ? '#ffffff' : 'inherit'`（Home 与 Editor 各一处）：暗色 chrome 下浅色主题预览选项会继承浅色文字，造成浅底浅字不可读。
14. `public/app.css` 存在已无引用的规则：`.thinking-item*`（205-217、345-362）、`.builtin-ai-status`（561 附近）、`.ai-side-panel-header/title/body/generate`（694-723）；`.ai-prompt-modal-wrap`（385-403）只覆盖 header/body padding，没有与其他 Modal 一致的壳层。
15. Home（`HomeView.vue:198-355`）：`.home-shell` 非 flex 列布局，内容少时页脚悬空；33 张卡片每张 `backdrop-filter: blur(8px)`（272-273）；无 `content-visibility`；无 hover 能力查询、active、focus-visible 与 reduced-motion；`.home-card` 为 `button` 未继承字体；移动端描述仍 3 行。
16. `persist()` 在 Home 的 `watch` 中直接写存储，主题切换时也回写 `backgroundColor/lineColor/lineWidth/themeRootFillColor`，但 settings 初始默认值与主题默认值不一致（仍沿用 plan 记录的历史问题）；`useAppSettings` 主题解析逻辑与 Editor 的 `simpleChatThemeStyle` 重复。

### 约束

- `AGENTS.md` 与 `openspec/specs/editor-toolbar/spec.md`（原 `plan/ui-polish.md` §0 已归档于 `openspec/changes/archive/2026-09-14-polish-ui-spacing-and-chrome/design.md`）：工具栏顺序冻结 `[返回主页][- 100% +][<][>][+][🗑][↓][⇅][▦][⚙][AI生成]`，锚点桌面顶中、移动端左上竖排，禁止重排/删除/折叠/搬家；允许改 gap/padding/分隔线/颜色/圆角/状态。
- 主页规范：`/ ` Home、`/map` Editor；Home 首卡永远「创建」；主题来源只能是设置同一套主题；Editor 不提供「设置思考模版」。
- AI 只走 Built-in AI（Chrome Prompt API）与 SimpleChat 现有通道（云端配置在 Chat ⚙ 内）；不引入云端回退或 Key 配置。
- 不回退已有性能布局：`#mindMapContainer` `100vh`、`scheduleMindMapSave` 400 ms debounce + flush、导出/PDF/XMind 动态加载、PDF 本地 worker 与提前 break、模板 glob 按需、抽屉等按需渲染。
- SimpleChat 为 vendored ESM（`src/vendor/simplechat/simplechat.min.js`），修改需回兄弟仓库 `../SimpleChat` 构建同步；本变更不改 vendor 内容。

## Goals / Non-Goals

**Goals:**

- Home 首屏入口不再包含编辑器引擎、插件、卡片模板与 SimpleChat 运行时；Editor/SimpleChat/次要 AI 模块按需加载，构建产物可验证。
- 消除面板拖拽/开合、主题切换、节点选择路径上的无效重排与重复整图渲染；离开 Editor 无监听/实例泄漏。
- 建立统一字体、设计 token 与深色 chrome 跟随，不新增开关；三类 Modal/右键菜单/侧栏风格一致。
- Home 视觉层级、交互状态、移动端与绘制成本优化；清理死 CSS；保留全部既有功能与测试选择器。
- 全部既有测试通过并补充针对性测试，覆盖率不低于现有阈值。

**Non-Goals:**

- 不重排、删减、合并或移动任何工具栏控件/锚点；不改右键菜单项集合与顺序。
- 不新增功能（模板搜索/筛选/收藏、快捷键面板、小地图、属性面板、新主题选择器、独立暗色开关）。
- 不改模板 JSON 内容、顺序、数量或 `thinkingModels` 结构；不改 AI prompt 规则与模型参数。
- 不重写 `simple-mind-map`、不替换 Vue/Ant Design Vue/vendor、不改 `card.html` 内部配色引擎与 iframe 文档（仅 Modal 外壳跟随 chrome）。
- 不改存储 key/格式、路由路径、Chrome 权限或扩展入口形态。
- 不把 `public/math*.html` 等静态页移出发布物（前序计划已明确未证实无外链）。

## Decisions

### D1. 编辑器路由按需加载 + 主题数据轻量化

- `src/router/index.js` 的 Editor 路由改为 `component: () => import('../views/EditorView.vue')`；Home 保持同步导入以免首屏多一次往返（Home 自身仅依赖 Ant 选择器/按钮与主题数据）。Vite 会把 Editor 及其独占依赖打成按需 chunk，动态 import 命中时自动注入 modulepreload。
- 新增 `src/themeList.js`：只导入 `simple-mind-map-plugin-themes/themeList`，导出 `getThemeList()` 以及共享主题解析 helper（如 `getThemeMeta(value)`、accent 回退逻辑、主题选项文字对比色）。`src/utils.js` 保留 `export { getThemeList } from './themeList.js'` 兼容现有导入/测试；`useAppSettings.js` 与 `EditorView.vue` 改为直接从 `themeList.js` 导入，避免 Home → utils → MindMap 链。
- **备选**：仅在 `vite.config.js` 配 `manualChunks`。否决：手动分块不会改变静态导入链在首屏的加载，只是换文件名；路由懒加载 + 拆出主题模块才能让 Home 真正不请求引擎。

### D2. SimpleChat 运行时与宽度工具按需化

- `EditorView.vue` 用 `defineAsyncComponent(() => import('../components/SimpleChatSidebar.js').then(m => m.SimpleChatSidebar || m.default))` 替换静态导入；模板仍由 `v-if="aiPanelOpen"` 控制。async 组件加载中显示轻量占位壳（沿用 `.ai-side-panel` 宽度与背景 token），避免闪白/布局跳动。
- 移除 Editor 对 `src/vendor/simplechat/index.js` 的静态导入。新增缓存函数 `ensureSimpleChatRuntime()`：并行动态 import `SimpleChatSidebar.js` 与 `vendor/simplechat/index.js`（两者共享同一个 vendor 运行时 chunk，只下载一次）。初始 `aiPanelWidth` 使用 400 作为占位；runtime 就绪后调用 `loadSidebarWidth()` 并立即同步 CSS 变量，再打开/重算面板与画布。`aiGenerate` 与边缘开关在 `await ensureSimpleChatRuntime()` 后置 `aiPanelOpen = true`；若持久化状态为开，则在 `onMounted` 触发预加载并在就绪后同步宽度。
- 宽度 clamp 始终使用 vendor 导出的 `clampSidebarWidth`（运行时加载完成后可用）；加载失败时回退 400 并允许重试，不阻塞编辑器其他功能。
- `SimpleChatSidebar.js` watcher 拆分：
  - `applyConfig()`：监听 `config.apiBaseUrl/apiKey/model/systemPrompt/temperature/maxTokens/headers`；
  - `applyTheme()`：监听 `themeId/theme/themeCss`；
  - 工具注册仍按名称集合变化；`applyAll` 仅用于 `onMounted`。这样选中节点只触发 `setConfig`，不重复 `setTheme` / `applyThemeCss`。
- **备选**：编辑 vendor 让其支持独立 helper 文件。否决：vendor 由兄弟仓库同步，本变更不承担上游拆分；动态 import 现有 `index.js` 已能把运行时移出入口，测试现有 `vi.mock('../src/vendor/simplechat/index.js')` 继续可用。

### D3. 次要内置 AI 模块按需加载

- 新增 `src/ai/constants.js` 仅导出 `NANO_MAX_COUNT = 4`（`src/libai.js` re-export 兼容测试/调用方）；Editor 深度 clamp 只依赖该轻量常量。
- `EditorView.vue` 移除对 `../libai.js` 的静态导入，改为缓存 `loadLibAi()`；在 `openBuiltinAiPrompt`、`confirmAiGenerate`、`expandSystemPrompt` 中按需 `await loadLibAi()` 获取 `buildPrompt/extractIdeas/expandPrompt`。`jsonrepair` 随之进入独立 chunk。
- **备选**：把 `extractIdeas` 改成异步并在内部动态 import `jsonrepair`。否决：改变现有同步 API 与大量测试断言，收益相同但回归面更大。

### D4. AI 面板宽度/画布重排合并与生命周期

- 拆分“改 CSS 变量”与“重算脑图”：
  - `setAiPanelWidth(width)` 立即更新 ref、`--ai-panel-width`（documentElement 与 aside inline）与持久化由 SimpleChat 负责；不做脑图重排。
  - `scheduleMindMapResize({ immediate })`：清除旧 timer；`immediate` 时在 `nextTick` + `requestAnimationFrame` 后调用一次 `mindMap.resize()`；拖拽期间使用 **120–160 ms trailing debounce**，只在用户停顿/释放（SimpleChat 在 pointerup 还会发一次最终 `sc-resize`）后触发一次 `mindMap.resize()`。拖拽期间容器宽度由 CSS 立即收窄，画布暂由面板覆盖/裁切。
  - 删除 `window.dispatchEvent(new Event('resize'))`（已确认无监听者）。
  - 面板开/关的 watcher 使用 `flush: 'post'`（或在回调内 `await nextTick()`），确保 `.with-ai-panel` class 已应用后再测宽与重算。
- **备选**：rAF 每帧调用 `mindMap.resize()`。否决：`resize()` 在宽度变化时触发整图 `render()`，大图每帧重绘仍会掉帧；拖拽视觉反馈来自面板/容器 CSS，无需每帧重排脑图。
- **卸载清理**：在 `setup` 顶层同步注册 `onUnmounted`，通过 `let disposeEditor = null` 或可变 cleanup 引用执行：
  1. 清除 `themeConfigTimer` 与面板 resize timer（以及 rAF 句柄）；
  2. `flushMindMapSave()`；
  3. 移除 `visibilitychange` / `pagehide` / `click` 监听；
  4. 调用 `mindMapRef.value?.destroy?.()`（解除 `simple-mind-map` 的 window/body 监听并清理 SVG/DOM），并置空 `mindMapRef`；
  5. 设置 `isUnmounted = true`；在 `onMounted` 的每个 `await`（模板加载、runtime 预加载）之后检查该标记，若已卸载则不再创建 MindMap 或直接销毁，避免快速返回产生孤儿实例。
- 测试中 mocked MindMap 需补 `destroy: vi.fn()` 并断言。

### D5. 主题切换单次应用 & 卡片 loading

- 主题切换采用抑制标志（或拆分 theme/config watcher）：在 theme 分支调用一次 `setTheme(theme)`，随后同步 settings 的衍生字段并设置 `suppressNextConfigApply = true`；下一次 watcher 回调检测到 theme 未变且该标志为真时清标志并跳过 `setThemeConfig`。无目标主题配置（默认项 `''`）时显式应用一次配置，保证仍生效。测试用 fake timers 断言切换主题后 `setThemeConfig` 不会被延迟二次调用。
- `showCardModal`：先置 `isCardLoading = true` 并打开 Modal，`await nextTick()` + 等待一次 `requestAnimationFrame`（测试环境可用 setTimeout 0 兜底/vi.useFakeTimers 推进）让 loading 绘制，再同步生成 HTML 并设置 `cardHtmlUrl`；设置新 URL 前 revoke 旧 URL；关闭时照旧 revoke。Modal 打开状态与 loading 的时序调整需保持现有“生成失败弹错并关闭/不残留 URL”的测试语义。

### D6. 视觉 token、字体与深色 chrome

- **字体 token**：在 `public/app.css` `body` 定义 `font-family: var(--font-sans)`，变量含 `-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", Roboto, Helvetica, Arial, sans-serif`；`.home-card` 等原生按钮显式 `font: inherit`。两个 `a-config-provider` 的 `token` 增加 `fontFamily` 与既有 `colorPrimary/borderRadius` 对齐，保证 Ant 控件一致。
- **共享 token**：保留 `--space-1..5`、`--color-primary`、`--chrome-*`、`--card-page-*`；补充 `--radius-sm/md/lg` (8/10/12px)、`--shadow-sm/md`、`--chrome-bg-solid`、`--focus-ring`、`--motion-fast/base` (150/180ms)、`--ease-out`、`--home-max-width`。Home scoped 样式改用这些变量（不改变主题映射语义）。
- **暗色 chrome**：
  - 在 `themeList.js` 提供主题元信息解析（`dark`、accent、background、lineColor）；新建轻量 composable/helper（如 `src/composables/useDocumentAppearance.js`）由 Home 与 Editor 共用：监听语言与暗色状态，写 `document.documentElement.lang` 与 `data-theme="dark|light"`（或 `theme-dark` class）。**必须写在 `html` 上**，因为 Ant Modal/Drawer/Select 下拉会 teleport 到 `body`，写在 `.app-shell` 的变量无法覆盖浮层。
  - `public/app.css` 增加 `html[data-theme="dark"]` 暗色变量覆盖（chrome 背景 `rgba(15,23,42,0.86)`/实色 `#0f172a`、边框 `rgba(255,255,255,0.12)`、文字 `#e5e7eb`、悬停 `rgba(255,255,255,0.08)`、分隔 `rgba(255,255,255,0.1)`、shadow 加深、card 页面 `#111827/#f3f4f6`）；`ConfigProvider` 在暗色主题下传 `algorithm: theme.darkAlgorithm`（导入 antd 的 `theme`），浅色传 default（可省略）。
  - 主题选项内联样式改为按主题背景对比选择文字色（统一 helper 输出），避免暗色 chrome 中浅底浅字；Home 页头选择器另加与 chrome 变量一致的 trigger 外观。
  - 深色切换清除：Home 原 `homeCssVars` 继续提供 Home 专有变量（网格、卡片表面），chrome 变量改由根级暗色 token 统一；Card iframe 文档保持自身浅色，仅 Modal 外壳用暗色 token。
- **焦点与动效**：全局 `:where(button, a, input, select, textarea, [tabindex]):focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }`（或 `box-shadow: var(--focus-ring)` 以适配圆角），鼠标 `:focus:not(:focus-visible)` 不显示额外环；`@media (prefers-reduced-motion: reduce)` 下关闭 Home 卡片位移与全局装饰性 transition/animation。
- **文档语言**：由上述共用 helper 在设置初始化及语言变化时同步 `document.documentElement.lang`（`zh-CN` / `en-US`）。

### D7. Home 布局、卡片与绘制优化

- 布局：`.home-shell { display:flex; flex-direction:column; min-height:100vh; }`、`.home-main { flex:1 1 auto; }`；`.home-header / .home-main / .home-ai-footer` 共享 `max-width: var(--home-max-width, 1440px)` 与左右 `padding-inline`，居中；移动端收敛为 16px。页脚样式从 `public/app.css` 与 scoped 保持一致（可保留全局类名供测试）。
- 卡片：移除 `.home-card` 的 `backdrop-filter`/`-webkit-backdrop-filter`，保留近不透明 `--home-card-bg` + 边框 + 阴影；添加 `content-visibility: auto; contain-intrinsic-size: auto 140px;`（移动端 128px）；hover 效果包在 `@media (hover: hover) and (pointer: fine)` 中，只动 `transform` 与 `border-color/box-shadow`（低帧成本），补 `active` 与统一 `focus-visible`；移动端 `.home-card-desc` 限 2 行、gap/padding 使用 token；徽标在浅/暗主题下保证对比。创建卡保持首位与虚线主色边框，不改 DOM 顺序与数据。
- 页头：品牌渐变增加纯色 fallback 与 `@supports`；≤600px 允许 controls 换行并让两个选择器弹性占满一行，避免与品牌重叠或横向溢出。
- 页脚：在 `.home-ai-footer` 保持状态点 + 文案 + 操作按钮布局，暗色下用 chrome 文字/按钮 token；移动端允许换行。

### D8. Editor chrome 样式统一与死 CSS 清理

- 工具栏：DOM 顺序与 `.toolbar-group` 分组保持冻结（现有 `App.spec.js` 顺序断言必须继续通过）；只补按钮 hover/active/focus-visible、暗色 token 生效、组间距/分隔使用 `--chrome-divider`；移动端 ≤600px 仍左上竖轨，微调组间距/padding 但按钮最小 32×32px。
- Modal 壳层：为 `.settings-modal-wrap`、`.ai-prompt-modal-wrap`、`.card-modal-wrap` 统一应用圆角 `--radius-lg`、阴影、边框与关闭按钮 hover token；新增 `.ai-prompt-modal-wrap .ant-modal .ant-modal-content` 等规则补齐默认白壳；保留 `app.css.spec.js` 依赖的既有选择器与关键声明（如 settings 的 `--chrome-bg`/圆角/滚动高度、card 的 `--card-page-bg`），必要时同步更新测试。设置表单说明块把 `builtin-ai-hint` 排成带左边框/浅底（`--chrome-hover` 或透明混色）的次级提示区；`color-input` 增加 `::-webkit-color-swatch` 圆角边框与 focus-visible。
- AI 侧栏：`.ai-side-panel` 边框/阴影使用 token，宽度保持 `min(var(--ai-panel-width, 400px), 92vw)`（≤720px 当前规则不变，确保不超视口且无横向滚动）；async 占位壳共享该样式。`.ai-panel-edge-toggle` 补 hover/active/focus-visible、暗色下边框/文字对比与状态点外环（状态色沿用现有 available/downloadable/downloading/unavailable 四色，可抽为 token）。
- 右键菜单：保留现有 8 项与顺序；样式改用 `--radius-md`、token padding、transition；在 `node_contextmenu` 中 `nextTick` 后读取菜单尺寸或用常量估算，将 `left/top` 钳制在 `[8, innerWidth - menuWidth - 8]` / `[8, innerHeight - menuHeight - 8]`（同时处理窗口 resize 前的最小值）。不新增键盘导航语义（属于新功能）。
- 死 CSS 清理：删除 `.thinking-item*`、`.builtin-ai-status`、`.ai-side-panel-header/title/body/generate`；保留 `.builtin-ai-panel`（设置说明块在用）、`.home-ai-footer`、`.toolbar-*`、`.settings-*`、`.card-*` 等在用/测试选择器。同步检查 `tests/app.css.spec.js` 是否引用被删规则（当前无）。

### D9. 验证与测试策略

- **构建检查**：新增 `scripts/check-bundle.mjs` 与 `package.json` script `check:bundle`（先 `yarn build` 再检查，或脚本自行断言 dist 存在）：
  1. 入口 JS 不含聊天运行时特征（`sc-builtin-ai-status` / `SimpleChatElement`）、不含 `smm-mind-map-container` 等引擎特征、不含 `jsonrepair` 专属错误文案；
  2. 入口 gzip 体积低于基线 385.33 kB（实现后按首测结果设定固定预算，建议 ≤ 300 kB gzip 并留余量）；
  3. 存在独立 Editor chunk 与 SimpleChat runtime chunk（按模块特征或构建 manifest 命名匹配）。
  扩展构建 `yarn build:extension` 复用同一检查（可传 outDir 参数）。
- **单测更新/新增**（保持 95/95/95/90 覆盖率）：
  - `tests/router.spec.js`：Editor 路由为懒加载函数（或新增构建后检查）；Home 直接可用。
  - `tests/HomeView.spec.js`：mock 路径改到 `src/themeList.js`（或保留 utils 兼容导出），断言主题切换、语言切换同步 `document.documentElement.lang` 与 `data-theme`。
  - `tests/App.spec.js`：mocked MindMap 增加 `destroy`；动态 import 的 SimpleChat/vendor/libai 仍由现有 mock 拦截，相关调用改 `await`/`flushPromises`；新增：模板异步进入后卸载调用 `destroy`、flush 与监听移除；sc-resize 连续触发在 fake timers 下只调用一次 `mindMap.resize()`；打开面板后（post-flush）重算；主题切换后延迟不再调用 `setThemeConfig`；卡片 loading 时序与旧 URL revoke；右键菜单坐标钳制。
  - `tests/SimpleChatSidebar.spec.js`（或并入 App）：配置变化只调用 `setConfig`，主题变化才调用 `setTheme/applyThemeCss`。
  - `tests/app.css.spec.js`：新增字体栈、暗色变量选择器、Home 卡片无 `backdrop-filter`、`content-visibility`、焦点/`prefers-reduced-motion` 规则、死规则不存在的断言；保留既有 Modal/工具栏断言。
- **手工/截图核对**：桌面与 390px 宽在浅色（默认/mint）与暗色主题下检查 Home、Editor 工具栏、设置、AI Prompt、卡片、右键菜单、AI 侧栏；Chrome 扩展构建加载验证工具栏按钮仍打开全页标签页。

## Risks / Trade-offs

- [首次进入 Editor 多一次动态 chunk 请求] → 扩展本地加载与 Vite modulepreload 自动处理；Editor 仍是独立大块，可后续再按插件细分，但本次不做 manualChunks 过度拆包。
- [动态加载 SimpleChat 首开有短暂占位/宽度跳变] → 先完成 runtime 预加载并同步 `loadSidebarWidth()` 再打开面板；占位壳沿用相同尺寸与 token；持久化打开路径在 onMounted 预加载后同步。
- [拖拽时脑图暂不重排，画面被面板裁切] → 面板本身覆盖在画布右侧，拖拽结束（pointerup 触发最终 sc-resize）或停顿后立即重排；换取大图拖拽不卡顿。
- [卸载清理时序错误导致保存丢失/重复销毁] → 顶层注册 `onUnmounted` + cleanup 引用 + `isUnmounted` 守卫；测试覆盖模板异步进入路径与 `destroy` 仅调用一次。
- [暗色变量放在根元素影响 card iframe / 原生控件] → iframe 是独立文档不受影响；原生 `input[type=color]` 显式设背景/边框 token；手测三类 Modal 与下拉。
- [新增 Ant `theme.darkAlgorithm` 导入使 antd chunk 略增] → tree-shaking 只引入 algorithm/token 函数，收益是组件级一致暗色；构建预算同时校验入口 gzip。
- [路由懒加载/主题模块迁移导致现有测试 mock 失效] → 保留 `utils.js` 的 `getThemeList` re-export，逐步更新 HomeView 测试 mock 路径到 `themeList.js`；先跑 `yarn test` 再改热路径。
- [严格样式断言脆弱] → `app.css.spec.js` 继续用选择器声明匹配方式，新增暗色/字体断言时避免绑定过多具体色值；以 token 存在性与关键声明为主。
- [工具栏冻结被误改] → 保持现有顺序测试，并将 UI 改动限制在按钮状态/token/间距；code review 逐项核对 AGENTS.md §工具栏。
- [覆盖率下降] → 新增条件分支同步补测试（timer/rAF/destroy/缺省 API 分支），提交前跑 `yarn coverage`。

## Migration Plan

1. 先落测试/构建检查基线与轻量模块拆分（D1、D3），确认 `yarn test` 绿、构建 chunk 变化。
2. 再落 SimpleChat 运行时按需化与面板 resize/清理（D2、D4、D5），同步更新 App.spec mocks 与新增用例。
3. 最后落视觉 token/暗色/Home/Editor chrome 与死 CSS（D6–D8），跑全量单测、覆盖率与 `yarn build` + `yarn build:extension` + 检查脚本，记录前后包体。
4. 回滚策略：各项按 capability 可独立回退（路由拆分、运行时懒加载、样式 token 分属不同提交）；不涉及数据迁移，无存储格式变更。

## Open Questions

- 入口 gzip 预算的最终固定阈值需在实现后首轮构建实测再定（基线 385.33 kB，先以 `< 300 kB` 与特征检查作为门槛）；不影响规格与任务拆分。
- 暗色 chrome 的精确配色（如 `#0f172a` 系列）可在实现时按现有 Home/SimpleChat 暗色变量微调，仅需满足可读对比度与浅色不变。
