---
name: CC Switch
slug: cc-switch
homepage: https://ccswitch.io
repo: https://github.com/farion1231/cc-switch
license: MIT
category: applications-products
subCategory: desktop-clients
tags:
  - Claude Code
  - Desktop App
  - MCP
  - Provider Management
  - Rust
description: >-
  A cross-platform desktop app that switches API providers for Claude Code, Codex, Gemini CLI, OpenCode, and other AI
  coding tools, and manages their MCP servers, Skills, and prompts in one place.
author: farion1231
ossDate: '2025-08-04T14:16:16.000Z'
status: tracked
---

## Overview

CC Switch is a desktop manager for AI coding tools. Tools such as Claude Code, Codex, and Gemini CLI each keep their own configuration format, so switching API providers normally means hand-editing JSON, TOML, YAML, or `.env` files. CC Switch replaces that with provider cards: pick a preset, enter a key, and enable it. Switching rewrites only the connection details (endpoint, key, and model), so plugins, hooks, MCP servers, and other settings added by hand stay in place. The README lists nineteen supported tools, among them Claude Code, Codex, Gemini CLI, OpenCode, OpenClaw, Hermes, Pi, Kimi Code, DeepSeek Harness, GitHub Copilot CLI, and ZCode.

## Key Features

- Provider management with more than 90 presets, including AWS Bedrock, NVIDIA NIM, and community relays, and one-click switching from the main window or the system tray
- Switch mode, where one provider is active at a time, and coexist mode, where several providers are written into the tool's own configuration and the model is picked inside the tool
- Local routing and failover: requests pass through a local service that converts between Anthropic Messages, OpenAI Chat Completions, OpenAI Responses, and Gemini Native formats, with a failover queue and provider health monitoring
- Aggregation mode for Claude Code, Claude Desktop, Codex, and Antigravity, which puts models from several providers into one model list and sends each request to the provider of the chosen model
- A unified MCP panel, a Skills installer that searches skills.sh or GitHub repositories, and a per-tool prompt library that writes to CLAUDE.md, AGENTS.md, or GEMINI.md
- Usage and quota tracking read from each tool's local session logs, with trend charts, a full-year heatmap, and per-request logs
- A session reading view that turns each tool's session logs into an outline with per-turn summaries, tool calls, and failed steps
- An Apps page that shows each CLI tool's version and install location and can install or upgrade it
- Cloud sync through WebDAV or S3-compatible storage, deep links for importing providers and MCP servers, and eight interface languages

## Use Cases

- Moving a Claude Code or Codex install between the official subscription and third-party or self-hosted endpoints without editing config files
- Keeping one provider list, MCP servers, and Skills in sync across several coding tools
- Failing over to the next provider automatically, or mixing models from several providers in one model list
- Reading what an agent did in an earlier session from its local logs, including which files changed and which step failed

## Technical Details

- Built with Tauri 2 and Rust; runs on Windows 10 and later, macOS 12 and later, and Linux on x86_64 or ARM64 with glibc 2.35+ and WebKitGTK 4.1
- Installed from a Homebrew cask, an MSI installer, or deb, rpm, and AppImage packages; the macOS build is code-signed and notarized
- Before rewriting a configuration file for the first time, CC Switch backs up the original to `~/.cc-switch/backups/live-first-write/`
- The tools follow a minimal-intrusion design: uninstalling CC Switch leaves the last configuration in place, so the tools keep working
