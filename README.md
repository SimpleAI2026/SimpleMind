# SimpleMind

[English](./README_EN.md) | 中文

浏览器里运行的免费思维导图工具。默认进入科技感 **Home 主页**，从模板卡片一键开始；编辑器右侧为可停靠、可拖宽的 **SimpleChat** AI 面板（OpenAI 兼容云端聊天在面板 ⚙ 配置，也可选 **Chrome 内置 AI** Gemini Nano 端侧对话，**无需 API Key**），工具栏「AI生成」或右缘「AI 面板」开关用于打开它。知识库「AI 扩写」与保留的 `BuiltinPromptAI` 本地生成通道只走 **Chrome 内置 AI（Prompt API）**，不回退云端。

- 在线体验：https://simple-mind-five.vercel.app
- 仓库：https://github.com/SimpleAI2026/SimpleMind

技术栈：Vue 3、Vite 7、Ant Design Vue 4、vue-router、[simple-mind-map](https://github.com/wanglin2/mind-map)。

## 截图（样例）

以下截图取自当前版本界面：科技感主页（含底部内置 AI 状态栏）、编辑器停靠 SimpleChat 面板后的紧凑居中工具栏，以及与全局 chrome token 对齐的卡片视图。

### 主页

![主页样例](./ScreenShot1.png)

首页左侧为品牌 **SimpleMind**，右侧可切换语言与主题（背景、网格、强调色与卡片氛围随主题联动，深色主题切换暗色外观）；主体为「创建」卡片 + 带思考方法徽章的模板示例卡片网格；底部为内置 AI 状态栏（状态点、状态文案、「重新检测」，可下载时提供「下载 / 启用模型」）。

### 脑图与 SimpleChat 面板

![脑图样例](./ScreenShot2.png)

图中加载了「代码生成」模板卡「简洁版本浏览器开发」，主题切换为「经典蓝」（默认主题为 `mint` 薄荷，部分模板自带节点字色覆盖）。**右侧为停靠的 SimpleChat AI 面板**（左缘可拖宽，320–720px，默认收起；图示为 SimpleChat 默认选中 `chrome-ai` 内置 AI 时的空态与输入框下方 Nano 无工具提示）。顶部工具栏外框与按钮组紧凑包裹并在可见画布内水平居中，顺序为：返回主页 → 缩放 → 撤销/重做 → 新建 / 新增子节点 / 删除节点 → 导出导入入口 → 详细/简单模式、卡片视图 → 设置 → AI生成（不再提供「设置思考模版」工具栏入口）。面板关闭时，屏幕右缘显示竖排「AI 面板」开关（带内置 AI 状态点）。

### 卡片视图

![卡片视图样例](./ScreenShot3.png)

在 Modal 中通过内嵌 iframe 按层级将导图渲染为可读的卡片文档（同一导图含节点备注内容时直接展示摘要与详情层级，视觉与全局 chrome token 对齐）；也可在设置「导出」标签页导出为独立的 `card.html`。

## 功能

### 主页与导航

- **默认路由 `/`**：科技感 Home 主页（径向强调色渐变 + 网格背景），不再直接进入画布。
- **Header**：左侧品牌文案 `SimpleMind`；右侧语言下拉 + 主题下拉（主题与设置面板同一套 `getThemeList()`，即「默认」+ `simple-mind-map-plugin-themes` 主题）。主页背景、强调色、卡片与文字颜色跟随所选主题；带 `dark` 标记的深色主题自动启用暗色 chrome 与 Ant Design Vue 暗色算法（无独立深浅色开关）。
- **模板卡片网格**：第一张固定为「创建（+）」；其余由 `thinkingModels` 示例全量展平而来（任意、读书笔记、课程学习、第一性原理、费曼学习法、贝叶斯思维、批判性思维、代码生成），每张卡显示方法徽章、标题与描述。
- **进入编辑器**：点「创建」→ `/map` 新建导图；点模板卡 → `/map` 加载对应示例并应用其布局（`layout`）与思考模型。换模板请返回主页重新选择。
- **底部内置 AI 状态栏**：显示 Chrome 内置 AI 状态（检测中 / 已就绪 / 可下载 / 下载中及进度百分比 / 不可用），提供「重新检测」；可下载或下载中时提供「下载 / 启用模型」按钮。
- **返回主页**：编辑器工具栏最前提供显式「返回主页」入口（点击时立即落盘未保存的导图修改）。

### AI 生成（内置 AI + SimpleChat）

- **打开右侧面板**：点击工具栏「AI生成」或屏幕右缘竖排「AI 面板」开关（面板收起时显示）打开右侧 SimpleChat 面板；已打开时调用 `focusComposer()` 聚焦输入框并关闭面板内部设置抽屉。面板开合状态记忆在 `localStorage`（`simplemind-ai-panel-open`）。
- **SimpleChat 云端通道**：多轮 OpenAI 兼容聊天 + 工具调用。`apiBaseUrl` / `apiKey` / `model` 在面板右上角 **⚙** 配置并写入 localStorage；与内置 AI 通道相互独立。
- **SimpleChat 内置 AI 通道（Gemini Nano）**：在面板 ⚙ 选择 `chrome-ai` provider 进行端侧对话，**不需要 API Key**。Nano 不支持工具调用，此时系统自动改用无工具系统提示，并在输入框下方提示切换到 OpenAI 兼容通道以启用自动改图，避免口头谎称已改图。需 Chrome 138+（网页端视 Prompt API 开放版本，建议更新版本）。
- **思考模版与系统提示**：思考模型（任意、读书笔记、课程学习、第一性原理、费曼学习法、贝叶斯思维、批判性思维、代码生成）从 Home 模板卡进入时带入；聊天系统提示自动注入「知识库（设置 → 知识库）+ 当前真实选中节点 + 思考模型 + 工具说明」。
- **知识库与 AI 扩写**：在设置弹窗「知识库」标签页填写知识库文本，或上传 `.md` / `.txt` / `.csv` / `.pdf` 解析为文本（会截断以适配端侧上下文）；点「AI 扩写」调用内置模型扩写当前知识库。
- **`BuiltinPromptAI` 本地生成通道（代码保留）**：`generateText` / `BuiltinPromptAI`（`src/ai/`）只走 Chrome Prompt API、不回退云端，复用 `buildPrompt` / `extractIdeas`（`jsonrepair` 修复 JSON），失败时可缩小规模（降为 1 层、减少节点数）或明确报错；设置中的「生成最少节点数」建议 1–4（`depth`，范围 1–4）。当前工具栏「AI生成」已改为打开 SimpleChat 面板，代码中的提示词确认弹窗流程（`openBuiltinAiPrompt`）未绑定工具栏入口。
- **宿主工具（Chat）**：仅注册最小权限工具 `get_selected_node`（按扁平 `getData()` 读真实激活节点）与 `add_child_nodes`（仅在真实激活节点下写子节点，拒绝右键遗留节点兜底、概要节点、异实例/脱离节点、空白文本及超过 20 项的批量插入，支持 `expectedTargetUid` 校验；插入后核验增量并恢复父节点选中态）。工具成功返回结果对象，失败一律 `throw Error`（面板显示为错误工具卡）。

### SimpleChat 集成（vendor，无 npm portal）

- **产物**：兄弟仓库 [SimpleChat](https://github.com/SimpleAI2026/SimpleChat) 执行 `yarn build:min`，生成并拷贝到本仓库 `src/vendor/simplechat/simplechat.min.js`（样式在 Shadow DOM 内，无需另拷 CSS），并附带自包含类型声明 `simplechat.min.d.ts` 与构建元数据 `simplechat.manifest.json`（含 `sourceCommit`/`sha256`）。
- **本地封装**：`src/components/SimpleChatSidebar.js` 包一层 `<simple-chat layout="panel">`；**无** Yarn portal / npm `@simplechat/*`。
- **可拖宽度**：面板左缘 resize（约 320–720px），与 `--sc-width`、`localStorage` `simplechat:sidebar-width`、宿主 `--ai-panel-width` 同步。
- **⚙ 设置**：Base URL / Key / Model / Provider（含 Chrome 内置 AI）/ 主题 / 工具样式。Built-in AI 由 SimpleChat 自带面板提供（Mind 不再 `setHostSettingsSlot` 注入）。在固定命名空间 `settings-storage-key="simplemind-simplechat"` 下，AI 配置与记住的 Key 保存在共享键 `simplemind-simplechat:ai-settings`，主题/工具样式保存在 `simplemind-simplechat:settings`（不使用全局 `simplechat:global-ai-settings`）；`rememberKey=false` 的会话 Key 只存页面内存、不写 localStorage。切换导图或面板时配置与 Key 不丢，旧版配置一次性幂等迁移到 `:ai-settings`；聊天历史按导图 `storage-key`（`simplemind-chat-<uid>`）隔离。右侧 AI 面板默认收起，开合写入 `localStorage`（`simplemind-ai-panel-open`；无记录则默认关）；关闭仅隐藏外层不卸载组件，流式回复与草稿不中断。API Key 若以 `my-` 开头，SimpleChat 会去掉前缀后做 Base64 解码再作为 Bearer。
- **布局避让与边缘开关**：视口 `>=960px` 时面板右侧停靠并收缩画布与居中工具栏（有效面板宽不超过 `100vw - 360px`），`<960px` 时为覆盖式、不挤占画布布局宽度；面板收起时屏幕右缘显示竖排「AI 面板」按钮（含内置 AI 状态点）。宿主通过 `labels` 注入中文/英文文案（含停止按钮的 `停止中…` / `Stopping…` 状态），`features` 保持 `{ githubLink: false }`。
- **历史**：`storageKey` 绑定当前导图 root `uid`（`simplemind-chat-<uid>`）。
- **消息时间**：内置模式默认在用户/助手消息下方显示本地 `HH:mm` 时间戳（悬停 `title` 看完整日期时间）并按本地日历日插入跨天日期分隔线（`.sc-date-divider`），颜色取 `--sc-muted` / `--sc-border`；上游 `features.messageTime` 默认 `true`（SimpleMind 不覆盖关闭），可通过 `setFeatures({ messageTime: false })` 原地隐藏、不影响流式或重建引擎。当前 vendor 对应上游 `d17a317`（精确 `sourceCommit`/`sha256` 见 `simplechat.manifest.json`）。
- **更新 vendor**：`cd ../SimpleChat && yarn build:min`（默认自动拷贝到 SimpleMind 与 SimpleExcalidraw）；只同步 SimpleMind（或 SimpleExcalidraw 有未提交改动）时用 `yarn build:min --no-copy`，再把 `dist/` 下 `.min.js`、`.min.d.ts`、`.manifest.json` 三个文件 `cp` 到 `src/vendor/simplechat/`。

### 编辑与视图

- **工具栏**：冻结顺序为「返回主页」→ 缩放 `[- 100% +]`（移动端隐藏）→ 撤销/重做 `[<][>]`（`BACK` / `FORWARD` 命令，悬停 title 为返回/前进）→ 新建 / 新增子节点 / 删除节点 → 导出导入按钮（云下载图标，点击打开设置弹窗「导出」标签页；导入在该弹窗「导入」标签页）→ 详细/简单模式、卡片视图 → 设置 → AI生成（**无**「设置思考模版」工具栏按钮）。工具栏为半透明毛玻璃表面，各分组以分隔线分开；移动端（`<=600px`）左上竖排并隐藏缩放簇与 AI 文案。
- **面板停靠与工具栏居中**：视口 `>=960px` 且 AI 面板打开时为右侧停靠，有效面板宽 `--ai-panel-effective-width` 为 `min(面板宽, 100vw - 360px)`，画布宽度同步收缩并通过 `ResizeObserver` + rAF 驱动 `mindMap.resize()`；工具栏 `left` 取可见画布中心并 `translateX(-50%)`，`.toolbar` 与 `.toolbar-inner` 均用 `width: max-content` 紧凑包裹按钮组，超出可用宽度时受 `max-width` 限宽并在 `.toolbar-inner` 内横向滚动。`<960px` 时面板为覆盖式（宽 `min(面板宽, 100vw)`）。
- **设置弹窗（5 个标签页）**：「设置」（语言、生成最少节点数、主题、字体、连线风格、布局按钮网格、SimpleChat 说明）、「知识库」（系统提示/知识库编辑、文件上传、AI 扩写）、「导出」、「导入」、「更多设置」（画布背景色、连线颜色、连线粗细及 GitHub 链接）。
- **布局**：思维导图、逻辑结构图、组织结构图、目录组织图、时间轴、鱼骨图。
- **详细 / 简单模式**：初始为简单模式（按钮未高亮，只显示标题）；详细模式把节点备注（`note`）以换行拼到文本末尾（已拼接时不重复追加），切回简单模式移除对应备注后缀。
- **卡片视图**：点击工具栏卡片视图按钮弹出 Modal（带加载态），内部以 Blob URL iframe 渲染 `buildCardHtml` 生成的独立卡片 HTML；也可导出为 `card.html` 离线打开。
- **节点操作**：右键菜单支持新增子节点、仅删除当前节点、删除节点及子节点、复制 / 剪切 / 粘贴、标记 / 取消标记；菜单靠近视口边缘时自动向内避让。
- **主题与样式**：默认主题 `mint`；在「更多设置」可改画布背景、连线颜色与连线粗细（1–10px）并单独恢复默认，在「设置」可改连线风格（曲线 / 直线 / 直连）与字体（微软雅黑、宋体、楷体、黑体、隶书、Arial 等）。深色主题下工具栏、设置/AI Prompt/卡片 Modal 外壳、右键菜单与 AI 面板外壳均使用暗色 chrome token。
- **语言**：简体中文、English；`<html lang>` 随语言设置同步，刷新后保持。支持滚轮缩放与节点拖拽；系统开启 `prefers-reduced-motion: reduce` 时自动禁用装饰性位移动画。

### 导入导出与存储

- **导出**（设置 →「导出」，或工具栏导出导入按钮直达）：`.smm`、`.json`、`.svg`、`.png`、`.pdf`、`.md`、`.xmind`、`.txt`、`card.html`。Export / PDF / XMind 等重型插件在首次导出或导入时再按需加载。
- **导入**（设置 →「导入」）：`.smm`、`.json`、`.xmind`、`.md`。界面会列出 `.xlsx`，但尚未实现解析。
- **持久化**：Web 版设置与导图数据写在当前标签页的 `sessionStorage`（导图编辑 400ms 防抖自动保存，返回主页时立即 flush）；Chrome 扩展优先使用 `chrome.storage.local`（启动时水合到内存镜像，同时镜像写 `sessionStorage`）。SimpleChat 的 AI 配置/外观/历史存 localStorage（见上节）。

## 环境要求

- Node.js `^20.19.0` 或 `>=22.12.0`
- Yarn（仓库含 `yarn.lock`）

## 本地运行

```sh
yarn
```

开发：

```sh
yarn dev
```

生产构建：

```sh
yarn build
```

预览构建结果：

```sh
yarn preview
```

默认开发端口为 Vite 的 `5173`（被占用时自动递增），可用 `yarn dev --port <端口>` 指定。其他常用脚本：

```sh
yarn test           # Vitest 单元测试（jsdom）
yarn coverage       # 带覆盖率的测试
yarn check:bundle   # 检查构建产物分包与体积约束
yarn build:all      # 依次构建 Web（dist/）与 Chrome 扩展（dist-extension/）
```

## Chrome 扩展安装

1. `yarn && yarn build:extension`
2. 打开 Chrome → `chrome://extensions` → 开启「开发者模式」
3. 「加载已解压的扩展程序」→ 选择项目下的 `dist-extension/`
4. 点击工具栏图标 → 在 **Chrome 主窗口新标签页** 打开 SimpleMind（全页 Home / Editor，Hash 路由）；编辑器 **右侧为 SimpleChat 面板**（默认收起，可点「AI生成」或右缘「AI 面板」打开；云端聊天与 Chrome 内置 AI provider 均在面板 ⚙ 配置）

要求：**Chrome 138+**（使用网页 Prompt API 建议更新的版本）。首次使用内置模型可能需下载端侧模型。

权限说明：`permissions` 只有 `storage`；`host_permissions`（`https://*/*`、`http://localhost/*`、`http://127.0.0.1/*`）仅用于扩展页面内 SimpleChat 向你配置的 OpenAI 兼容服务发起跨域请求（Chrome 更新时会提示网站数据访问权限），内置 Gemini Nano（Prompt API）不依赖这些权限。

## 本地 Web 运行

仍可用 `yarn dev` / `yarn build` 以普通网页方式调试 UI。内置 AI（Prompt API / Gemini Nano）需 Chrome 138+（网页端视开放版本而定）且设备支持；SimpleChat 的 OpenAI 兼容云端聊天在网页端同样可用，但跨域请求受目标服务 CORS 策略限制（扩展页内由 `host_permissions` 放行）。

**内置 AI 路径不需要** `VITE_API` / `VITE_SECRET` / `VITE_MODEL`。云端聊天请在右侧 SimpleChat **⚙** 中配置（可选）。

## 使用提示

1. 打开应用（扩展：点图标进主标签页）进入 Home，用右上角切换语言 / 主题；需要本地模型时可在底部状态栏下载或重新检测内置 AI。
2. 点「创建」新建导图，或点一张模板卡片加载示例（连同布局与思考模型）并进入编辑器。
3. 点工具栏「AI生成」或右缘「AI 面板」打开右侧 **SimpleChat** 面板，点右上角 **⚙**：配置云端 Base URL / API Key / Model，或切换 Provider 为 Chrome 内置 AI（面板内查看状态与下载）。
4. 选中中心节点或任一节点（聊天工具只认真实激活节点），把节点文本改成要展开的主题；可选：在设置「知识库」标签页粘贴、上传资料或用「AI 扩写」扩充。
5. **云端聊天**：在 SimpleChat 中对话，OpenAI 兼容通道下模型可通过工具读取选中节点并在选中节点下添加子节点。**内置 AI**：在 ⚙ 选 Chrome 内置 AI 进行端侧对话（无改图工具，仅文字建议）。换其它思考模版请点工具栏最左侧「返回主页」重新选择。

## 开发说明

- 模型返回的 JSON 经常不合法，项目已用 [`jsonrepair`](https://www.npmjs.com/package/jsonrepair) 自动修复后再解析。
- 官方 `simple-mind-map` 的 `TouchEvent` 会在 `window` 上拦截全部触摸事件，导致 Ant Design Vue 等组件在移动端无法使用。本仓库使用 `src/plugins/TouchEvent.js`：触摸目标不在导图画布内则忽略。
- 路由：`/` → Home（同步加载），`/map` → Editor（路由懒加载）。Web 版使用 History 路由，Chrome 扩展内使用 Hash 路由；SimpleChat 面板首次打开时才懒加载挂载，之后常驻不卸载。

## 参考

- [SimpleChat](https://github.com/SimpleAI2026/SimpleChat)（右侧聊天面板 vendor 来源）
- [simple-mind-map 构造方法](https://wanglin2.github.io/mind-map-docs/api/constructor/constructor-methods.html#on-event-fn)
- [Ant Design Vue](https://ant.design/)
- [思考框架：九大思维模型](https://medium.com/vincent-chen/%E8%AE%80%E6%9B%B8%E5%BF%83%E5%BE%97-%E6%80%9D%E8%80%83%E7%9A%84%E6%A1%86%E6%9E%B6-%E4%BA%8C-%E4%B9%9D%E5%A4%A7%E6%80%9D%E7%B6%AD%E6%A8%A1%E5%9E%8B-e6e6d5ad568)
- [ProcessOn 思维导图模板](https://www.processon.com/template/mind_free)
- [ProcessOn 思维导图知识](https://www.processon.com/knowledge/mindmaptemplate)
