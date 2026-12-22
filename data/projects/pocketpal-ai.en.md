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
description: A mobile AI assistant that runs GGUF language models locally, with offline chat, voice input, and text-to-speech.
author: a-ghorbani
ossDate: '2024-08-25T08:14:11.000Z'
status: tracked
---

## Overview

PocketPal AI is an open-source assistant for Android and iOS that lets users choose which language model runs on their phone. It uses llama.cpp to run quantized GGUF models such as variants of Gemma, Qwen, and Llama. After a model is downloaded or imported, users can start a local chat without an account or internet connection. Features that fetch external content, such as web search, require network access when enabled.

## Key features

- **Model management.** Search for GGUF models on Hugging Face or import a file from local storage. Choose a quantization that fits the phone's available memory and storage. Gated downloads require a Hugging Face access token.
- **Personalized assistants.** Save a default model and system prompt as a Pal. Switch between Pals in the chat screen to reuse configurations for different tasks.
- **Voice input and playback.** Dictate messages using local Whisper speech recognition and listen to replies using supported on-device voices.
- **Benchmarks.** Compare generation speed in tokens per second and memory use. Sharing benchmark results to the public leaderboard is optional.

## Use cases and runtime

PocketPal suits offline drafting, private conversations with local models, and comparing quantized models on a real phone. The React Native app accesses llama.cpp through `llama.rn` for text generation and whisper.cpp through `whisper.rn` for dictation. Hardware acceleration depends on the device and backend, with CPU execution available as a fallback.

[Project README and user guide](https://github.com/a-ghorbani/pocketpal-ai#readme)
