---
name: gstack
slug: gstack
homepage: null
repo: https://github.com/garrytan/gstack
license: MIT
category: coding-devtools
subCategory: coding-agents
tags:
  - Agent Skills
  - Code Review
  - Claude Code
  - Coding Agent
description: >-
  A pack of skills for Claude Code, Codex CLI, and other coding agents that reviews diffs for blocking bugs, tests changes
  in a real browser, guards against destructive commands, and opens pull requests that carry their own check record.
author: garrytan
ossDate: '2026-03-11T21:22:45.000Z'
status: tracked
---

## Overview

gstack is a set of slash-command roles for coding agents. Inside Claude Code, Codex CLI, and other hosts it adds `/office-hours`, which questions an idea and writes a design doc; `/autoplan`, which runs plan reviews; `/review`, which looks for bugs in a diff that would pass CI and break production; `/qa`, which reproduces bugs in a real browser and adds a regression test; and `/gstack-ship`, which runs tests and a review panel and opens a pull request whose body shows what was checked. A guard hook warns about or blocks destructive shell commands. The project publishes its evaluations, measured against the same model running without gstack, and removes skills that show no gain.

## Key Features

- `/review` reads an existing diff for production bugs, fixes the obvious ones, and asks about the rest; a second-model review runs when the other host's CLI (Codex or Claude Code) is signed in and outside reviews are enabled
- `/gstack-ship` runs tests, a multi-reviewer panel, and a docs check, then opens a PR with a check record
- `/qa` tests a site, API, CLI, job, or webhook in a real browser, reproduces bugs, fixes the cause, and adds a regression test
- `/office-hours`, `/autoplan`, `/plan-ceo-review`, and `/plan-eng-review` take an idea through a design doc and plan reviews before code is written
- A destructive-command guard registered as a `PreToolUse` hook on Bash and PowerShell; `/careful`, `/freeze`, and `/unfreeze` belong to the default skill set
- A default Core-10 install that keeps passive frontmatter to about 2,153 tokens, with opt-in packs for design, release, ops, and other skills
- Install targets for Claude Code and OpenAI Codex CLI at full support, and experimental targets for OpenCode, Gemini CLI, GitHub Copilot CLI, OpenClaw, Hermes Agent, and others

## Use Cases

- Reviewing a local diff before pushing, with the blocking bugs fixed and the judgment calls raised as questions
- Testing an agent's change against a running site and getting a regression test for the bug it found
- Shipping a pull request that records which tests, reviews, and checks ran
- Keeping an agent from running destructive shell commands

## Technical Details

- Distributed as a Git repository of skills plus compiled local tools; `./setup` needs Git and Bun, with Node.js also required on Windows
- For Claude Code, `./setup` links the Core-10 skills into `~/.claude/skills/` and adds two hooks to `~/.claude/settings.json`; a Claude Code plugin can be installed from the `garrytan/gstack` marketplace instead
- For Codex CLI, `./setup --host codex` installs under `${CODEX_HOME:-~/.codex}/skills/` and skills are invoked with `$` mentions, such as `$review`
- Telemetry is off unless opted in; the update check and second-model reviews are on by default and each can be turned off with one setting
- Evaluation plans and results are published in the separate `garrytan/gstack-evals` repository
