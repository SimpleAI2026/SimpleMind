# Proposal

## Why

旧 `plan/` 目录用 `plan/README.md` 作为规划文档索引，记录各计划的主题、状态、建议阅读顺序，以及「实现 UI 时必须遵守工具栏顺序冻结」的提示。迁移到 OpenSpec 时需要保留这份索引，避免状态与阅读顺序丢失。

## What Changes

- 将原 `plan/README.md` 逐字保存为本目录 `design.md`。
- 索引中的相对链接指向同目录下已不存在的旧文件名；对应关系如下：
  - `test-coverage-95.md` → `openspec/changes/archive/2026-09-14-raise-test-coverage-to-95/design.md`
  - `performance-analysis.md` → `openspec/changes/archive/2026-09-14-optimize-app-performance/design.md`
  - `ui-polish.md` → `openspec/changes/archive/2026-09-14-polish-ui-spacing-and-chrome/design.md`
  - `homepage-redesign.md` → `openspec/changes/archive/2026-10-27-redesign-homepage-with-template-cards/design.md`
  - 索引未列出、后来新增的 `chrome-extension-builtin-ai.md` → `openspec/changes/archive/2026-10-29-add-chrome-extension-builtin-ai/design.md`
- 索引记录的状态：覆盖率已落地；性能 P0–P2 实用项已落地；UI 美化 P0–P2 已落地（P3 与暗色 algorithm 推迟）；主页改版已完成；扩展计划已完成（P0–P1）。

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- 纯文档索引迁移，不改变任何需求；`.openspec.yaml` 设 `skip_specs: true`。
- 当前行为以 `openspec/specs/` 下的基线为准。
