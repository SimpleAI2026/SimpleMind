# Spec Delta

## ADDED Requirements

### Requirement: 导图保存防抖
编辑触发的导图持久化 SHALL 以 400 ms debounce 写入，相同 JSON SHALL 跳过写入，并在标签页隐藏、`pagehide` 或卸载时 flush。

#### Scenario: 连续编辑
- **WHEN** 用户连续编辑节点
- **THEN** 存储写入被合并，离开或隐藏页面前待写数据被保存

### Requirement: 重依赖按需加载
导出/导入插件（PDF、XMind、Markdown 等）与 pdfjs SHALL 动态加载；PDF worker SHALL 本地打包，PDF 文本累计达到上限后 SHALL 停止解析后续页；示例模板 SHALL 通过 `import.meta.glob` 按需加载。

#### Scenario: 首次打开应用
- **WHEN** 用户打开应用但未导出或上传 PDF
- **THEN** 入口 chunk 不包含 ExportPDF / XMind / markdown 解析器

### Requirement: 布局与监听不回退
`#mindMapContainer` SHALL 保持 `100vh`；TouchEvent 监听 SHALL 绑在 `mindMap.el` 上并使用 passive 监听，容器外触摸 SHALL 被忽略。

#### Scenario: 容器外触摸
- **WHEN** 触摸发生在导图容器之外的控件上
- **THEN** 触摸插件不处理该事件
