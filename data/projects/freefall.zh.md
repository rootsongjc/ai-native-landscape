---
name: Freefall
slug: freefall
homepage: https://freefall.run/
repo: https://github.com/walidboulanouar/freefall
license: MIT
category: applications-products
subCategory: desktop-clients
tags:
  - AI Agent
  - Computer Use
  - Voice Control
  - macOS
description: >-
  开源语音与屏幕智能体，可在桌面应用中指引用户操作或代为执行，支持配置云端和自托管模型。
author: walidboulanouar
ossDate: '2026-12-15T00:03:35.000Z'
status: tracked
---
## 项目概览

Freefall 接收语音或文字指令，并根据当前屏幕判断操作的位置。macOS 菜单栏客户端支持按键说话，可在屏幕上显示即将操作的位置，也能朗读回复。滚动、切换标签页等常用指令可以直接执行，需要理解屏幕内容的任务则交给所选的规划模型。

## macOS 交互模式

- **引导（Guide）**：讲解步骤并高亮相关控件，用户可跟随指引自行操作。
- **试运行（Dry-run）**：预览计划执行的操作及其目标位置。
- **后台（Background）**：在目标应用中执行任务，优先使用 macOS 辅助功能接口，鼠标指针保持原位，用户可以继续使用其他应用。
- **接管（Drive）**：启用后可使用实际的鼠标和键盘。用户可以通过移动鼠标或按键中止当前任务。

## 架构与模型选择

Swift 客户端采集屏幕画面和音频，通过 WebSocket 连接 Python 服务。规划模型将任务拆成具体操作，独立的决策后端负责判断某一步是否完成等简短检查。Freefall 可接入 OpenAI、Anthropic、Gemini 或 OpenRouter，也可通过 Ollama、vLLM 等连接自托管模型。通过已安装并登录的 Codex CLI，它还可以用用户的 ChatGPT 订阅进行任务规划。

隐私模式将画面采集和辅助功能查询限制在指定应用内。macOS 上的按键语音可交由另行安装的 whisper.cpp 服务在本机转写。转写和规划分别在哪里执行，取决于用户选择的后端。内置的演示模型可用于离线体验交互流程。

## 适用场景与平台

- 在不熟悉的应用里跟随屏幕引导找到设置项，或在执行前预览操作位置。
- 用语音完成滚动、切换标签页、输入短文本等日常桌面操作。
- 通过 MCP 将 Freefall 接入 Claude Code 或 Codex，让工作流观察桌面或转交用户指定的任务。

macOS 客户端需要搭载 Apple 芯片并运行 macOS 14 或更高版本。Windows 和 Linux 客户端处于预览阶段。[项目文档](https://github.com/walidboulanouar/freefall/blob/67d375713405aab12cea4bc5eadab121d822af71/README.md) · [发行版本](https://github.com/walidboulanouar/freefall/releases)
