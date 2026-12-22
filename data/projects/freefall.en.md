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
  An open-source voice and screen agent that guides users through desktop apps or acts on their behalf, with configurable hosted and self-hosted models.
author: walidboulanouar
ossDate: '2026-12-15T00:03:35.000Z'
status: tracked
---
## Overview

Freefall is a desktop agent that takes spoken or typed instructions and uses the current screen to decide where to act. The macOS menu bar app supports push-to-talk, shows its intended target on screen, and can read replies aloud. Everyday commands such as scrolling or switching tabs can run directly. Tasks that require interpreting the screen go to the configured planning model.

## Interaction modes on macOS

- **Guide** explains a step and highlights the relevant control so you can follow it yourself.
- **Dry-run** shows the actions Freefall plans to take and where they would land.
- **Background** operates on the target app while you work in another app. It uses macOS accessibility actions where available and keeps your pointer in place.
- **Drive** uses the real pointer and keyboard after you enable the mode. You can interrupt the current task by taking over either input device.

## Architecture and model options

The Swift client captures screen frames and audio and connects to a Python service over WebSocket. The planner turns a task into individual actions. A separate decision backend handles short checks, such as whether a step is complete. Freefall can use hosted models from OpenAI, Anthropic, Gemini, or OpenRouter, and self-hosted models through Ollama, vLLM, or a compatible endpoint. It can also invoke an installed Codex CLI as a planner through the user's ChatGPT plan.

Private mode limits capture and accessibility lookups to the selected app. On macOS, push-to-talk audio can be transcribed on the same computer through a separately installed whisper.cpp server. Where transcription and planning happen depends on the selected backends. The built-in Demo model provides a scripted way to try the interaction offline.

## Use cases and availability

- Find a setting in an unfamiliar app with visual guidance, or preview where an automated action would land before enabling execution.
- Control routine desktop actions by voice, such as scrolling, switching tabs, and entering short text.
- Connect Freefall to Claude Code or Codex over MCP when a workflow needs to observe the desktop or hand off a user-directed task.

The macOS app requires Apple silicon and macOS 14 or later. Windows and Linux clients are available in preview. [Project documentation](https://github.com/walidboulanouar/freefall/blob/67d375713405aab12cea4bc5eadab121d822af71/README.md) · [Releases](https://github.com/walidboulanouar/freefall/releases)
