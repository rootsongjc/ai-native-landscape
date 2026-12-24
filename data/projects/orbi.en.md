---
name: Orbi
slug: orbi
homepage: https://orbi.build
repo: https://github.com/orbi-build/orbi
license: AGPL-3.0
category: coding-devtools
subCategory: coding-agents
tags:
  - Coding Agent
  - AI Agent
  - GitHub
  - Code Review
  - CI/CD
  - Release Automation
description: >-
  File an Issue. Get a release. Orbi turns GitHub Issues into reviewed, merged code and tagged releases: an AI agent
  writes the code, a separate review verifies it, and Orbi ships.
author: orbi-build
ossDate: '2026-08-24T16:08:33Z'
status: tracked
---

## Overview

File an Issue. Get a release. Orbi turns GitHub Issues into reviewed, merged code and tagged releases: an AI agent writes the code, a separate review verifies it, and Orbi ships. You label an Issue `ai-ready`; Orbi implements it in an isolated working copy, a second independent session reviews the PR against the Issue's acceptance criteria and repairs what fails, the code merges only after CI passes on the latest base, and a Release Issue tags and publishes the GitHub Release. The engine is AGPL-3.0 and free to self-host with your own model; the hosted Orbi Cloud has a 14-day free trial, no credit card needed.

## Key Features

- GitHub Issues as the task pool: the `ai-ready` label dispatches work, and Issues are the only state store, with no database, queue, or daemon
- Isolated delivery: each task gets its own feature branch and worktree, and the logs and PR share the same `run_id`
- Independent review and merge gates: a separate review session reviews the PR and fixes findings in the same session, and code merges only with CI green on the latest base
- Scheduled operation: a user scheduler timer, systemd on Linux and launchd on macOS, triggers a tick every 5 minutes
- Fail fast: a failure that cannot recover on its own marks the Issue `ai-blocked` for a human decision, with no silent fallback
- Traceable runs: every journal log and GitHub progress comment carries the same `run_id`
- Release on request: a Release Issue runs the release gates and publishes the tag and release notes

## Use Cases

- Turning well-specified GitHub Issues into reviewed and merged pull requests
- Keeping an AI-written change behind an independent review and CI before it reaches the protected branch
- Running an unattended delivery pipeline on your own infrastructure with your own model provider
- Publishing tagged GitHub Releases from a Release Issue

## Technical Details

- Written in Python and self-hosted from a repository checkout with `uv`; it requires Python 3.14 or later, GitHub CLI 2.99 or later, and the Pi coding agent with a working model provider
- The `orbi` CLI is also published on PyPI as `orbi-cli`; `orbi setup` checks authentication, labels, and scheduler units, and `orbi doctor` verifies deployment health
- The documented platform is a Linux systemd user session; the README lists the macOS launchd GUI session as not yet verified on real hardware
- A plugin for Claude Code, Cursor, and GitHub Copilot adds the `write-ai-ready-issue` and `suggest-ai-ready-issues` skills and the `/orbi:ship` and `/orbi:status` commands
- The hosted Orbi Cloud offers a 14-day free trial without a credit card
- Available under the GNU AGPL-3.0, with the Sustainable Use License v1.0 as an alternative

See the [upstream README](https://github.com/orbi-build/orbi/blob/b2d31386dfa16816787b746149a2ed41d2908f46/README.md) for the workflow, operations, and configuration.
