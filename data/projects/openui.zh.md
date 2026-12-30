---
name: OpenUI
slug: openui
homepage: https://www.openui.com
repo: https://github.com/thesysdev/openui
license: MIT
category: applications-products
subCategory: chat-interfaces
tags:
  - Generative UI
  - Chat UI
  - UI
  - Frontend
  - Framework
  - LangChain
  - Mastra
  - React
description: OpenUI 是开源的生成式 UI（Generative UI）框架，围绕紧凑、流式优先的 OpenUI Lang 构建，让智能体用你自己定义的组件以可交互界面作答。
author: thesysdev
ossDate: '2024-12-02T10:40:06Z'
status: tracked
---

## 简介

OpenUI 是开源（MIT）的生成式 UI（Generative UI）框架，全栈、与框架无关，围绕一种紧凑、流式优先的语言构建。智能体用 OpenUI Lang 写出回复，界面把它们渲染成由应用自己的组件组成的图表、表单、表格和仪表盘，而不是纯文本或 Markdown。与框架无关的核心驱动 React、Vue、Svelte、Angular、SwiftUI 和 Jetpack Compose 的第一方运行时，`@openuidev/channels` 还能把同样的输出渲染成 Slack、Microsoft Teams、Discord、Telegram 和 WhatsApp 中的原生可交互消息。新项目从 `npx @openuidev/cli@latest create` 开始。

## 主要特性

- OpenUI Lang：为结构化 UI 生成设计的紧凑语言，面向流式输出；README 的基准测试显示它比等价的 JSON 最高节省 67% 的 token
- 流式渲染器：token 到达时逐步解析并渲染模型输出，覆盖 Web 以及 iOS 和 Android 原生界面
- 从组件库生成提示词：直接根据你允许使用的组件生成模型指令，组件的属性和结构通过 Zod schema 预先定义
- 内置组件库：图表、表单、表格、布局等，可直接使用或扩展；React 还附带预置的聊天布局和完整的聊天界面（Agent Interface）
- 聊天与应用界面：用同一套基础构建助手、Copilot 和更广泛的可交互产品流程
- 聊天平台消息：在 Slack、Microsoft Teams、Discord、Telegram 和 WhatsApp 中输出原生可交互卡片，用户点击时就地更新
- 智能体框架集成：`@openuidev/langchain` 通过 AG-UI 流式输出 OpenUI，另有 LangGraph、Vercel AI SDK 和 Pi 的指南、Mastra 官方示例，以及用于现有 assistant-ui 和 CopilotKit 聊天界面的渲染器
- 更多软件包：用 React Email 组件生成邮件、用于 CDN 和免构建嵌入的浏览器 bundle、A2UI v1.0 协议客户端，以及发布在 PyPI 上的 Python 服务端工具

## 使用场景

- 构建用你自己的组件以图表、表单、表格和仪表盘作答的智能体或 Copilot
- 在不替换消息线程、输入框和运行时的前提下，为现有 assistant-ui 或 CopilotKit 聊天界面加入生成式 UI
- 为指标、日志和链路渲染流式的可观测性界面，采用者 Oodle 的 AI 助手就是这样使用的
- 把手册和产品数据变成排障向导、选择器和计算器等带引用的可交互回答，采用者 Prox 做的正是这类产品
- 在 Slack、Microsoft Teams、Discord、Telegram 和 WhatsApp 机器人中交付可交互的图表、表格和表单

## 技术特点

- 主要用 TypeScript 编写，原生渲染器另有 Swift 和 Kotlin 软件包；npm 软件包都在 `@openuidev` 作用域下，可用 npm、pnpm、yarn 或 bun 安装
- 工作方式：定义或复用组件库，用 `@openuidev/lang-core` 从中生成系统提示词，发给你的模型，再把 OpenUI Lang 流式传回客户端，由渲染器逐步渲染
- 一份后端提示词服务所有客户端：每个应用导出相同的组件库规格（`openui-spec.json`），系统提示词由规格生成，与平台无关
- SwiftUI 应用添加 `OpenUI` Swift 包，Android 应用添加 `com.openui` Gradle 插件；Python 服务端从 PyPI 安装 `openui-server`
- CLI 需要 Node.js 20 或更高版本，可脚手架生成一个 Next.js 智能体应用，后端可选 LangGraph（默认）、Vercel AI SDK 或 Vercel Eve；`openui deploy` 把项目部署到 Vercel
- 文档中的示例通过 OpenUI Gateway 和 OpenUI Cloud 路由模型请求，后者是托管服务，CLI 登录 Thesys 后签发其 API 密钥（`openui generate-api-key`）；生成的系统提示词也可以直接发给任何提供商
- 默认开启使用情况分析，`--no-telemetry` 或 `DO_NOT_TRACK=1` 可以关闭
- 采用 MIT 许可证

软件包列表、token 基准测试和集成指南详见[上游 README](https://github.com/thesysdev/openui/blob/b9ed7d22afcdb964241ae584d20343eef964e049/README.md)。
