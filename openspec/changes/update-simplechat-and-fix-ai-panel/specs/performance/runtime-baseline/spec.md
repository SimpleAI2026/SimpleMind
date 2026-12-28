# Spec Delta

## ADDED Requirements

### Requirement: 窗口与容器尺寸变化驱动脑图重算
系统 SHALL 监听窗口 `resize` 并通过 `ResizeObserver` 监听 `#mindMapContainer` 尺寸变化，在 DOM 布局更新后合并调度脑图 `resize()`。同一动画帧内的连续变化 MUST 合并为至多一次尺寸重算，且 MUST NOT 伪造派发全局 `window` resize 事件。容器实际宽或高为 0 时 MUST 跳过本次 `mindMap.resize()`；尺寸恢复为非零后再触发重算。编辑器卸载时 MUST 断开 observer、移除窗口监听并取消未执行的帧/定时任务。重算后导图 SVG 像素尺寸与容器尺寸一致，关闭面板后根节点及导图主体位于可见视口内。

#### Scenario: 窗口缩放后关闭 AI 面板仍能看到导图
- **WHEN** 用户在 1440×900 打开 AI 面板后将浏览器窗口缩至 390×844（或 800×700），随后关闭 AI 面板
- **THEN** 稳定后 `#mindMapContainer` 内 `<svg>` 的宽高等于容器可见宽高，文档无横向滚动条，默认未平移状态的根节点完整落在当前视口可视区域内

#### Scenario: 连续容器尺寸通知按帧合并
- **WHEN** 面板拖动或窗口变化在同一动画帧内触发多次容器尺寸回调
- **THEN** 该帧内 `mindMap.resize()` 至多执行一次，且执行时读取到的是最新 DOM 布局尺寸

#### Scenario: 零尺寸容器不调用脑图 resize
- **WHEN** 容器处于隐藏或宽高为 0 的中间布局状态并触发尺寸通知
- **THEN** 不调用 `mindMap.resize()`、不抛出「容器元素el的宽高不能为0」错误；当容器恢复非零尺寸后再次调度并完成有效重算

#### Scenario: 离开编辑器清理尺寸监听
- **WHEN** 已存在待执行的 resize 帧任务时离开 Editor 路由
- **THEN** observer 被 `disconnect`、窗口监听被移除、待执行帧被取消，卸载后不再调用已销毁脑图的 `resize()`
