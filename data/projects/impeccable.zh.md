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
description: 面向编程智能体的设计技能与命令行检测器：24 个指令用于引导、审查和收尾前端工作，63 条确定性规则用于识别千篇一律的 AI 风格界面，另有可选钩子检查智能体编辑的每个界面文件。
author: pbakaus
ossDate: '2025-11-16T01:52:04.000Z'
status: tracked
---

## 简介

Impeccable 让编程智能体拥有一套表达设计决策的词汇。开发者不必提出笼统的要求，而是给出指令和目标，例如 `/impeccable critique the pricing cards`。技能为每种操作附带一份行动手册，并内置一个不依赖大模型和 API 密钥的确定性检测器。它可在 Claude Code、Codex CLI、Gemini CLI、OpenCode、Pi、Hermes Agent、DeepSeek Harness 等工具中使用，最初源自 Anthropic 的 `frontend-design` 技能。它最适合已经存在的界面：指定一个页面或组件，然后逐步迭代。

## 主要特性

- 引导类指令（`bolder`、`quieter`、`distill`、`colorize`、`typeset`、`layout`、`animate`、`delight`、`overdrive`），每个指令对应一种设计操作的专属手册
- `critique` 是带评分的可用性评审，按优先级排列待修复项；`audit` 是覆盖可访问性、性能、主题和响应式的技术报告，问题按 P0 到 P3 分级
- 「AI 味」检测器包含 63 条确定性规则，识别诸如到处使用 Inter 字体、紫蓝渐变、卡片套卡片、彩色背景上的灰字等常见痕迹
- 收尾类指令用于上线前的最后一轮：`polish`、`harden`、`clarify`、`adapt`、`optimize` 和 `onboard`
- 实时模式在运行中的开发服务器上叠加一层浮层，选中元素后原地切换不同方案；支持 Vite、Next、SvelteKit、Astro、Nuxt 和纯 HTML
- 设计钩子扫描智能体编辑的每个界面文件，在智能体宣布完成之前把问题反馈回去
- 面向 CI 和终端的命令行工具，可输出 GitHub Actions 注解、供代码扫描使用的 SARIF 2.1.0 和 GitLab Code Quality 报告；另有 Chrome 扩展可在真实页面上叠加显示问题
- `init` 根据代码库和几个问题生成 `PRODUCT.md`，`document` 把现有视觉体系记录到 `DESIGN.md`

## 使用场景

- 用具体的指令改进已有页面或组件，而不是笼统地提要求
- 发布前拿到一份按优先级排序的可用性与可访问性问题清单
- 在 CI 中阻止千篇一律的 AI 风格模式进入代码库
- 智能体修改界面时保持品牌一致，方法是用 `DESIGN.md` 描述现有视觉体系

## 技术特点

- 通过 `npx impeccable install` 安装，安装器会检测机器上的编程工具，并询问按项目安装还是全局安装；脚本中可传入 `--providers=claude,codex,cursor`
- 也可作为 Claude Code 插件、面向 GitHub Copilot 的 VS Code 扩展、固定版本的 Git 子模块使用，或手动复制（无需 Node）
- 只有 `npx` 需要 Node；技能本身运行一个自包含的引擎二进制文件，随技能一同分发，或一次性下载到 `~/.impeccable/bin/`
- 技能写入各工具自己的目录，例如 Claude Code 的 `.claude/skills/`、Codex CLI 的 `.agents/skills/` 和 OpenCode 的 `.opencode/skills/`
- 设计钩子在各工具中的接入方式不同：Claude Code 是 `.claude/settings.json` 中的 `PostToolUse` 条目，Codex CLI 是 `.codex/hooks.json`，Hermes Agent 和 DeepSeek Harness 是插件，Pi 是扩展
- 工作文件存放在 `.impeccable/` 下；开始新设计时会从 impeccable.style 目录获取一组视觉方向，遥测可通过 `npx impeccable telemetry off` 关闭
