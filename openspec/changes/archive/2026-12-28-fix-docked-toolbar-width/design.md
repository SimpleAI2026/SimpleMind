# Design

## Context

`public/app.css` 基础 `.toolbar`（第 99–108 行）是 `position: fixed; left: 50%; transform: translateX(-50%); width: auto` 的收缩包裹定位，背景边框在子元素 `.toolbar-inner`（`display: flex; max-width: calc(100vw - var(--space-4) * 2); overflow-x: auto`）上。因此面板未打开时外框本来就贴合按钮。

问题只出在 `@media (min-width: 960px)` 的停靠覆盖规则（第 819–828 行）：
- `.app-shell.ai-panel-open .toolbar` 强制 `width: calc(100vw - var(--ai-panel-effective-width) - var(--space-4) * 2)`，宽度接近整段可见画布。
- `.app-shell.ai-panel-open .toolbar-inner` 强制 `width: 100%` 撑满父级，而 flex 默认 `justify-content: flex-start`，于是背景框拉满全宽、按钮组挤在左侧。
- 父容器保留 `transform: translateX(-50%)`，只让「全宽外框」中心落在 `(100vw - panelW) / 2`，并没有让按钮组中心落在那里。

## Goals / Non-Goals

**Goals:**
- 按钮组放得下时，可见工具栏外框宽度紧贴首尾按钮跨度（只差 padding/border），且外框与按钮组一起以可见画布中心水平居中。
- 可见画布放不下按钮组时，外框不超过可见画布扣除两侧 `--space-4` 后的可用宽度，不盖住 AI 面板，内部横向滚动可达全部按钮。
- 不改按钮 DOM、分组与冻结顺序；不影响移动端 ≤600px 左上竖排与 `<960px` 覆盖式面板断点。

**Non-Goals:**
- 不改变 `--ai-panel-effective-width` 计算（`min(panelWidth, 100vw - 360px)`）、AI 面板自身宽度/停靠/覆盖策略或工具栏 `z-index`。
- 不把工具栏改成汉堡菜单/overflow 菜单，不重排按钮或拆成多条栏。

## Decisions

### D1. 父子两层都用 `width: max-content`，上限用 `max-width` 限制

将 `@media (min-width: 960px)` 内的两条规则改为：

```css
.app-shell.ai-panel-open .toolbar {
  left: calc((100vw - var(--ai-panel-effective-width)) / 2);
  width: max-content;
  max-width: calc(100vw - var(--ai-panel-effective-width) - var(--space-4) * 2);
  box-sizing: border-box;
}
.app-shell.ai-panel-open .toolbar-inner {
  width: max-content;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: auto;
}
```

- 为什么父级 `.toolbar` 用 `width: max-content`：固定定位元素在 `left` 确定、`width` 非 `auto` 时按指定宽度布局，`transform: translateX(-50%)` 减去自身实际（收缩后或限宽后）宽度的一半，使外框中心精确落在 `left`。保留原有 `translateX(-50%)` 无需改动 `transform` 或引入新偏移计算。
- 为什么子级 `.toolbar-inner` 也用 `width: max-content` 而不是 `width: 100%`：避免「父级 `max-content` 计算 + 子级百分比 `100%`」的不确定循环，让子级固有宽度直接等于按钮组 max-content 宽度；子级 `max-width: 100%` 在父级被 `max-width` 截断时把子级限制为父级宽度，`overflow-x: auto` 在 `.toolbar-inner` 上滚动按钮组（按钮/分组本身已有 `flex-shrink: 0`）。
- `.toolbar` 本身 `background: transparent; padding: 0`，可见白框完全由 `.toolbar-inner` 提供；父子宽度一致后，可见背景框与按钮组跨度只差自身 `padding`（左右各 `var(--space-3)`）和 `1px` 边框，左右对称。
- 备选「给 `.toolbar-inner` 加 `justify-content: center` 但仍拉满全宽」被否决：那只会把按钮居中在宽白条里，没有解决用户指出的「外框宽度比工具宽很多」，且内部出现横向滚动时左右内容容易被截断。

### D2. 测试策略

- `tests/app.css.spec.js`：在现有 AI 侧栏 CSS 用例中用括号配对提取器 `mediaBlock(css, '@media (min-width: 960px)')`（比非贪婪正则更稳）断言 `.app-shell.ai-panel-open .toolbar` 含 `width: max-content` 与对应 `max-width` 上限且不含旧的 `width: calc(100vw - var(--ai-panel-effective-width)`，断言 `.app-shell.ai-panel-open .toolbar-inner` 为 `width: max-content` + `max-width: 100%` + `overflow-x: auto`。
- 真实 Chrome（Playwright，临时脚本放 `/tmp`）对生产构建 `dist` 做几何测量：
  - `1440×900`、面板 400px：断言 `.toolbar`、`.toolbar-inner` 中心都在 `x=520`（±2px），外框宽与首尾按钮跨度之差 `< 40px`，`toolbar.right < panel.left`。
  - `1000×900`、面板偏好 720px（有效面板 640px，可见画布 360px）：断言外框宽 `≤ 329px`、中心 `x=180`（±2px）、不越面板左边界；把 `.toolbar-inner.scrollLeft` 设到最大值后最后一个「AI生成」按钮进入外框可视矩形内，且按钮 title 顺序与冻结序列一致。
  - 关闭面板后：中心回到视口 `50%`（`x=500` for 1000px）且外框仍贴合按钮组。
  - `390×844` 移动端：工具栏 `left` 为小边距、`.toolbar-inner` `flex-direction: column`，文档无横向滚动。
- 更新 `AGENTS.md`「UI 约束」段落，写明停靠态紧凑居中规则，防止后续再引入全宽 `width` 覆盖。

## Risks / Trade-offs

- **[可见画布很窄时按钮需要横向滑动才能看全]** → 这是既有设计（`.toolbar-inner` 本就设 `overflow-x: auto` 且禁止折叠进汉堡菜单），限宽后滚动区紧贴可见画布，不会伸到面板下方；通过 E2E 把 `scrollLeft` 拉满验证末尾按钮真实可见。
- **[归档与其他未归档变更冲突]** → delta 只用 `ADDED Requirements` 新名称 Requirement，归档只向主 `editor-toolbar` spec 追加该块，不改动 `工具栏锚点冻结` 等既有块；完成后可独立归档。

## Migration Plan

纯 CSS 增量修正，无数据或配置迁移。回滚只需恢复 `public/app.css` 的两条停靠工具栏宽度声明。
