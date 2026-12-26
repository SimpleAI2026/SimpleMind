# Verification

## 构建体积

| 构建 | 入口 | gzip |
| --- | --- | --- |
| 优化前 Web（f00eb26） | 1,276.67 kB | 385.33 kB |
| 优化后 Web | 473.26 kB | 155.03 kB |
| 优化后 Chrome 扩展 | 473.89 kB | 155.11 kB |

入口及首屏静态依赖的 gzip 预算固定为 200 kB。Web 与扩展构建均通过 `scripts/check-bundle.mjs`，Editor、SimpleChat 与次要内置 AI 模块位于独立按需 chunk。

## 测试与覆盖率

- `yarn test`：23 个测试文件，227 条用例全部通过。
- `yarn coverage`：227 条用例全部通过，但覆盖率命令未通过。

| 范围 | Lines | Statements | Functions | Branches |
| --- | --- | --- | --- | --- |
| 当前配置（含 vendored SimpleChat） | 98.52% | 98.52% | 59.32% | 86.23% |
| 仅应用代码（统计时排除 src/vendor，未修改配置） | 99.22% | 99.22% | 99.61% | 92.50% |

优化前基线 f00eb26 的覆盖率同样未达标：lines/statements 92.59%、functions 40.36%、branches 88.84%。主要缺口来自 `src/vendor/simplechat/simplechat.min.js`。未修改覆盖率阈值或排除规则。

## 浏览器检查

- 使用生产预览并禁用缓存：Home 仅请求入口脚本；进入 Editor 后请求 Editor；首次打开 AI 面板才请求 SimpleChat；关闭后再次打开未重复请求。
- 使用无头 Chrome 自动检查桌面 1440px 与移动端 390px，以及默认、mint、暗色主题：Home、主题下拉、工具栏、设置 Modal、AI Prompt Modal、卡片视图、右键菜单、AI 面板开合、桌面面板拖拽及返回 Home。未发现横向溢出或页面异常；控制台仅有 Chrome 内置 AI 不可用相关警告。
- Chromium 148 成功加载 `dist-extension/`，扩展页面可打开 Home、Editor 和 AI 面板。未实际点击浏览器工具栏上的扩展图标。
- 以上为自动化浏览器检查，不是人工逐项手测。窄屏（≤720px）AI 侧栏保留设计 D8 规定的现有宽度规则。
