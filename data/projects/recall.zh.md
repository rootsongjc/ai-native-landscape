---
name: Recall
slug: recall
homepage: https://recall-org.github.io/Recall/
repo: https://github.com/recall-org/Recall
license: MIT
category: rag-knowledge
subCategory: agent-memory-context
tags:
  - Memory
  - Local-first
  - Session Search
  - MCP
description: Recall 在本机索引 AI 编码会话，可跨工具搜索历史对话，找回编码决策背后的上下文。
author: recall-org
ossDate: '2026-04-09T09:43:56Z'
status: tracked
---

## 概览

Recall 是一款本地优先的工具，用于查找编码决策背后的对话。它将 Claude Code、Codex、OpenCode 等工具的会话增量索引到本地 SQLite 数据库。通过终端界面或命令行可以跨项目全文搜索，并查看匹配消息的上下文。本地搜索支持离线使用，无需 API 密钥。

## 如何利用历史会话

- 在原工具中继续受支持的本地会话，或将上下文交给另一款已安装的工具以开启新会话。仅有导入的副本不足以恢复原会话。
- 将受信任的编码智能体接入 Recall 的只读 MCP 服务，即可检索现有索引和读取原始消息。MCP 服务不会自行刷新索引；接入的智能体可能把检索到的消息发送给其模型提供方。
- 如果来源工具记录了 token 数，可查看用量；也可将会话数据导出为 JSONL。

支持的工具和集成限制详见[上游 README](https://github.com/recall-org/Recall/blob/2d5c6182f56b3337189bbed7cfd0606dc32974d2/README.zh-CN.md)。
