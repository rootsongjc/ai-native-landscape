---
name: Kern
slug: kern
homepage: https://getkern.dev
repo: https://github.com/getkern/kern
license: Apache-2.0
category: inference-serving
subCategory: sandboxes-runtimes
tags:
  - Sandbox
  - Container Runtime
  - AI Agent
  - MCP
description: >-
  无需 root 权限或守护进程的容器运行时，用于在沙箱中执行智能体代码，也能自动操作隔离的 Chromium 浏览器。
author: getkern
ossDate: '2026-07-18T12:38:36Z'
status: tracked
---

Kern 可以运行 OCI 容器，并在隔离环境中执行智能体生成的代码。应用可通过 Python 和 Node SDK 执行短任务或开启保留状态的会话；MCP 客户端也可把沙箱作为工具调用。SDK 默认禁用网络、以只读方式挂载根文件系统，并移除 Linux capabilities；GPU 访问和宿主机资源共享须按需启用。

Kern Browser 在单独的容器中运行 Chromium。用户可以通过语音或文字与配置好的模型交互，也可以把本地 Chrome DevTools Protocol 端点交给外部智能体或浏览器自动化客户端。它不使用用户日常浏览器的配置文件。

运行时依赖 Linux 的隔离机制，在 macOS 和 Windows 上通过 Linux 来宾系统运行。平台细节见[上游文档](https://github.com/getkern/kern#what-kern-is)，支持的协议版本见 [OpenSandbox 兼容指南](https://github.com/getkern/kern/blob/main/docs/OPENSANDBOX.md)。
