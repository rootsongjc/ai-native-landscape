---
name: CC Switch
slug: cc-switch
homepage: https://ccswitch.io
repo: https://github.com/farion1231/cc-switch
license: MIT
category: applications-products
subCategory: desktop-clients
tags:
  - Claude Code
  - Desktop App
  - MCP
  - Provider Management
  - Rust
description: 跨平台桌面应用，可为 Claude Code、Codex、Gemini CLI、OpenCode 等 AI 编程工具切换 API 供应商，并集中管理它们的 MCP 服务、Skills 和提示词。
author: farion1231
ossDate: '2025-08-04T14:16:16.000Z'
status: tracked
---

## 简介

CC Switch 是一款面向 AI 编程工具的桌面管理器。Claude Code、Codex、Gemini CLI 等工具各有自己的配置格式，切换 API 供应商通常要手动修改 JSON、TOML、YAML 或 `.env` 文件。CC Switch 把这些操作换成供应商卡片：选择预设、填入密钥、启用即可。切换时只改写连接信息（服务地址、密钥和模型），手动添加的插件、钩子、MCP 服务和其他设置保持不变。README 列出了十九个支持的工具，包括 Claude Code、Codex、Gemini CLI、OpenCode、OpenClaw、Hermes、Pi、Kimi Code、DeepSeek Harness、GitHub Copilot CLI 和 ZCode。

## 主要特性

- 供应商管理提供九十多个预设，涵盖 AWS Bedrock、NVIDIA NIM 和社区中转服务，可在主窗口或系统托盘中一键切换
- 切换模式下同一时间只有一个供应商生效；共存模式下多个供应商同时写入工具自身的配置，由用户在工具内选择模型
- 本地路由与故障转移：请求经由本地服务在 Anthropic Messages、OpenAI Chat Completions、OpenAI Responses 和 Gemini Native 格式之间转换，并配有故障转移队列和供应商健康监测
- 面向 Claude Code、Claude Desktop、Codex 和 Antigravity 的聚合模式，把多个供应商的模型放进同一个模型列表，每个请求发往所选模型所属的供应商
- 统一的 MCP 面板、可搜索 skills.sh 或 GitHub 仓库的 Skills 安装器，以及写入 CLAUDE.md、AGENTS.md 或 GEMINI.md 的分工具提示词库
- 从各工具的本地会话日志读取用量与配额，提供趋势图、全年热力图和逐请求日志
- 会话阅读视图把各工具的会话日志整理成大纲，按轮次汇总工具调用和失败步骤
- 「应用」页面显示各命令行工具的版本和安装位置，并可安装或升级
- 通过 WebDAV 或 S3 兼容存储进行云同步，用 Deep Link 导入供应商和 MCP 服务，界面支持八种语言

## 使用场景

- 在官方订阅与第三方或自托管服务地址之间切换 Claude Code 或 Codex，无需手动改配置文件
- 让多个编程工具共用同一份供应商列表、MCP 服务和 Skills
- 供应商出错时自动切换到下一个，或在同一个模型列表里混用多个供应商的模型
- 从本地会话日志回看智能体之前做了什么，包括改动了哪些文件、哪一步失败

## 技术特点

- 基于 Tauri 2 和 Rust 构建；支持 Windows 10 及以上、macOS 12 及以上，以及搭载 glibc 2.35+ 和 WebKitGTK 4.1 的 x86_64 或 ARM64 Linux
- 可通过 Homebrew cask、MSI 安装包或 deb、rpm、AppImage 包安装；macOS 版本已签名并经过 Apple 公证
- 首次改写某个配置文件前，CC Switch 会把原文件备份到 `~/.cc-switch/backups/live-first-write/`
- 工具遵循「最小侵入」设计：卸载 CC Switch 后现有配置仍然保留，各工具可以继续使用
