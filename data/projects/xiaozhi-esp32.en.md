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
description: >-
  Real-time voice and multimodal AI interaction system for smart hardware — official open-source ESP32 reference
  implementation and open protocols with MCP control.
author: '78'
ossDate: '2024-08-31T10:08:16.000Z'
status: tracked
---

## Introduction

XiaoZhi AI is a real-time voice and multimodal AI interaction system for smart hardware, and `78/xiaozhi-esp32` (MIT License) is its official open-source ESP32-family hardware reference implementation and communication protocol specification repository. Devices connect by default to the official [xiaozhi.me](https://xiaozhi.me) cloud agent platform or to custom self-hosted backends via documented open protocols. Tutorials, hardware selection guides, and development guides are available at [docs.xiaozhi.me](https://docs.xiaozhi.me/en/).

## Key Features

- Offline wake-word detection (ESP-SR) and streaming ASR + LLM + TTS voice interaction; AEC-capable hardware supports real-time full-duplex interaction
- Open communication protocols: `MQTT + UDP` encrypted audio streaming (production default), `WebSocket` (development and debugging), and OTA firmware bootstrap
- Dual-side MCP control: device-side MCP for local peripherals (volume, LEDs/lighting, servos/motors, GPIO, on-demand camera capture) and cloud-side MCP for external tools
- Supports 7 ESP32-family chip platforms (`ESP32`, `ESP32-C3`, `ESP32-C5`, `ESP32-C6`, `ESP32-S3`, `ESP32-S31`, `ESP32-P4`) across a wide range of open-source and commercial development boards, with prebuilt firmware binaries published per board and display variant (see [releases/latest](https://github.com/78/xiaozhi-esp32/releases/latest))
- OLED/LCD display and emotion rendering, power management, Wi-Fi hotspot and BluFi (BLE) provisioning, and 41 display interface languages

## Use Cases

- Desktop voice assistants and expressive AI companion robots
- Talking plush toys and interactive storytellers
- Smart home voice and MCP device control
- Multimodal AI hardware prototyping and open-source embedded education

## Technical Highlights

- C/C++ firmware architecture built on `ESP-IDF` (`v6.0.1+`, `release/v6.1` recommended), integrating ESP-SR wake-word detection and Opus audio encoding/decoding
- Device-cloud split architecture: audio front-end, display rendering, camera capture, and peripheral MCP run on the microcontroller, while speech/vision models, memory, persona, and LLM orchestration run in the cloud or custom backend
- Documented open protocol specifications (`MQTT + UDP`, `WebSocket`, `OTA`, and device-side `MCP`) under the MIT license, with tutorials and development guides at [docs.xiaozhi.me](https://docs.xiaozhi.me/en/)
