# Tasks

## 1. 启动加载拆分与构建门槛

- [x] 1.1 新增 `src/themeList.js`（仅依赖主题列表数据），提供 `getThemeList()` 与共享主题元信息/强调色/选项对比色 helper；`src/utils.js` 保留 re-export，`useAppSettings.js` 与 `EditorView.vue` 改从新模块导入。验证：更新 `tests/HomeView.spec.js`、`tests/useAppSettings.spec.js`（必要时 `tests/utils.spec.js`）的 mock/断言后 `yarn vitest run tests/HomeView.spec.js tests/useAppSettings.spec.js tests/utils.spec.js` 全绿，且 `rg "from '../utils.js'" src/composables` 无 `getThemeList` 引用。
- [x] 1.2 `src/router/index.js` 将 Editor 路由改为动态 `() => import('../views/EditorView.vue')`，Home 保持直接导入；`tests/router.spec.js` 断言 home/editor 路由仍可解析且 editor 组件为异步加载函数。验证：`yarn vitest run tests/router.spec.js` 通过，`yarn build` 产出独立 Editor chunk。
- [x] 1.3 新增 `src/ai/constants.js` 导出 `NANO_MAX_COUNT` 并由 `libai.js` re-export；`EditorView.vue` 移除对 `../libai.js` 的静态导入，在 `openBuiltinAiPrompt` / `confirmAiGenerate` / `expandSystemPrompt` 中通过缓存 loader 动态导入。验证：更新 `tests/App.spec.js` 的 libai mock 流程与 `await` 后内置 AI 相关 7 条用例通过，构建产物中 `jsonrepair` 不再出现在入口。
- [x] 1.4 将 `EditorView.vue` 的 SimpleChat 改为 `defineAsyncComponent` 懒加载，移除对 `vendor/simplechat/index.js` 的静态导入；实现 `ensureSimpleChatRuntime()` 并行动态导入组件与宽度工具，面板打开前同步已保存宽度，加载中展示同尺寸占位壳；持久化打开路径在 `onMounted` 预加载后同步宽度。验证：`tests/App.spec.js` 中面板默认关闭/点击打开/关闭/非法存储值/宽窄屏用例全部通过，`yarn build` 入口不含 `sc-builtin-ai-status` 且 SimpleChat 运行时位于独立 chunk。
- [x] 1.5 新增 `scripts/check-bundle.mjs` 与 `package.json` 的 `check:bundle` 脚本，检查入口 JS 不含 `sc-builtin-ai-status` / `smm-mind-map-container` / `jsonrepair` 特征、入口 gzip 低于基线 385.33 kB（先以 ≤300 kB 为预算，首轮构建后可调）且存在独立 Editor 与 SimpleChat chunk，并支持 `dist-extension` 目录参数。验证：`yarn build && yarn check:bundle` 与 `yarn build:extension && node scripts/check-bundle.mjs dist-extension` 均通过，记录优化前后入口体积。
- [x] 1.6 用 `yarn preview` 在无缓存 Network 面板确认：打开 `/` 不请求 Editor/SimpleChat/提示词修复块；进入 `/map` 才加载 Editor chunk；首次点击「AI生成」/边缘开关才加载 SimpleChat 运行时 chunk，关闭再开不重复下载。验证：Network 请求清单与 1.5 的构建检查一致。

## 2. 编辑器运行时性能与生命周期

- [x] 2.1 在 `EditorView.vue` 拆分面板宽度写入与脑图重算：拖拽 `sc-resize` 即时更新 CSS 变量与 ref，脑图重算走 120–160 ms trailing debounce，删除 `window.dispatchEvent(new Event('resize'))`；面板开合 watcher 改为 post-flush（`flush: 'post'` 或 `nextTick`）后再测宽重算。验证：`tests/App.spec.js` 新增 fake-timers 用例——连续触发多次 resize 只调用一次 `mindMap.resize()`，打开面板后的重算发生在 DOM class 更新之后，事件计数断言通过。
- [x] 2.2 在 `EditorView.vue` setup 顶层同步注册 `onUnmounted`，通过 cleanup 引用清理计时器/rAF、移除 `visibilitychange`/`pagehide`/`click` 监听、`flushMindMapSave()` 并调用 `mindMapRef.value?.destroy?.()`；增加卸载标记拦截异步模板加载/预加载完成后的孤儿 MindMap 创建。验证：mock MindMap 增加 `destroy` 并新增“创建进入返回”与“模板异步进入返回”两条卸载用例，断言 `destroy` 调用一次、flush 被调用、监听已移除、无 Vue 生命周期警告。
- [x] 2.3 修复主题切换双次应用：theme 分支调用 `setTheme` 并同步衍生设置时抑制下一次 config watcher 的 `setThemeConfig`；默认主题（空 value）仍显式应用一次配置。验证：`tests/App.spec.js` 用 fake timers 断言切换主题后 `setTheme` 调用一次且 120 ms 后不再调用 `setThemeConfig`，现有主题相关用例通过。
- [x] 2.4 拆分 `SimpleChatSidebar.js` 的 config 与 theme watcher：配置相关 props 变化只调用 `setConfig`，主题 props（`themeId`/`theme`/`themeCss`）变化才调用 `setTheme`/`applyThemeCss`；工具注册逻辑不变。验证：新增/更新组件测试断言“修改 systemPrompt/temperature 不触发 setTheme/applyThemeCss”“修改 themeCss/theme 才触发重建”，并跑 `yarn vitest run tests/App.spec.js`。
- [x] 2.5 调整 `showCardModal`：先打开 Modal 与 loading 并等待 `nextTick` + 一帧后再生成 HTML；设置新 Blob URL 前释放旧 URL，关闭时释放当前 URL。验证：`tests/App.spec.js` 新增/更新用例断言 loading 在生成完成前可见、关闭与重复打开会调用 `URL.revokeObjectURL`，生成失败路径仍弹错且不残留 URL。

## 3. 视觉基础：字体、token、暗色 chrome 与可访问性

- [x] 3.1 在 `public/app.css` 定义 `--font-sans`、`--radius-*`、`--shadow-*`、`--focus-ring`、`--motion-*`、`--ease-out` 等 token 并应用全局字体栈（`body` 字体、`.home-card` 等原生按钮 `font: inherit`）；Home 与 Editor 的 `a-config-provider` token 增加 `fontFamily` 并对齐颜色/圆角；Home scoped 样式改用共享间距/圆角变量。验证：`tests/app.css.spec.js` 断言字体与 token/Var 使用，`yarn vitest run tests/app.css.spec.js tests/HomeView.spec.js` 通过。
- [x] 3.2 新增轻量文档外观 composable/helper（如 `src/composables/useDocumentAppearance.js`），由 Home 与 Editor 共用：同步 `document.documentElement.lang` 与 `data-theme="dark|light"`；`public/app.css` 增加根级暗色 chrome token 覆盖，两个 `a-config-provider` 在暗色主题下使用 Ant `theme.darkAlgorithm`；主题选项文字色改由对比色 helper 计算（修复暗色 chrome 下浅底浅字）。验证：`tests/HomeView.spec.js`、`tests/useAppSettings.spec.js`、`tests/App.spec.js` 断言暗色主题设置 `html[data-theme=dark]`、`lang` 随语言切换、浅色主题选项文字为深色且暗色选项为浅色，测试通过。
- [x] 3.3 在 `index.html` 设置初始 `lang="zh-CN"` 与必要 meta，`public/app.css` 增加全局 `:focus-visible` 指示、`prefers-reduced-motion: reduce` 降级与页面基础背景 token；Home 品牌渐变加纯色 fallback。验证：`tests/app.css.spec.js` 新增焦点/减少动效/基础背景断言，`yarn vitest run tests/app.css.spec.js` 通过。
- [x] 3.4 用暗色 token 校准共享 chrome 消费点（工具栏、Modal 壳层、右键菜单、AI 侧栏/边缘开关）的浅/暗变量引用，移除仅在 `.app-shell` 局部覆盖且无法触达 body portal 浮层的写法。验证：暗色主题下三类 Modal 与下拉的计算背景/文字来自根级暗色 token（样式断言 + 后续 6.3 手测）。

## 4. Home 视觉与绘制优化

- [x] 4.1 `HomeView.vue` 与 `public/app.css` 将 `.home-shell` 改为占满视口的纵向 flex 布局（主体 `flex: 1`），页头/主体/页脚共享最大内容宽度与水平内边距，内容不足时页脚贴底、超出时随内容滚动。验证：`tests/app.css.spec.js` 断言 `.home-shell`/`.home-main`/`.home-ai-footer` 关键声明，`tests/HomeView.spec.js` 仍通过。
- [x] 4.2 页头语言/主题选择器适配主题与暗色下拉，暗色选项使用对比色 helper；≤600px 允许换行并让选择器弹性填满可用行，品牌与控件不重叠、不横向溢出。验证：`tests/HomeView.spec.js` 主题切换与语言切换用例通过，`tests/app.css.spec.js` 包含 Home 选择器/窄屏规则断言。
- [x] 4.3 优化模板卡片：移除逐卡 `backdrop-filter`，加 `content-visibility: auto` 与 `contain-intrinsic-size`；hover 仅在 `@media (hover: hover) and (pointer: fine)` 下生效，补 active、focus-visible、移动端描述 2 行与 spacing token，保持「创建」卡首位与模板顺序/数量不变。验证：`tests/HomeView.spec.js` 断言卡片数量/首位/顺序不变，`tests/app.css.spec.js` 断言无 `backdrop-filter`、有 `content-visibility`/hover 查询/减少动效规则，测试通过。

## 5. Editor Chrome 样式统一与清理

- [x] 5.1 调整工具栏样式：保持冻结顺序、`.toolbar-inner`/`.toolbar-group` 分组与桌面顶中/移动端左上竖轨锚点；补统一 hover/active/focus-visible、暗色 token、分隔线与移动端竖轨间距/padding（按钮 ≥32px）。验证：`tests/App.spec.js` 工具栏顺序冻结用例通过，`tests/app.css.spec.js` 断言按钮状态/移动端规则与无顺序修改。
- [x] 5.2 统一设置、AI Prompt、卡片三个 Modal 的 chrome 壳层：为 `.ai-prompt-modal-wrap` 补齐内容壳层/标题/关闭按钮/内边距规则，设置与卡片 Modal 使用共享圆角/阴影/边框/关闭 hover token；设置说明块改为次级提示卡片样式，原生颜色输入补 swatch 圆角边框与 focus-visible；保证 360px 窄屏不溢出。验证：`tests/app.css.spec.js` 既有 Modal 断言（settings/card/ai-prompt header）通过并新增 AI Prompt 壳层/焦点/窄屏断言。
- [x] 5.3 优化 AI 侧栏与边缘开关：侧栏边框/阴影使用 token 且宽度不超过视口，async 占位壳共享样式；边缘开关加 hover/active/focus-visible、暗色对比与状态点外环（沿用现有状态色语义）。验证：`tests/App.spec.js` 面板开合/首开/窄屏用例通过，`tests/app.css.spec.js` 新增侧栏/边缘开关状态断言。
- [x] 5.4 右键菜单样式 token 化并在 `node_contextmenu` 中对 `left/top` 做视口边缘钳制（保留 8 个菜单项及顺序）。验证：`tests/App.spec.js` 新增右下角/左上角触发用例断言菜单坐标被限制在视口内，原有菜单操作测试通过。
- [x] 5.5 删除未使用 CSS：`.thinking-item*`、`.builtin-ai-status`、`.ai-side-panel-header/title/body/generate`，保留 `.builtin-ai-panel`、`.home-ai-footer`、工具栏/Modal/卡片测试选择器。验证：`tests/app.css.spec.js` 增加“旧规则不存在”断言，`rg "thinking-item|ai-side-panel-header|ai-side-panel-body|ai-side-panel-generate|builtin-ai-status" public/app.css` 无结果，全部单测通过。

## 6. 集成验证

- [ ] 6.1 运行 `yarn test` 与 `yarn coverage`：全部测试文件通过，覆盖率满足 lines/statements/functions ≥95%、branches ≥90%，补充缺失分支测试直到达标。验证：命令输出全绿且无未处理警告（Vue 生命周期/act 警告）。
- [x] 6.2 运行 `yarn build && yarn check:bundle` 与 `yarn build:extension && node scripts/check-bundle.mjs dist-extension`，确认入口/Editor/SimpleChat chunk 拆分与体积预算通过，并将优化前后入口体积记录在 PR 描述或本 change 的验证记录中。验证：脚本退出码 0，入口 gzip 低于 385.33 kB 基线且不含禁止特征。
- [ ] 6.3 手工回归矩阵：桌面与 390px 宽，在默认/mint 浅色与暗色主题下检查 Home、Editor 工具栏、设置 Modal、AI Prompt Modal、卡片视图、右键菜单、AI 侧栏开合与拖拽；确认工具栏顺序/锚点未变、无横向滚动、无控制台报错，Chrome 扩展产物可在 Chrome 138+ 加载并打开全页 Home/Editor。验证：逐项核对通过并留存关键截图/记录。
- [x] 6.4 复跑 `openspec validate perf-and-ui-polish --strict` 确认规格与任务无校验错误。验证：命令输出 valid 且无 strict warning。

## Workflow follow-up

- 评审通过并完成后执行 `openspec archive perf-and-ui-polish`，将增量规格合并进 `openspec/specs/` 并复核归档结果。
- 归档后运行 `openspec list` 与相关测试，确认新主规格存在且仓库工作流正常。
