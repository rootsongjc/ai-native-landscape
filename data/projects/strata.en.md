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
  Strata is a local LLM inference runtime and model server for consumer hardware, with desktop and terminal apps for Windows, Linux, and macOS.
author: Niko1221
ossDate: '2026-09-24T16:40:20Z'
status: tracked
---

## Overview

Strata runs supported language models locally. It supports selected GGUF model variants and can use system RAM when model data does not fit in GPU memory. Hardware support and memory requirements vary by model, operating system, and GPU.

## Key features

- Desktop and terminal interfaces for setting up and running supported models on NVIDIA, AMD, and Intel GPUs or Apple Silicon.
- OpenAI- and Anthropic-compatible server APIs that let developer tools use a local model. The `strata connect` command generates client configuration and can check the connection with a prompt and a tool call.

See the [hardware support table](https://github.com/Niko1221/Strata/blob/main/README.md#hardware) and the [client connection guide](https://github.com/Niko1221/Strata/blob/main/docs/TERMINAL_LAUNCH.md#connect-your-apps-strata-connect).
