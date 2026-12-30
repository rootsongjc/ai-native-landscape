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
  面向编码智能体的动效设计技能：给一段创作简报，它自己写脚本、做动画、
  配乐卡点并审查成片，交付 1080p60 影片和可编辑源码。
author: Leonxlnx
ossDate: '2026-09-28T22:57:22Z'
status: tracked
---
## 简介
Cinetic Studio 是给 Claude Code、Codex 等编码智能体使用的动效设计技能。给一段简报，智能体就能完成一支完整影片的导演工作：策划方案、写脚本、绘制动画、配乐卡点，并在交付前审查导出结果。成片与生成它的源码一起交付，作品保持可编辑，而不是锁死在渲染文件里。技能通过 `npx skills add Leonxlnx/cinetic --skill cinetic-studio` 或 Claude Code、Codex 插件市场安装，附带动效设计指南、导演参考、交互式学习文件和一套 Remotion 工具包。
## 主要特性
- 导演指南把真实的动效设计方法教给智能体：图形叙事、发布导演、文字与特效规则、效果工具箱，以及定稿前的配乐审查。
- 本地 Python 工具链：Skia + HarfBuzz 做字形排版，OpenCV 做合成与光学跟踪，numpy/scipy 做节奏分析，Playwright 逐帧导出 Canvas 并做快门采样生成运动模糊。
- Phrasing 编辑器把每句台词对齐到配音波形，节奏审查工具定位剪辑里的"弱秒"。
- 离线评测套件（`evals/studio.py`）与 CI 在每次发布时校验合成器、排版、编码和导出审查。
## 使用场景
- 没有动效设计师的团队，用编码智能体为软件项目制作发布影片、功能演示和产品更新视频。
- 为落地页生成循环功能动画，为文档生成讲解片段。
- 把"交付一支宣传视频"变成智能体开发流程里可自动化的步骤，源码与应用代码一起入库。
## 技术细节
- MIT 许可；TypeScript/JavaScript 为主，工具层为 Python 3.10+（skia-python、uharfbuzz、numpy、scipy、opencv-python-headless），编码依赖 FFmpeg（libx264 与 ffprobe）。
- Canvas 渲染契约通过 `window.cinetic = { canvas, fps, frames, draw, ready, cuts }` 暴露；默认导出 1920×1080、60fps 渐进式 H.264，yuv420p，limited Rec.709。
- 附带面向存量项目的 Cinetic 2 Remotion 工具包、可运行的示例学习文件，以及能在本地构建并校验发布产物的检查流程。
- 2026 年 9 月启动，发布频繁、维护活跃；目前为单人维护项目，社区增长很快。
