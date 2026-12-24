---
name: Orbi
slug: orbi
homepage: https://orbi.build
repo: https://github.com/orbi-build/orbi
license: AGPL-3.0
category: coding-devtools
subCategory: coding-agents
tags:
  - Coding Agent
  - AI Agent
  - GitHub
  - Code Review
  - CI/CD
  - Release Automation
description: 提一个 Issue，拿到一个版本。Orbi 把 GitHub Issue 变成经过评审、已合并的代码和打好标签的版本：AI agent 写代码，另一个独立会话做评审，Orbi 负责合并和发布。
author: orbi-build
ossDate: '2026-08-24T16:08:33Z'
status: tracked
---

## 简介

提一个 Issue，拿到一个版本。Orbi 把 GitHub Issue 变成经过评审、已合并的代码和打好标签的版本：AI agent 写代码，另一个独立会话做评审，Orbi 负责合并和发布。给 Issue 打上 `ai-ready` 标签后，Orbi 在隔离的工作副本里实现，独立评审按 Issue 的验收标准检查 PR 并修复问题，只有在最新基线上 CI 通过才合并，最后由 Release Issue 打标签并发布 GitHub Release。引擎以 AGPL-3.0 开源，自托管免费；托管版 Orbi Cloud 可免费试用 14 天，不用绑卡。

## 主要特性

- GitHub Issue 就是任务池：`ai-ready` 标签负责派活，GitHub Issue 是唯一的状态存储，没有数据库、队列或守护进程
- 隔离交付：每个任务有自己的特性分支和 worktree，日志和 PR 都关联同一个 `run_id`
- 独立审查加合并门禁：独立审查会话审查 PR 并在同一会话内修复问题，只有在最新基线上 CI 通过才会合并
- 定时运行：用户级调度 timer（Linux 为 systemd，macOS 为 launchd）每 5 分钟触发一次 tick
- fail fast：无法自行恢复的失败会把 Issue 标记为 `ai-blocked`，交给人工决策，不做静默回退
- 全程可观测：每条 journal 日志和 GitHub 进度评论都携带同一个 `run_id`
- 按需发版：Release Issue 触发发版门禁，由 Orbi 打 tag 并发布 release notes

## 使用场景

- 把描述清楚的 GitHub Issue 变成经过评审并已合并的 PR
- 让 AI 写出的改动先经过独立审查和 CI，再进入受保护分支
- 在自己的基础设施上用自己的模型提供方运行无人值守的交付流水线
- 通过 Release Issue 发布打好标签的 GitHub Release

## 技术特点

- 使用 Python 编写，通过 `uv` 从仓库检出目录自托管，要求 Python 3.14 或更高版本、GitHub CLI 2.99 或更高版本，以及配置好可用模型提供方的 Pi 编程 Agent
- `orbi` CLI 也以 `orbi-cli` 的名称发布到 PyPI；`orbi setup` 检查认证、标签和调度器单元，`orbi doctor` 检查部署健康状态
- 文档支持的运行环境是 Linux 的 systemd 用户会话；README 将 macOS 的 launchd GUI 会话标注为尚未在真机上验证
- 提供 Claude Code、Cursor 和 GitHub Copilot 插件，添加 `write-ai-ready-issue`、`suggest-ai-ready-issues` 两个 skill 和 `/orbi:ship`、`/orbi:status` 命令
- 托管版 Orbi Cloud 提供 14 天免费试用，无需绑定信用卡
- 采用 GNU AGPL-3.0 许可证，Sustainable Use License v1.0 是可选择的替代许可

工作流程、运维和配置详见[上游 README](https://github.com/orbi-build/orbi/blob/b2d31386dfa16816787b746149a2ed41d2908f46/README.zh-CN.md)。
