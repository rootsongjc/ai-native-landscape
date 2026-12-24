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
description: 帮助编程智能体设计和搭建网站、作品集与仪表盘的技能：根据简述和项目自有素材选择版式方向、撰写文案，并在真实浏览器中检查成品。
author: Leonxlnx
ossDate: '2026-02-19T21:44:05.000Z'
status: tracked
---

## 简介

Taste Skill 帮助编程智能体设计和搭建网站、作品集与仪表盘。给定一份简述和项目自己的素材，智能体会选择版式、撰写文案，并在浏览器中检查成品。仓库包含两个技能：用于设计的 `design-taste-frontend` 和用于网页文案、导航与产品状态文案的 `taste-copywriting`。当前的 2.6 工作流可以通过 `npx skills` 命令行、Claude Code 或 Codex 插件、Pi 的包管理器，或从克隆的仓库安装。它支持 React、Vue、Svelte 和纯 HTML，并保留现有的技术栈和设计体系。

## 主要特性

- 风格选择器从任务和给定素材出发，提出最多五个方向，取样自 56 种网站方向和 20 种仪表盘方向
- 写作指南要求先写出第一句话再排版，并包含在两个技能中
- 在 Node 和本地浏览器中运行的离线设计工具：检视图片、字体和视频片段；在照片上试排真实文案；从主体提炼配色或渐变；以多种宽度试做按钮
- 本地浏览器检查在 Chrome 中渲染页面，在桌面和手机宽度下截取屏幕截图和滚动采样，并可把一小段滚动录制成动态 WebP
- `--start` 生成带有待填槽位的开头 HTML 和 CSS 片段，包含可选的手机导航
- 用 `tools/pack.mjs` 构建的精简包，打包了指令、写作指南、风格选择器、设计指南和浏览器检查，无需全局安装、账号或 API 密钥

## 使用场景

- 根据一段简短的描述和一张海报或照片，为活动、工作室或小商家搭建网站
- 为落地页或仪表盘给智能体一个具体的方向，而不是笼统的要求
- 重新设计已有页面，让智能体先在真实浏览器中审视当前页面，再动手修改
- 单独使用文案技能撰写网页文案、导航标签和产品状态文案

## 技术特点

- 安装方式：`npx skills add Leonxlnx/taste-skill --skill design-taste-frontend`、在 Claude Code 或 Codex 中安装 `taste-skill@taste-skill` 插件、`pi install git:github.com/Leonxlnx/taste-skill`，或用 `./install.sh` 从克隆的仓库建立链接
- 脚本需要 Node 22 或更高版本，以及 Chrome、Edge 或 Chromium；浏览器位于非标准位置时设置 `CHROME_PATH`
- 工作文件写在 `.taste-skill/` 下；客户素材的预览只保存在本地，文档建议只检查可信的本地项目
- 完整仓库还包含早期的套件、素材库和可选工具，例如在五种宽度下渲染并按规则输出 PASS、WARN 或 FAIL 的一致性检查器、可同时作为 Claude Stop 钩子运行的收尾门禁、文案检查工具和页面重量检查；默认的 2.6 工作流不需要这些
- 发行 ZIP 包附带 SHA-256 校验和
