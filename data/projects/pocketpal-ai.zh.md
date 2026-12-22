---
name: PocketPal AI
slug: pocketpal-ai
repo: https://github.com/a-ghorbani/pocketpal-ai
license: MIT
category: applications-products
subCategory: chat-interfaces
tags:
  - Chat UI
  - On-device AI
  - GGUF
  - llama.cpp
description: 在手机上本地运行 GGUF 语言模型的 AI 助手，支持离线对话、语音输入和朗读。
author: a-ghorbani
ossDate: '2024-08-25T08:14:11.000Z'
status: tracked
---

## 简介

PocketPal AI 是面向 Android 和 iOS 的开源助手，用户可以自行选择在手机上运行的语言模型。应用通过 llama.cpp 加载 GGUF 格式的量化模型，例如 Gemma、Qwen 和 Llama 的不同版本。下载或导入模型后，无需登录或联网即可进行本地对话。启用网页搜索等外部功能时，应用仍会按需联网。

## 主要特性

- **模型管理**。可以在应用内搜索并下载 Hugging Face 上的 GGUF 模型，也可以导入本地文件。可根据手机的可用内存和存储选择量化版本。下载受限模型需要提供 Hugging Face 访问令牌。
- **个性化助手**。把默认模型和系统提示词保存为一个 Pal，在聊天界面切换，方便为不同任务复用配置。
- **语音输入和朗读**。用端侧 Whisper 语音识别输入消息，也可以选择设备支持的本地语音来朗读回复。
- **基准测试**。查看每秒生成的 token 数和内存占用，在同一台手机上比较模型。用户可自行选择是否将结果分享到公开排行榜。

## 使用场景与运行方式

PocketPal 适合在无网络时起草文本、与本地模型进行私密对话，或比较不同量化版本在真实手机上的表现。应用基于 React Native，通过 `llama.rn` 调用 llama.cpp 生成文本，通过 `whisper.rn` 调用 whisper.cpp 识别语音。硬件加速取决于设备和后端，应用也可以回退到 CPU 运行。

[项目 README 和使用指南](https://github.com/a-ghorbani/pocketpal-ai#readme)
