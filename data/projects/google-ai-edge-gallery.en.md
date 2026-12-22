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
description: An app for trying generative AI models on your device through chat, image questions, and audio transcription.
author: google-ai-edge
ossDate: '2025-03-31T17:47:28.000Z'
status: tracked
---

## Overview

Google AI Edge Gallery is Google's open-source app for trying generative AI on a device you already own. It packages different tasks as demos, so you can try the same phone as a chat assistant, ask a model about a photo, or turn a recording into text. Once the model is available on the device, supported tasks can run offline. The project documents Android 12 and iOS 17 as the minimum versions for the mobile app.

## Key features

- **Chat and voice.** Type a message or dictate it using on-device speech recognition. The app can also read out replies with text-to-speech.
- **Image and audio.** Ask Image accepts a photo from the camera or photo library. Audio Scribe turns voice recordings into text and can translate them.
- **Prompt Lab.** Try single-turn prompts and adjust generation settings such as temperature and top-k to see how they affect the output.
- **Model management.** Browse and download models, import a compatible model, and run benchmarks on the device to compare model performance on the hardware that will actually run it.

## Use cases and runtime

Users can try local chat or photo analysis before deciding whether a model is useful on their phone. Developers can test prompts and compare model behavior across devices before integrating a model into their own app. The Android implementation uses LiteRT-LM for supported local model paths in Google's LiteRT ecosystem. Features available in a given demo depend on the selected model and device.

[Project README](https://github.com/google-ai-edge/gallery#readme) · [Google's guide to on-device speech in Gallery](https://developers.googleblog.com/on-device-speech-recognition-and-text-to-speech-in-google-ai-edge-gallery/)
