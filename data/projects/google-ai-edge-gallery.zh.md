---
name: Google AI Edge Gallery
slug: google-ai-edge-gallery
repo: https://github.com/google-ai-edge/gallery
license: Apache-2.0
category: applications-products
subCategory: chat-interfaces
tags:
  - Chat UI
  - On-device AI
  - Multimodal
  - LiteRT
description: 在设备上体验生成式 AI 模型的应用，支持对话、图片问答和音频转写。
author: google-ai-edge
ossDate: '2025-03-31T17:47:28.000Z'
status: tracked
---

## 简介

Google AI Edge Gallery 是 Google 开源的端侧生成式 AI 应用。它把不同任务做成独立演示，用户可以用同一台手机与模型对话、针对照片提问，或把录音转成文字。模型下载到设备后，相应任务可以离线运行。项目文档列出的移动端最低系统版本为 Android 12 和 iOS 17。

## 主要特性

- **对话和语音**。既可以键入消息，也可以通过端侧语音识别口述问题，还可以让应用用语音读出模型回复。
- **图像和音频**。Ask Image 支持拍照或从相册选图，再针对图像提问。Audio Scribe 可以把录音转成文字，也支持翻译。
- **提示词试验**。Prompt Lab 面向单轮任务，可以调整温度和 top-k 等生成参数，观察同一提示词在不同设置下的输出。
- **模型管理和基准测试**。可以从应用内的列表下载模型，也可以导入兼容模型，并在实际运行模型的设备上比较推理性能。

## 使用场景与运行方式

用户可以先在自己的手机上体验本地对话和图像分析，判断模型是否适合日常使用。开发者可以对比不同设备上的模型表现，验证提示词和交互方式，再决定是否集成到自己的应用中。Android 版本通过 Google LiteRT 生态中的 LiteRT-LM 执行受支持的本地模型。各演示可用的功能取决于所选模型和设备。

[项目 README](https://github.com/google-ai-edge/gallery#readme) · [Google 的 Gallery 端侧语音技术说明](https://developers.googleblog.com/on-device-speech-recognition-and-text-to-speech-in-google-ai-edge-gallery/)
