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
description: OpenUI is an open source Generative UI framework built around OpenUI Lang, a compact, streaming-first language that lets agents answer with interactive UI made from your own components.
author: thesysdev
ossDate: '2024-12-02T10:40:06Z'
status: tracked
---

## Overview

OpenUI is an open source (MIT), full-stack, framework-agnostic Generative UI framework built around a compact, streaming-first language. An agent writes its responses in OpenUI Lang, and the UI renders them as charts, forms, tables and dashboards made from the application's own components instead of plain text or Markdown. A framework-agnostic core powers first-party runtimes for React, Vue, Svelte, Angular, SwiftUI and Jetpack Compose, and `@openuidev/channels` renders the same output as native, interactive messages in Slack, Microsoft Teams, Discord, Telegram and WhatsApp. New projects start from `npx @openuidev/cli@latest create`.

## Key Features

- OpenUI Lang: a compact language for structured UI generation designed for streaming output; the README benchmarks it at up to 67% fewer tokens than equivalent JSON
- Streaming renderer: parse and render model output progressively as tokens arrive, on the web and natively on iOS and Android
- Prompt generation from your component library: generate model instructions directly from the components you allow, with props and structure typed up front through Zod schemas
- Built-in component libraries: charts, forms, tables, layouts and more, ready to use or extend; React also ships prebuilt chat layouts and a complete chat interface (Agent Interface)
- Chat and app surfaces: one foundation for assistants, copilots and broader interactive product flows
- Chat platform messages: native, interactive cards in Slack, Microsoft Teams, Discord, Telegram and WhatsApp that update in place when users click
- Agent framework integrations: `@openuidev/langchain` streams OpenUI through AG-UI, with guides for LangGraph, the Vercel AI SDK and Pi, an official Mastra example, and renderers for existing assistant-ui and CopilotKit chats
- More packages: model-generated email with React Email components, a browser bundle for CDN and no-build embeds, an A2UI v1.0 protocol client, and Python server utilities on PyPI

## Use Cases

- Building an agent or copilot that answers with charts, forms, tables and dashboards made from your own components
- Adding generative UI to an existing assistant-ui or CopilotKit chat without replacing its thread, composer or runtime
- Rendering streaming observability UI for metrics, logs and traces, as the listed adopter Oodle does with its AI assistant
- Turning manuals and product data into cited, interactive answers such as troubleshooters, selectors and calculators, as the listed adopter Prox does
- Delivering interactive charts, tables and forms in Slack, Microsoft Teams, Discord, Telegram and WhatsApp bots

## Technical Details

- Written mainly in TypeScript, with Swift and Kotlin packages for the native renderers; the npm packages live under the `@openuidev` scope and install with npm, pnpm, yarn or bun
- How it works: define or reuse a component library, generate a system prompt from it with `@openuidev/lang-core`, send the prompt to your model, stream OpenUI Lang back to the client and render it progressively with the renderer
- One backend prompt serves every client: each app exports the same library spec (`openui-spec.json`), so the system prompt is built from the spec rather than from a platform
- SwiftUI apps add the `OpenUI` Swift package and Android apps the `com.openui` Gradle plugin; Python servers install `openui-server` from PyPI
- The CLI needs Node.js 20 or later and scaffolds a Next.js agent app with LangGraph (default), the Vercel AI SDK or Vercel Eve as the backend; `openui deploy` publishes a project to Vercel
- The documentation's examples route model requests through OpenUI Gateway and OpenUI Cloud, the hosted service whose key the CLI mints after a Thesys sign-in (`openui generate-api-key`); the generated system prompt can also be sent to any provider directly
- Usage analytics are on by default; `--no-telemetry` or `DO_NOT_TRACK=1` disables them
- Released under the MIT license

See the [upstream README](https://github.com/thesysdev/openui/blob/b9ed7d22afcdb964241ae584d20343eef964e049/README.md) for the package list, token benchmarks and integration guides.
