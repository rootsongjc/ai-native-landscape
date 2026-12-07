---
name: T3 Code
slug: t3code
homepage: https://t3.codes
repo: https://github.com/pingdotgg/t3code
license: MIT
category: coding-devtools
subCategory: coding-agents
tags:
  - Coding Agent
  - Agent Orchestration
  - Claude Code
  - Vibe Coding
description: 开源的编程智能体控制面，通过桌面、Web 和手机上的统一界面，驱动本机已安装的 Claude Code、Codex 等智能体。
author: Ping.gg
ossDate: '2026-02-08T23:46:22Z'
status: tracked
---

## 简介

T3 Code 是一个开源的编程智能体控制面。它运行你机器上已安装并登录的智能体，并提供一个统一且快速的界面：可以在电脑上发起会话，再用手机批准下一步操作。它支持 Claude Code、Codex、Cursor、OpenCode、Kiro、Pi，以及任何兼容 ACP 的智能体。

## 主要特性

- **使用自己的订阅**：不转售 token，直接驱动你已登录的智能体
- **统一管理所有智能体**：可在会话中途切换模型，也可让一个智能体把任务交给另一个
- **桌面、Web 与手机**：一个服务端，所有客户端显示相同的会话，并提供 iOS 和 Android 应用
- **支持远程访问**：智能体可运行在任意机器上，通过局域网、Tailscale 或 T3 Connect 连接
- **内置 Git**：每个会话可使用独立的 worktree，审查 diff 后即可提交、推送并创建 Pull Request
- **重视性能**：持续度量响应速度，把掉帧当作缺陷处理

## 使用场景

- 在同一界面中管理多个编程智能体和并行任务
- 离开工位时用手机批准智能体的命令并跟进进度
- 在远程工作站或服务器上运行智能体，并从其他设备控制
- 用独立的 Git worktree 隔离并行的智能体工作，并以 Pull Request 交付

## 技术特点

- 采用客户端/服务端架构：`t3` 命令启动本地服务，桌面、Web 和移动客户端与之连接
- 除内置的智能体集成外，支持任何实现 Agent Client Protocol（ACP）的智能体
- 提供 macOS、Windows、Linux 桌面应用和命令行安装脚本，也可通过 `npx t3@latest` 直接运行
- 采用 MIT 许可证，允许以自有品牌 fork
