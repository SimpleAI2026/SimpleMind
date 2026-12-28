# Spec Delta

## MODIFIED Requirements

### Requirement: 右侧面板嵌入本地 SimpleChat
Editor 右侧 AI 面板 SHALL 嵌入本地 `src/components/SimpleChatSidebar.js`（包装 `<simple-chat>`，使用 `layout="panel"`）。包装器 SHALL 支持 `open`、部分 `config`（只传已定义字段，`null` 清除覆盖）、`tools`（经 `setTools()` 对账）、`storageKey`、`layout`、`position`、主题属性、`labels`、`features` 与 `onUploadFile`，且 `open` 变化只更新 `el.open`。Web Component 与宽度工具 SHALL 来自 vendored ESM `src/vendor/simplechat/simplechat.min.js`，不用 Yarn portal 或 npm `@simplechat/*`，同步 SHALL 在兄弟仓库执行 `cd ../SimpleChat && yarn build:min`。

#### Scenario: 打开右侧 AI 面板
- **WHEN** 用户打开 Editor 右侧 AI 面板
- **THEN** 面板内渲染 `layout="panel"` 的 `<simple-chat>`

#### Scenario: 宿主配置不补空字符串
- **WHEN** 宿主传入 `config: { systemPrompt: '提示', temperature: 0.6 }`
- **THEN** 包装器调用 `setConfig()` 的参数只含 `systemPrompt` 与 `temperature`，不包含 `apiKey`、`apiBaseUrl` 或 `model` 键

#### Scenario: 工具通过 setTools 对账
- **WHEN** `tools` 从 `[toolA_v1, toolB]` 更新为 `[toolA_v2]`（同名但 handler 已更新）
- **THEN** 包装器调用底层 `setTools()`，引擎中只保留本次列表管理的工具且 `toolA` 执行 `toolA_v2.handler`

#### Scenario: 开关面板不重跑配置与主题层
- **WHEN** 用户在 Chat ⚙ 保存非宿主覆盖字段后关闭再打开面板（`open` 属性变化）
- **THEN** 包装器只更新 `el.open`，不调用 `setConfig()` 或 `applyThemeCss()`，⚙ 保存的生效值不被旧 props 覆盖

#### Scenario: vendor 模块导出完整
- **WHEN** 加载 `src/vendor/simplechat/index.js` 与 `simplechat.min.js`
- **THEN** 模块导出 `SimpleChatElement`、宽度常量与 `clampSidebarWidth`/`loadSidebarWidth`/`saveSidebarWidth`，并导出 `listThemes`、`getTheme`、`getThemeCss`、`DEFAULT_MODEL`

### Requirement: 面板宽度可拖动
右侧聊天面板宽度 SHALL 可通过左缘 resize handle 拖动，范围 320–720px，并与 SimpleChat `--sc-width`、localStorage `simplechat:sidebar-width` 和宿主 `--ai-panel-width` 保持同步。宿主 `aside` 的实际宽度、`--ai-panel-width` 与内部面板填充宽度 MUST 一致，窄屏下不得超过视口宽度。

#### Scenario: 拖动后刷新
- **WHEN** 用户拖动面板宽度后刷新页面
- **THEN** 面板按 `simplechat:sidebar-width` 中保存的宽度恢复

#### Scenario: 带 phase 的 resize 事件同步宽度
- **WHEN** SimpleChat 发出 `sc-resize` 且 `detail` 为 `{ width: 560, phase: 'move' }` 及后续 `{ width: 600, phase: 'end' }`
- **THEN** 包装器向宿主发出的 `resize` 参数包含对应 `width` 与 `phase`，宿主面板宽度与 `--ai-panel-width` 即时更新为 600px

### Requirement: 面板默认收起并记忆开合
右侧 AI 面板 SHALL 默认收起。开合状态 SHALL 写入 localStorage `simplemind-ai-panel-open`；没有记录或值非法时 SHALL 视为关闭。面板关闭时 SHALL 显示边缘展开按钮。SimpleChat SHALL 保持首次打开才懒加载；首次挂载后关闭 SHALL 隐藏外层容器而不卸载 `<simple-chat>` 或将其移出 DOM，使正在进行的流式生成、草稿与当前会话不被关闭动作中止或重置。

#### Scenario: 首次访问
- **WHEN** 用户首次进入 Editor 且没有 `simplemind-ai-panel-open` 记录
- **THEN** 右侧 AI 面板处于收起状态

#### Scenario: 首次打开前不挂载 SimpleChat
- **WHEN** Editor 初始以收起状态挂载且从未打开过 AI 面板
- **THEN** 文档中尚不存在 `<simple-chat>` 元素

#### Scenario: 关闭面板不中止流式生成
- **WHEN** SimpleChat 正在流式回复时用户点击其头部关闭按钮
- **THEN** 面板隐藏、边缘展开按钮出现，`simplemind-ai-panel-open` 写入关闭值，且 `<simple-chat>` 仍连接在 DOM 中、引擎与当前流式任务未被销毁或停止

#### Scenario: 重新打开复用原实例与草稿
- **WHEN** 用户在输入框留有未发送草稿时关闭面板，随后点击边缘展开按钮重新打开
- **THEN** `<simple-chat>` 元素引用与关闭前相同，草稿文本、当前会话与消息列表保持不变

#### Scenario: 首次渲染完成后立即关闭不被拦截
- **WHEN** 面板刚完成首次打开渲染用户立即点击关闭按钮
- **THEN** 关闭正常生效且只触发一次 `update:open(false)` 和一次 `close` 回调，不依赖延时时间窗屏蔽事件

### Requirement: 云端配置归 Chat 设置所有
云端 `apiBaseUrl` / `apiKey` / `model`（OpenAI 兼容）SHALL 由 Chat 右上角 ⚙ 配置并写入 localStorage；宿主设置 SHALL NOT 再编辑这些字段，只可一次性迁移旧宿主值。该云端通道与内置 AI 通道相互分离。Built-in AI（Chrome Prompt API / Gemini Nano）SHALL 由 SimpleChat ⚙ 自带的 Chrome 内置 AI provider 面板提供；宿主 SHALL NOT 通过 `setHostSettingsSlot` 注入宿主 Nano 卡片。Chat ⚙ 还提供 Provider、主题与工具样式设置。当前 provider 为 `chrome-ai` 时，界面 SHALL 提示 Nano 不执行改图工具并引导使用 OpenAI 兼容通道。

#### Scenario: 配置云端模型
- **WHEN** 用户在 Chat 右上角 ⚙ 中填写 Base URL、Key 与 Model
- **THEN** 配置保存在 SimpleChat 的 localStorage 中，宿主设置面板不出现这些输入项

#### Scenario: 自动系统提示更新不清除已保存 Key
- **WHEN** 用户已在 Chat ⚙ 保存 `provider=openai`、Base URL、Model 与 API Key，随后因选中节点变化触发宿主系统提示更新或重开面板
- **THEN** 底层引擎解析出的 `apiKey` 仍为 ⚙ 保存的 Key、`provider` 仍为 `openai`，不会回落为无 Key 的 `chrome-ai`

#### Scenario: Nano 通道明示工具不可用且系统提示一致
- **WHEN** 当前 SimpleChat provider 为 `chrome-ai` 且宿主已注册两个改图工具
- **THEN** 输入区提示（`composerHint` 等可见提示）说明 Nano 不支持自动改图工具并需在 ⚙ 切换 OpenAI 兼容通道，同时宿主自动注入的系统提示不声称当前可直接调用工具改图，模型不会收到伪造的工具执行成功结果

### Requirement: 最小权限宿主工具
宿主 SHALL 只向 SimpleChat 注册 `get_selected_node`（读取真实选中节点）与 `add_child_nodes`（仅在真实激活的选中节点下写入子节点）两个工具。两个工具的 `handler` SHALL 在成功时返回纯结果对象，在失败时抛出带清晰中文/英文说明的 `Error`，以匹配 SimpleChat `ToolRegistry` 将异常记为 `error` 工具卡的契约。`add_child_nodes` MUST NOT 回退到已失效的右键遗留节点，MUST 在插入后恢复被自动切换的选中态至原父节点，且 MUST 对无效目标或非法子节点输入原子失败。

#### Scenario: 聊天调用工具
- **WHEN** SimpleChat 请求宿主工具列表
- **THEN** 只有 `get_selected_node` 与 `add_child_nodes`

#### Scenario: 读取真实 MindMapNode 字段
- **WHEN** 选中节点实例的 `getData()` 返回 `{ text: '根主题', note: '备注', nextSystemPrompt: '继续拆解', uid: 'u-1' }` 且该节点有两个子节点
- **THEN** `get_selected_node` resolve 为 `{ text: '根主题', note: '备注', nextSystemPrompt: '继续拆解', uid: 'u-1', childCount: 2 }`

#### Scenario: 多轮连续添加保持在原父节点下
- **WHEN** 用户选中「主题」后模型连续两次调用 `add_child_nodes`（第一次添加两个子节点，第二次未重新选择节点再添加一个子节点）
- **THEN** 第一次完成后选中态恢复为「主题」、系统提示中的当前节点仍为「主题」，两次新增的 3 个子节点都同级挂在「主题」下

#### Scenario: 右键遗留节点不成为隐藏目标
- **WHEN** 用户曾右键节点 A 后点击空白处清空了激活选中节点，随后调用 `add_child_nodes`
- **THEN** handler reject/抛出具说明的 `Error`，不向节点 A 插入任何子节点，且 SimpleChat 将该工具运行记为 `status: 'error'`

#### Scenario: 可选 expectedTargetUid 防止竞争误写
- **WHEN** 模型传入 `expectedTargetUid: 'u1'`，但调用时真实激活选中节点 uid 已变为 `u2`
- **THEN** handler 抛出提示「选中节点已变化，请重新读取」的错误且不调用插入命令；当 `expectedTargetUid` 省略或与当前选中 uid 一致且目标有效时才允许插入

#### Scenario: 非法目标或空白子项原子拒绝
- **WHEN** 目标不存在、目标属于其他脑图实例、目标为概要节点（`isGeneralization`），或 `children` 为空数组、超过 20 项、任一项不是对象或 `text` 去空白后为空
- **THEN** handler 抛出对应原因的 `Error` 且不执行插入命令，不生成「未命名」节点

#### Scenario: 写入结果真实可核对
- **WHEN** 在有效选中节点下成功插入 3 个子节点
- **THEN** handler resolve 为含 `added: 3`、插入的 `texts` 数组及父节点 `parentUid`/`parentText` 的结果对象；若底层未产生新增子节点则抛出错误而非误报成功

### Requirement: 聊天历史按导图隔离
聊天历史的 `storageKey` SHALL 绑定当前导图根节点 `uid`，格式为 `simplemind-chat-<uid>`；没有 uid 时 SHALL 使用 `simplemind-chat-default`。切换导图导致 `storageKey` 变化时 SHALL 通过 `<simple-chat>` 的 `storage-key` 属性触发隔离切换，SHALL NOT 用 Vue `:key` 强制卸载重建包装器而丢失已注册工具。

#### Scenario: 打开不同导图
- **WHEN** 用户打开根节点 uid 不同的导图
- **THEN** 聊天面板使用对应的 `simplemind-chat-<uid>` 历史

#### Scenario: storage-key 切换保留宿主工具
- **WHEN** `<simple-chat>` 的 `storage-key` 从导图 A 的键切换到导图 B 的键
- **THEN** 聊天界面加载导图 B 对应的历史，不残留导图 A 消息，且两个宿主工具仍已注册可调用

## ADDED Requirements

### Requirement: 设置命名空间与历史存储键解耦
SimpleChat 元素 SHALL 支持 `settings-storage-key` 属性与 `settingsStorageKey` 属性访问器，作为设置持久化命名空间；未设置或为空时 SHALL 回退使用 `storage-key`（兼容既有行为）。当历史 `storage-key` 改变而有效设置命名空间不变时，元素 SHALL 保留内存中的会话 `sessionApiKey` 并从共享设置键读取配置。本地包装器 SHALL 支持可选 `settingsStorageKey` prop 并同步为对应 attribute。SimpleMind SHALL 传入固定 `settings-storage-key="simplemind-simplechat"`，使所有导图共享一组 Chat ⚙ 设置与 API Key，同时历史仍按导图隔离；旧版按导图键保存的设置 SHALL 仅一次性迁移到共享键，且密钥不复制到多个按导图区分的设置键中。

#### Scenario: 跨导图共享设置与历史隔离
- **WHEN** 用户在导图 A 的 Chat ⚙ 保存 Base URL、Model、Provider 与 API Key（`rememberKey` 为 true 或 false 均可），随后切换到导图 B（`storage-key` 改变而 `settings-storage-key` 不变）
- **THEN** 导图 B 的底层引擎仍解析出相同的 Base URL、Model、Provider 与 API Key（`rememberKey=false` 时 Key 保留在元素内存 `sessionApiKey` 而非写入 localStorage），且聊天消息列表为导图 B 历史、不含导图 A 消息

#### Scenario: 缺省 settings-storage-key 向后兼容
- **WHEN** 第三方宿主只设置 `storage-key="app-a"` 而不设置 `settings-storage-key`
- **THEN** 设置仍从 `app-a:settings` 读写，行为与未支持该属性前一致

#### Scenario: 共享设置键不重复写入密钥副本
- **WHEN** 用户在共享 `settings-storage-key="simplemind-simplechat"` 下保存 `rememberKey: true` 的 API Key，并依次打开 3 张不同 uid 的导图
- **THEN** localStorage 中持久化该 API Key 的设置键只有 `simplemind-simplechat:settings`，不存在 3 个含该 Key 的 `simplemind-chat-*:settings` 副本

### Requirement: 本地包装器事件转发与控制接口
本地包装器 SHALL 通过原生事件监听在卸载时移除监听，并将 `settings`、`upload-error`、`stream-start`、`stream-end`、`error`、`thread-change` 以事件 `detail` 转发；`resize` 转发 `width` 与可选 `phase`。`expose` SHALL 提供 `getElement`、`setTheme`、`setToolStyle`、`getUiStyle`、`getToolStyle`、`setHostSettingsSlot`、`setUploadHandler`、`getWidth`、`setWidth`、`focusComposer`、`sendMessage`、`stop`、`newThread`、`selectThread` 与 `setTools`。`labels` 变化 SHALL 以合并覆盖更新且不重跑 `setConfig`，`features` 变化 SHALL 原地生效且不中断流式回复。

#### Scenario: 指定事件以 detail 转发
- **WHEN** 底层元素依次发出 `sc-stream-start`、`sc-stream-end`（`reason: 'done'`）、`sc-error`、`sc-thread-change` 和 `sc-settings`
- **THEN** Vue 包装器分别触发一次同名去掉 `sc-` 前缀的事件，回调参数等于对应 `CustomEvent.detail`

#### Scenario: labels 与 features 原地更新
- **WHEN** 宿主更新 `labels.placeholder` 与 `features.githubLink`（设为 `false`）而流式回复正在进行
- **THEN** 新占位文案与 GitHub 链接隐藏立即生效，流式生成、草稿与 `setConfig` 调用次数不受影响

#### Scenario: expose 方法透传底层能力
- **WHEN** 通过组件 ref 调用 `focusComposer()`、`sendMessage('你好')`、`stop()`、`newThread()`、`selectThread(id)` 与 `setTools(tools)`
- **THEN** 各方法调用底层同名方法并返回对应结果（组件未挂载时 `sendMessage` 返回可识别的未就绪/失败结果）

### Requirement: 面板停靠与覆盖布局避让
AI 面板宽度与画布、视口 SHALL 协同布局：在桌面停靠模式下（默认视口宽 `>= 960px`），面板实际占位宽度不得超过「视口宽减去最小可见画布宽（360px）」；在 `< 960px` 的中等或窄屏视口下 SHALL 采用覆盖式面板（宽度为 `min(var(--ai-panel-width), 100vw)`），画布容器保持全宽而不被挤成窄条。任何尺寸下页面 MUST NOT 因 AI 面板或导图 SVG 产生横向文档滚动条。

#### Scenario: 中等桌面视口与超宽面板
- **WHEN** 视口宽为 1000px、已保存面板宽度为 720px 时打开面板
- **THEN** 面板实际宽度不超过 640px（1000 - 360），可见画布容器宽度至少为 360px，内部 `<simple-chat>` 宽度与外层 `aside` 一致

#### Scenario: 窄屏覆盖式打开与关闭
- **WHEN** 视口宽为 800px（或 390px）时打开 AI 面板并随后关闭
- **THEN** 面板宽度不超过视口宽度，画布容器宽度保持为视口宽度，`document.documentElement.scrollWidth` 不超过 `window.innerWidth`；关闭后导图节点位于可见视口内
