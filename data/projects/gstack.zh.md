---
name: gstack
slug: gstack
homepage: null
repo: https://github.com/garrytan/gstack
license: MIT
category: coding-devtools
subCategory: coding-agents
tags:
  - Agent Skills
  - Code Review
  - Claude Code
  - Coding Agent
description: 面向 Claude Code、Codex CLI 等编程智能体的技能包：审查代码差异中的阻塞性缺陷、在真实浏览器里测试改动、拦截破坏性命令，并提交附带检查记录的 Pull Request。
author: garrytan
ossDate: '2026-03-11T21:22:45.000Z'
status: tracked
---

## 简介

gstack 是一组以斜杠命令形式提供给编程智能体的角色。在 Claude Code、Codex CLI 等宿主中，它提供 `/office-hours`（质疑想法并撰写设计文档）、`/autoplan`（运行方案评审）、`/review`（找出能通过 CI 却会在生产环境出问题的缺陷）、`/qa`（在真实浏览器中复现问题并补充回归测试）和 `/gstack-ship`（运行测试和评审小组，提交正文写明检查内容的 Pull Request）。一个守卫钩子会对破坏性 Shell 命令发出警告或直接拦截。项目公开自己的评测，对照组是同一模型在不使用 gstack 时的表现，没有显示收益的技能会被移除。

## 主要特性

- `/review` 阅读现有代码差异，查找生产环境缺陷，修复明显的问题，其余的提请用户决定；在另一宿主的命令行（Codex 或 Claude Code）已登录且开启外部评审时，会自动加入第二模型评审
- `/gstack-ship` 运行测试、多评审员小组和文档检查，然后提交带有检查记录的 PR
- `/qa` 在真实浏览器中测试网站、API、CLI、任务或 Webhook，复现问题、修复原因并补充回归测试
- `/office-hours`、`/autoplan`、`/plan-ceo-review` 和 `/plan-eng-review` 在写代码之前，先让一个想法经过设计文档和方案评审
- 破坏性命令守卫以 `PreToolUse` 钩子形式作用于 Bash 和 PowerShell；`/careful`、`/freeze` 和 `/unfreeze` 属于默认技能集
- 默认安装 Core-10，被动加载的 frontmatter 约 2,153 个 Token；设计、发布、运维等技能通过可选的包按需启用
- Claude Code 和 OpenAI Codex CLI 为完整支持，OpenCode、Gemini CLI、GitHub Copilot CLI、OpenClaw、Hermes Agent 等为实验性支持

## 使用场景

- 推送之前审查本地代码差异，自动修复阻塞性缺陷，把需要权衡的问题以提问形式列出
- 让智能体的改动在运行中的网站上得到验证，并为发现的问题留下回归测试
- 提交一份记录了测试、评审和检查过程的 Pull Request
- 防止智能体执行破坏性的 Shell 命令

## 技术特点

- 以技能仓库加本地编译工具的形式分发；`./setup` 需要 Git 和 Bun，Windows 上还需要 Node.js
- 在 Claude Code 中，`./setup` 把 Core-10 技能链接到 `~/.claude/skills/`，并向 `~/.claude/settings.json` 写入两个钩子；也可以改用 `garrytan/gstack` 市场中的 Claude Code 插件
- 在 Codex CLI 中，`./setup --host codex` 安装到 `${CODEX_HOME:-~/.codex}/skills/`，技能通过 `$` 引用调用，例如 `$review`
- 遥测默认关闭，需主动开启；更新检查和第二模型评审默认开启，各自可通过一个设置关闭
- 评测计划与结果发布在独立的 `garrytan/gstack-evals` 仓库
