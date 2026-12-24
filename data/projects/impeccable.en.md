---
name: Impeccable
slug: impeccable
homepage: https://impeccable.style
repo: https://github.com/pbakaus/impeccable
license: Apache-2.0
category: coding-devtools
subCategory: developer-utilities
tags:
  - Agent Skills
  - UI
  - Frontend
  - Dev Tools
description: >-
  A design skill and command-line detector for coding agents: 24 commands that steer, review, and finish front-end work,
  63 deterministic rules that flag generic AI-looking interfaces, and an optional hook that checks each UI file the agent edits.
author: pbakaus
ossDate: '2025-11-16T01:52:04.000Z'
status: tracked
---

## Overview

Impeccable gives a coding agent a vocabulary for design decisions. Instead of a vague request, a developer names a command and a target, such as `/impeccable critique the pricing cards`. The skill ships a playbook for each move and a deterministic detector that needs no LLM or API key. It works with Claude Code, Codex CLI, Gemini CLI, OpenCode, Pi, Hermes Agent, DeepSeek Harness, and other tools, and it started from Anthropic's `frontend-design` skill. It is strongest on interfaces that already exist: point it at a page or a component and iterate.

## Key Features

- Steer commands (`bolder`, `quieter`, `distill`, `colorize`, `typeset`, `layout`, `animate`, `delight`, `overdrive`) that each load a playbook for one design move
- `critique`, a scored UX review ranked by what to fix first, and `audit`, a technical report on accessibility, performance, theming, and responsive behavior with findings ranked P0 to P3
- A slop detector with 63 deterministic rules for repeated tells such as Inter for everything, purple-to-blue gradients, nested cards, and gray text on colored backgrounds
- Finish commands for the last pass before shipping: `polish`, `harden`, `clarify`, `adapt`, `optimize`, and `onboard`
- Live mode, which opens the running dev server with an overlay to pick an element and cycle through variants in place; it works with Vite, Next, SvelteKit, Astro, Nuxt, and plain HTML
- A design hook that scans every UI file the agent edits and hands the findings back before the agent calls the work done
- A CLI for CI and the terminal with GitHub Actions annotations, SARIF 2.1.0 for code scanning, and GitLab Code Quality output, plus a Chrome extension that overlays findings on a live page
- `init` writes `PRODUCT.md` from the code base and a few questions, and `document` captures an existing visual system in `DESIGN.md`

## Use Cases

- Improving an existing page or component with a specific instruction instead of a general request
- Getting a prioritized list of usability and accessibility problems before a release
- Blocking generic AI-looking patterns in pull requests through CI
- Keeping a design on-brand while an agent changes it, by describing the visual system in `DESIGN.md`

## Technical Details

- Installed with `npx impeccable install`, which detects the coding tools on the machine and asks whether to install per project or globally; scripts can pass `--providers=claude,codex,cursor`
- Also available as a Claude Code plugin, a VS Code extension for GitHub Copilot, a pinned Git submodule, or a manual copy that needs no Node
- Node is needed only for `npx`; the skill runs a self-contained engine binary that ships next to it or downloads once into `~/.impeccable/bin/`
- Skills are written to each tool's own folder, such as `.claude/skills/` for Claude Code, `.agents/skills/` for Codex CLI, and `.opencode/skills/` for OpenCode
- The design hook is wired differently per tool: a `PostToolUse` entry in `.claude/settings.json` for Claude Code, `.codex/hooks.json` for Codex CLI, a plugin for Hermes Agent and DeepSeek Harness, and an extension for Pi
- Working files live under `.impeccable/`; a new design fetches a set of visual directions from the impeccable.style catalog, and telemetry can be turned off with `npx impeccable telemetry off`
