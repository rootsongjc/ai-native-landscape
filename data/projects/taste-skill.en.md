---
name: Taste Skill
slug: taste-skill
homepage: https://tasteskill.dev
repo: https://github.com/Leonxlnx/taste-skill
license: MIT
category: coding-devtools
subCategory: developer-utilities
tags:
  - Agent Skills
  - UI
  - Frontend
  - Web Design
description: >-
  A design skill that helps a coding agent design and build websites, portfolios, and dashboards from a brief and the
  project's own material: it chooses a layout direction, writes the copy, and checks the result in a real browser.
author: Leonxlnx
ossDate: '2026-02-19T21:44:05.000Z'
status: tracked
---

## Overview

Taste Skill helps a coding agent design and build websites, portfolios, and dashboards. Given a brief and the project's own material, the agent chooses a layout, writes the copy, and checks the result in a browser. The repository ships two skills: `design-taste-frontend` for design and `taste-copywriting` for web copy, navigation, and product states. The current 2.6 workflow can be installed with the `npx skills` CLI, as a Claude Code or Codex plugin, with Pi's package manager, or from a clone. It works with React, Vue, Svelte, and plain HTML and keeps the existing stack and design system.

## Key Features

- A style selector that starts from the task and the supplied material and proposes up to five directions, sampled from 56 site and 20 dashboard directions
- A writing guide that asks for the first sentence before the layout and ships inside both skills
- Offline design tools that run in Node and a local browser: inspect images, fonts, and clips; try real words on a photograph; build a color study or gradient from the subject; and draft a button at several widths
- A local browser check that renders the page in a local browser, takes screenshots and scroll samples at desktop and phone widths, and can record a short scroll as an animated WebP
- `--start` writes an opening HTML and CSS fragment with slots to fill, including optional phone navigation
- A compact package built with `tools/pack.mjs` that bundles the instructions, writing guide, style selector, design guides, and browser check, with no global installation, account, or API key

## Use Cases

- Building a site for an event, studio, or small business from a short brief and a poster or photograph
- Giving an agent a concrete direction for a landing page or dashboard instead of a generic request
- Redesigning an existing page, with the agent auditing the current page in a real browser before changing it
- Writing web copy, navigation labels, and product states with the copywriting skill alone

## Technical Details

- Installed with `npx skills add Leonxlnx/taste-skill --skill design-taste-frontend`, as the `taste-skill@taste-skill` plugin in Claude Code or Codex, with `pi install git:github.com/Leonxlnx/taste-skill`, or linked from a clone with `./install.sh`
- The scripts need Node 22 or newer and Chrome, Edge, or Chromium; set `CHROME_PATH` for a nonstandard browser location
- Working files are written under `.taste-skill/`; previews of client material stay local, and the documentation advises checking only trusted local projects
- The full repository adds the earlier kit, an asset library, and optional tools such as a consistency checker that renders at five widths and prints PASS, WARN, or FAIL per rule, a finish gate that also runs as a Claude Stop hook, a copy linter, and page-weight checks; the default 2.6 workflow runs without them
- Release ZIPs are published with SHA-256 checksums
