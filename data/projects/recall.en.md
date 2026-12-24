---
name: Recall
slug: recall
homepage: https://recall-org.github.io/Recall/
repo: https://github.com/recall-org/Recall
license: MIT
category: rag-knowledge
subCategory: agent-memory-context
tags:
  - Memory
  - Local-first
  - Session Search
  - MCP
description: Recall indexes AI coding sessions on your computer so you can search past conversations across tools and recover the context behind coding decisions.
author: recall-org
ossDate: '2026-04-09T09:43:56Z'
status: tracked
---

## Overview

Recall is a local-first tool for finding the conversation behind a coding decision. It incrementally indexes sessions from tools such as Claude Code, Codex, and OpenCode in a local SQLite database. The terminal UI and CLI support full-text search across projects and let you read matching messages in context. Local search works offline without an API key.

## Working with past sessions

- Resume a supported local session in its original tool, or hand off context to another installed tool to start a new session. An imported copy alone cannot resume the original session.
- Connect a trusted coding agent to Recall's read-only MCP server to search the existing index and retrieve original messages. The MCP server does not refresh the index itself, and an agent can send retrieved messages to its model provider.
- View token usage when the source records token counts, or export session data as JSONL.

See the [upstream README](https://github.com/recall-org/Recall/blob/2d5c6182f56b3337189bbed7cfd0606dc32974d2/README.md) for supported tools and the limits of each integration.
