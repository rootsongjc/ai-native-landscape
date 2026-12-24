---
name: Strata
slug: strata
repo: https://github.com/Niko1221/Strata
license: MIT
category: inference-serving
subCategory: inference-runtimes
tags:
  - Inference
  - Local AI
  - GGUF
description: >-
  Strata 是面向消费级硬件的本地大语言模型推理引擎和模型服务器，为 Windows、Linux 和 macOS 提供桌面应用与终端工具。
author: Niko1221
ossDate: '2026-09-24T16:40:20Z'
status: tracked
---

## 概述

Strata 在本地运行受支持的语言模型，可加载部分 GGUF 模型版本，并在模型数据无法全部放入显存时利用系统内存。硬件支持和内存需求取决于所用模型、操作系统和 GPU。

## 主要特性

- 可通过桌面应用或终端工具配置并运行受支持的模型，支持 NVIDIA、AMD、Intel 的部分 GPU 以及 Apple 芯片。
- 提供兼容 OpenAI 和 Anthropic 的服务端 API，供开发工具调用本地模型。`strata connect` 命令可生成客户端配置，并通过发送一条提示和一次工具调用检查连接。

详见[硬件支持列表](https://github.com/Niko1221/Strata/blob/main/README.md#hardware)和[客户端连接指南](https://github.com/Niko1221/Strata/blob/main/docs/TERMINAL_LAUNCH.md#connect-your-apps-strata-connect)。
