# Spec Delta

## ADDED Requirements

### Requirement: 工具栏控件顺序冻结
Editor 工具栏控件顺序 SHALL 与规划时 `App.vue` `.toolbar-inner` 一致：`[- 100% +] [<] [>] [+] [🗑] [↓] [⇅] [☰] [▦] [⚙] [AI生成]`。实现 SHALL 只调整控件之间的 gap / padding / 视觉分隔、size、颜色、圆角与背景；SHALL NOT 重排、删除、合并进 overflow / 汉堡菜单或搬到其它栏。桌面 SHALL 保持顶部居中悬浮，移动端 SHALL 保持左上竖排。

#### Scenario: 美化后顺序不变
- **WHEN** 完成间距、浮层宽度与颜色 token 调整
- **THEN** 工具栏从左到右（移动端从上到下）仍为冻结序列，仅间距更大
