---
name: Xiaozhi ESP32
slug: xiaozhi-esp32
homepage: https://xiaozhi.me/
repo: https://github.com/78/xiaozhi-esp32
license: MIT
category: applications-products
subCategory: chat-interfaces
tags:
  - Chatbot
  - MCP
  - Multimodal
  - Audio
  - Edge AI
description: 面向智能硬件的实时语音与多模态 AI 交互系统，官方开源 ESP32 系列硬件端参考实现与开放通信协议（支持设备端与云端 MCP 控制）。
author: '78'
ossDate: '2024-08-31T10:08:16.000Z'
status: tracked
---

## 简介

小智 AI（XiaoZhi AI）是面向智能硬件的实时语音与多模态 AI 交互系统，`78/xiaozhi-esp32`（MIT 许可证）是其官方开源 ESP32 系列硬件端参考实现与通信协议规范仓库。设备默认可接入官方云控制台 [xiaozhi.me](https://xiaozhi.me)，也可基于开放通信协议对接自建服务端；硬件选型、固件烧录与开发指南详见官方文档站 [docs.xiaozhi.me](https://docs.xiaozhi.me/zh/)。

## 主要特性

- 支持离线语音唤醒（ESP-SR）与 ASR + LLM + TTS 流式语音交互；具备 AEC 的硬件可实现实时全双工对话
- 开放通信协议：生产环境默认采用 `MQTT + UDP` 加密音频流，开发调试支持 `WebSocket`，并提供 OTA 配置与升级接口
- 双侧 MCP 控制：支持设备端 MCP（本地音量、灯光/LED、舵机/电机、GPIO、按需拍照）与云端 MCP 外部工具扩展
- 支持 `ESP32`、`ESP32-C3`、`ESP32-C5`、`ESP32-C6`、`ESP32-S3`、`ESP32-S31`、`ESP32-P4` 共 7 款芯片平台，适配多款开源与成品开发板（按板型与屏幕规格发布预编译固件，支持列表见 [releases/latest](https://github.com/78/xiaozhi-esp32/releases/latest)）
- 支持 OLED/LCD 屏幕与表情显示、电源管理、Wi-Fi 热点与 BluFi（蓝牙）配网，提供 41 种界面语言

## 使用场景

- 桌面语音助手与陪伴机器人
- 会说话的毛绒玩具与互动故事机
- 智能家居语音与 MCP 设备控制
- 多模态 AI 硬件原型验证与开源嵌入式学习

## 技术特点

- 基于 C/C++ 与 `ESP-IDF`（要求 `v6.0.1+`，推荐 `release/v6.1`）构建固件，集成 ESP-SR 离线唤醒引擎与 Opus 音频编解码
- 端云协同架构：单片机侧负责音频前端处理、表情显示、按需拍照与外设 MCP 控制，语音/视觉识别、记忆、角色与大模型编排运行于云端或自建后端
- MIT 开源许可，提供标准化开放协议规范（`MQTT + UDP`、`WebSocket`、`OTA` 与设备端 `MCP`），开发与接入文档见 [docs.xiaozhi.me](https://docs.xiaozhi.me/zh/)
