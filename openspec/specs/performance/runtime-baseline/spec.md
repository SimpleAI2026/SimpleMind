# performance/runtime-baseline Specification

## Purpose

记录性能优化计划已落地、后续改动不得回退的运行时与加载约束。依据当前 `src/storage.js`、`src/const.js`、`src/parser.js`、`src/plugins/TouchEvent.js`、`public/app.css` 与性能归档记录。

## Requirements

### Requirement: 导图保存防抖
编辑触发的导图持久化 SHALL 通过 `scheduleMindMapSave` 以 400 ms debounce 写入，相同内容 SHALL 跳过写入，并在标签页隐藏、`pagehide` 或卸载时 flush。

#### Scenario: 连续编辑节点
- **WHEN** 用户连续编辑节点
- **THEN** 写入被合并为至多每 400 ms 一次，离开或隐藏页面前待写数据被保存

### Requirement: 重依赖按需加载
导出 / 导入插件（PDF、XMind、Markdown 等）SHALL 动态加载；PDF worker SHALL 从本地打包资源加载，抽取文本达到长度上限后 SHALL 停止解析后续页；示例模板 SHALL 通过 `import.meta.glob` 按需加载。

#### Scenario: 未使用导出功能
- **WHEN** 用户打开应用但没有导出 PDF / XMind
- **THEN** 对应插件不在入口 chunk 中执行

### Requirement: 布局与触摸监听不回退
`#mindMapContainer` SHALL 保持 `100vh` 高度。TouchEvent 监听 SHALL 绑在脑图容器元素上并使用 `{ passive: true }`；触摸目标不在容器内时 SHALL 被忽略。

#### Scenario: 在设置控件上触摸
- **WHEN** 触摸发生在导图容器之外的 Ant Design 控件上
- **THEN** 触摸插件不处理该事件，控件可正常交互
