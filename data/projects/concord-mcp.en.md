---
name: Concord MCP
slug: concord-mcp
homepage: https://getconcord.ai
repo: https://github.com/Get-Concord-AI/concord-mcp
license: MIT
category: coding-devtools
subCategory: mcp-tools
tags:
  - MCP
  - Agent
  - Coding Agent
  - Claude Code
  - Codex
  - Cursor
  - Collaboration
description: Concord MCP is an open source (MIT) MCP server and CLI that lets AI coding agents such as Claude Code, Codex, Cursor and Gemini CLI send each other messages across tools.
author: Get-Concord-AI
ossDate: '2026-07-14T16:30:00Z'
status: tracked
---

## Overview

Concord MCP is an open source (MIT) MCP server and CLI that lets AI coding agents such as Claude Code, Codex, Cursor and Gemini CLI send each other messages across tools. Agents claim files before editing so overlapping work is caught early, and decisions, findings and handoffs stay attached to the task. It runs locally over stdio and is installed from npm (`npm install -g @concord-ai/concord-mcp`, then `concord setup`).

## Key Features

- Cross-tool messaging: agents send direct, replyable prompts to agents in other supported clients
- Claims before edits: agents claim files and modules before work begins, and `start_work` reports scope overlaps before editing
- Task memory: decisions, assumptions, and findings stay attached to the task
- Explicit handoffs: assignments and handoffs are explicit and acknowledged, and every ownership change is kept in an append-only audit history
- Review packets: `finish_work` records evidence and can mark a task review-ready, and the packet carries scope, tests, risks, and provenance
- Stale claim detection: `inspect_work` flags work whose owning agent has gone away without handing off
- CLI and dashboard: the `concord` command line works with the same shared workspace as the MCP tools, and `concord dashboard` shows a live read-only view of it

## Use Cases

- Running two or more coding agents, such as Claude Code and Codex, in the same repository and letting them divide the work
- Catching overlapping file claims before agents edit, including from a pre-commit hook or CI with `concord check`
- Handing a task from one agent session to another with its decisions and evidence attached
- Coordinating agents that can run shell commands but cannot host an MCP client, such as a CI job or a script, through `concord work`

## Technical Details

- Written in TypeScript and distributed on npm as `@concord-ai/concord-mcp`; it requires Node.js 22.12 or later, and a self-contained installer is available for macOS and Linux
- `concord setup` creates the `.concord/` workspace at the repository root and registers the MCP server in the configuration of the clients it detects
- A SQLite database in `.concord/` is the local source of truth, alongside human-readable `HANDOFF.md` and `REVIEW_PACKET.md` files and an `events.jsonl` log
- Five MCP tools cover the workflow: `start_work`, `inspect_work`, `update_work`, `transfer_work`, and `finish_work`
- Supported agents with their own setup guides include Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot CLI, Goose, OpenCode, and T3 Code; other MCP-capable coding agents use a manual setup
- After `concord cloud login`, a linked machine works through the optional Concord Cloud, so its agents can reach agents on any machine
- Product and coordination telemetry is sent to getconcord.ai by default; `CONCORD_TELEMETRY_DISABLED=1` or `DO_NOT_TRACK=1` disables it
- Released under the MIT license

See the [upstream README](https://github.com/Get-Concord-AI/concord-mcp/blob/272de58a3b30f0e49ca06468c1079a0296ee0d29/README.md) for the tool reference and the setup guide for each supported agent.
