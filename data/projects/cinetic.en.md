---
name: Cinetic
slug: cinetic
homepage: null
repo: https://github.com/Leonxlnx/cinetic
license: MIT
category: agents
subCategory: agent-frameworks
tags:
  - Agent Framework
  - Dev Tools
  - Motion Design
description: >-
  A motion design skill for coding agents: give it a brief for a launch film,
  feature demo or explainer, and it writes the script, animates the artwork,
  cuts to music and checks the export, delivering a 1080p60 film with
  editable source code.
author: Leonxlnx
ossDate: '2026-09-28T22:57:22Z'
status: tracked
---
## Overview
Cinetic Studio is a motion design skill for coding agents such as Claude Code and Codex. Given a short brief, the agent directs a complete film: it plans the treatment, writes the script, animates the artwork, cuts to music and reviews the export before delivery. Each film ships together with the code that produced it, so the result stays editable instead of locked in a render. The skill is installed with `npx skills add Leonxlnx/cinetic --skill cinetic-studio` or through the Claude Code and Codex plugin marketplaces, and comes with a motion design guide, direction references, interactive studies and a bundled Remotion kit.
## Key Features
- Direction guides that teach agents real motion design practice: graphic storytelling, launch direction, type and VFX rules, an effects toolbox and pre-picture-lock scoring.
- Local Python toolchain for lettering with shaped outlines (Skia + HarfBuzz), compositing and optical tracking (OpenCV), timing analysis (numpy/scipy), and frame-by-frame Canvas export through Playwright with shutter sampling for motion blur.
- A Phrasing editor for timing each word of a line against a voice recording, plus pace review tools that locate weak seconds in an edit.
- An offline eval suite (`evals/studio.py`) and CI that verify the compositor, lettering, encoding and export review on every release.
## Use Cases
- Producing launch films, feature demos and product update videos for software projects without a motion designer.
- Generating looping feature animations for landing pages and explainer sequences for documentation.
- Adding "deliver a promo video" as an automatable step in an agent-driven development workflow, with the source checked in next to the app code.
## Technical Details
- MIT licensed; authored in TypeScript and JavaScript with a Python 3.10+ tool layer (skia-python, uharfbuzz, numpy, scipy, opencv-python-headless) and FFmpeg with libx264 and ffprobe for encoding.
- The Canvas render contract exposes `window.cinetic = { canvas, fps, frames, draw, ready, cuts }`; exports default to 1920×1080 at 60 fps progressive H.264, yuv420p, limited Rec.709.
- Includes the Cinetic 2 Remotion kit for existing projects, worked example studies, and release checks that build and verify the published downloads locally.
- Started September 2026, actively maintained with frequent releases; currently a single-maintainer project with a fast-growing community.
