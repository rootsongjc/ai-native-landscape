---
name: T3 Code
slug: t3code
homepage: https://t3.codes
repo: https://github.com/pingdotgg/t3code
license: MIT
category: coding-devtools
subCategory: coding-agents
tags:
  - Coding Agent
  - Agent Orchestration
  - Claude Code
  - Vibe Coding
description: >-
  An open-source control plane for coding agents that drives Claude Code, Codex, and other agents installed on your
  machine from one interface on desktop, web, and phone.
author: Ping.gg
ossDate: '2026-02-08T23:46:22Z'
status: tracked
---

## Overview

T3 Code is an open-source control plane for coding agents. It runs the agents already installed and signed in on your machine and puts them behind one fast interface, so you can start a thread at your desk and approve the next step from your phone. It works with Claude Code, Codex, Cursor, OpenCode, Kiro, Pi, and any ACP-compatible agent.

## Key Features

- **Bring your own subscriptions**: it does not resell tokens; it drives the agents you are already signed in to
- **Every agent in one place**: switch models in the middle of a thread, or let one agent hand a task to another
- **Desktop, web, and phone**: one server, with every client showing the same threads, including iOS and Android apps
- **Remote ready**: run agents on any machine and connect over the local network, Tailscale, or T3 Connect
- **Git built in**: each thread can work in its own worktree; review the diff, then commit, push, and open a pull request
- **Performance as a feature**: responsiveness is measured, and a dropped frame is treated as a bug

## Use Cases

- Managing several coding agents and parallel tasks from a single interface
- Approving agent commands and following progress from a phone while away from the desk
- Running agents on a remote workstation or server and controlling them from other devices
- Isolating concurrent agent work in separate Git worktrees and shipping it as pull requests

## Technical Details

- Client/server architecture: the `t3` command starts a local server that the desktop, web, and mobile clients connect to
- Supports any agent that implements the Agent Client Protocol (ACP), alongside built-in provider integrations
- Distributed as a desktop app for macOS, Windows, and Linux, a command-line installer, and `npx t3@latest`
- MIT licensed, with forks permitted under their own branding
