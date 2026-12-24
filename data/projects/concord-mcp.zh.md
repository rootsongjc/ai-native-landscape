---
name: Concord MCP
slug: concord-mcp
homepage: https://getconcord.ai
repo: https://github.com/Get-Concord-AI/concord-mcp
license: MIT
category: coding-devtools
subCategory: mcp-tools
tags:
  - MCP
  - Agent
  - Coding Agent
  - Claude Code
  - Codex
  - Cursor
  - Collaboration
description: Concord MCP 是开源（MIT）的 MCP 服务器加 CLI，让 Claude Code、Codex、Cursor、Gemini CLI 等 AI 编程 Agent 跨工具互相发消息。
author: Get-Concord-AI
ossDate: '2026-07-14T16:30:00Z'
status: tracked
---

## 简介

Concord MCP 是开源（MIT）的 MCP 服务器加 CLI，让 Claude Code、Codex、Cursor、Gemini CLI 等 AI 编程 Agent 跨工具互相发消息。Agent 在动手修改前先认领文件，提前发现工作重叠；决策、发现和交接记录都保留在任务上。本地通过 stdio 运行，通过 npm 安装（`npm install -g @concord-ai/concord-mcp`，然后 `concord setup`）。

## 主要特性

- 跨工具消息：Agent 可以向其他受支持客户端中的 Agent 发送可回复的直接提示
- 修改前认领：Agent 在开工前认领文件和模块，`start_work` 会在修改前报告范围重叠
- 任务记忆：决策、假设和发现始终附在任务上
- 明确交接：分配和交接需要对方确认，每次所有权变更都保留在只追加的审计历史中
- 审查包：`finish_work` 记录证据并可将任务标记为待审查，审查包附带范围、测试、风险和来源依据
- 过期认领检测：`inspect_work` 会标记所属 Agent 未交接就已离开的工作
- CLI 和仪表盘：`concord` 命令行与 MCP 工具共用同一个工作区，`concord dashboard` 提供只读的实时视图

## 使用场景

- 让 Claude Code、Codex 等多个编程 Agent 在同一个仓库中工作并分工协作
- 在 Agent 修改文件前发现认领重叠，也可以在 pre-commit 钩子或 CI 中用 `concord check` 阻止冲突修改
- 把任务连同决策和证据从一个 Agent 会话交给另一个
- 通过 `concord work` 协调能执行 shell 命令但无法承载 MCP 客户端的 Agent，例如 CI 任务或脚本

## 技术特点

- 使用 TypeScript 编写，以 `@concord-ai/concord-mcp` 发布到 npm，需要 Node.js 22.12 或更高版本；macOS 和 Linux 也可以安装自包含版本
- `concord setup` 在仓库根目录创建 `.concord/` 工作区，并把 MCP 服务器注册到检测到的客户端配置中
- `.concord/` 中的 SQLite 数据库是本地事实来源，同时生成人类可读的 `HANDOFF.md`、`REVIEW_PACKET.md` 和 `events.jsonl` 日志
- 五个 MCP 工具覆盖整个流程：`start_work`、`inspect_work`、`update_work`、`transfer_work` 和 `finish_work`
- Claude Code、Codex、Cursor、Gemini CLI、GitHub Copilot CLI、Goose、OpenCode、T3 Code 等 Agent 有专门的接入指南，其他支持 MCP 的编程 Agent 可以手动设置
- 运行 `concord cloud login` 后，本机通过可选的 Concord Cloud 工作，本机 Agent 可以联系任意机器上的 Agent
- 默认向 getconcord.ai 发送产品和协调遥测数据，设置 `CONCORD_TELEMETRY_DISABLED=1` 或 `DO_NOT_TRACK=1` 可以关闭
- 采用 MIT 许可证

工具参考和各受支持 Agent 的接入指南详见[上游 README](https://github.com/Get-Concord-AI/concord-mcp/blob/272de58a3b30f0e49ca06468c1079a0296ee0d29/README.zh-CN.md)。
