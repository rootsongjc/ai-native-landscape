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
  A rootless, daemonless container runtime for running AI agent code in sandboxes and automating an isolated Chromium browser.
author: getkern
ossDate: '2026-07-18T12:38:36Z'
status: tracked
---

Kern runs OCI containers and executes code from agents in isolated environments. Applications can run short jobs or open stateful sessions through the Python and Node SDKs; MCP clients can use the sandbox as a tool. The SDK defaults to no network access, a read-only root filesystem, and dropped Linux capabilities. GPU access and host sharing are opt-in.

Kern Browser runs Chromium in a separate container. It can open as a voice or text interface for a configured model, or expose a local Chrome DevTools Protocol endpoint for an external agent or browser automation client. The browser does not use the user's normal browser profile.

The runtime uses Linux isolation primitives; on macOS and Windows it runs in a Linux guest. See the [upstream documentation](https://github.com/getkern/kern#what-kern-is) for platform details and the [OpenSandbox compatibility guide](https://github.com/getkern/kern/blob/main/docs/OPENSANDBOX.md) for supported protocol versions.
