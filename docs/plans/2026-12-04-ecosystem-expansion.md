# Catalog-wide ecosystem rollout

Every project detail has an ecosystem tab. As of December 4, 2026 (UTC), 739 of 765 projects have 1682 reviewed direct relationships across all eight catalog categories. The remaining 26 tabs explain that curation is pending and are listed under [Exceptions](#exceptions-26) with the reason each one is still empty.

| Category | Projects | With a relationship | Without |
| --- | ---: | ---: | ---: |
| Inference serving | 108 | 105 | 3 |
| Training and optimization | 94 | 91 | 3 |
| Knowledge and context | 100 | 98 | 2 |
| Models and modalities | 28 | 26 | 2 |
| Platform and infrastructure | 66 | 62 | 4 |
| Applications and products | 84 | 80 | 4 |
| Coding and developer tools | 165 | 161 | 4 |
| Agents | 120 | 116 | 4 |
| Total | 765 | 739 | 26 |

## What counts as a relationship

A published relationship needs a verbatim quote from an official source (README, a file in the official repository, release notes or an official integration page), a commit permalink where the source is a file, a verification date and applicable conditions. Integration and runtime dependency edges are directed from the integrator or consumer to the target. Compatibility and documented combinations are symmetric.

- Supporting MCP, A2A or AG-UI alone is not a relationship. A host-specific statement is one, for example "Claude Code, Codex and Cursor connect in one click" or "an MCP server for n8n".
- Credits, "inspired by" notes, comparison tables, benchmark results, sponsor notices, logo walls and acknowledgements are not relationships.
- An install prerequisite is a runtime dependency. A plugin, provider or backend setting is an integration.
- An edge may be supported by evidence at either endpoint: `headroom > magika` quotes the Headroom README, `docs-gpt > xyflow` the DocsGPT README.
- Release notes, the README of an official example or demo, a dependency manifest and a source file of the official repository are accepted when they state the relationship themselves. A name in a code comment, a CI workflow, an agent instruction file or a client showcase list is not a statement.

## How the expansion was done

Each category was handled in order and committed on its own. For every project the README was read for catalog names, then the repository documentation for projects without a hit, then the source of each candidate was read and quoted. Nothing was copied from the README scan queue without reading its context.

The first pass left 99 projects without a relationship. The second pass revisited each of them beyond the README, and closed 73 of them:

| Category | Exceptions after the first pass | Closed | Remaining |
| --- | ---: | ---: | ---: |
| Inference serving | 11 | 8 | 3 |
| Training and optimization | 11 | 8 | 3 |
| Knowledge and context | 11 | 9 | 2 |
| Models and modalities | 6 | 4 | 2 |
| Platform and infrastructure | 11 | 7 | 4 |
| Applications and products | 17 | 13 | 4 |
| Coding and developer tools | 19 | 15 | 4 |
| Agents | 13 | 9 | 4 |
| Total | 99 | 73 | 26 |

The second pass searched, on December 4, 2026:

- Hosted official documentation: 154 documentation roots of 83 projects, 6312 pages (at most 150 per root). 16 projects declare no documentation URL.
- The full text of the 44 repositories small enough to download (17,650 text files).
- The documentation-like files of the 33 repositories too large to download in full: README, changelog and release notes, docs, examples and integrations folders (4824 files, at most 350 per repository; a few downloads failed for the Chinese LLM benchmark, Motia and Awesome Image & Video Prompts).
- The other side: the documentation sites of the 58 most connected catalog projects, searched for the 99 names, and every catalog README searched for the projects still without a hit.

It added 201 relationships and 199 evidence entries. 200 of the relationships connect a project from the old exception list; `hermes-agent > librechat` was found while reading the hosted documentation of another project.

### Evidence

1688 evidence entries are on file.

- 1625 point to a pinned line of a pinned file in 711 files of the official repositories. On December 4 a script fetched all 711 files and confirmed that each quoted text stands on the cited line.
- 63 point to 41 live documentation pages, which were all requested again on December 4 and responded. They are used where the statement exists only on the hosted page, for example the open-source Flyte v2 documentation, which `docs.flyte.org` redirects to Union's documentation site.

77 relationships carried live documentation links at the start of the second pass. 74 of them now quote a line of the documentation source in the official repository, pinned to a commit. Three keep a live page:

- `langchain-langgraph` and `koordinator-hami-core`: no file in the official repository states the same thing.
- `semantic-router-vllm-production-stack`: kept live at review request, in its versioned guide URL.

The commit message of `a178e49` names Haystack with Open WebUI as one of the pages that stayed live. That is wrong: the entry was pinned in the same commit and now quotes `integrations/openwebui.md` of `deepset-ai/haystack-integrations`.

Three evidence entries of the pilot were corrected earlier: `dify-milvus`, `dify-pgvector` and `dify-qdrant` pointed to a Docker environment file that no longer exists. They now quote the provider configuration files and the vector store section of the Docker guide, pinned to a commit.

### Duplicate catalog entries

Two pairs of catalog entries point at the same repository. They are recorded here for a maintainer and were neither merged nor removed.

- `archgw` and `plano`: `https://github.com/katanemo/archgw` answers with a permanent redirect to `katanemo/plano`, the repository listed by `plano`. The documentation it serves describes Plano, so `archgw` keeps the empty state and is listed under [Exceptions](#exceptions-26).
- `genai-toolbox-databases` and `mcp-toolbox`: `https://github.com/googleapis/genai-toolbox` answers with a permanent redirect to `googleapis/mcp-toolbox`, the repository listed by `mcp-toolbox`. Both entries carry relationships from the first pass.

## Page weight

A detail page embeds at most 30 relationships. Only ten projects exceed that limit (Claude Code, Codex, Ollama, OpenCode, vLLM, Gemini CLI, OpenClaw, LangChain, LiteLLM, PyTorch). Their remaining relationships load from `/ecosystem/<slug>/<lang>.json` when the reader expands the list. The other 729 projects need no extra request. The graph shows at most 18 neighbors on each side and says so below the picture. Expanding a hub that outgrows the graph switches to the list view, which holds every relationship.

| Page | Before (raw / gzip) | After (raw / gzip) | Relationships |
| --- | ---: | ---: | ---: |
| claude-code | 67.5 KB / 15.0 KB | 192.5 KB / 30.0 KB | 211, 30 embedded |
| codex | 67.2 KB / 14.9 KB | 177.3 KB / 28.6 KB | 166, 30 embedded |
| ollama | 93.7 KB / 19.7 KB | 160.7 KB / 26.9 KB | 103, 30 embedded |
| vllm | 96.3 KB / 20.0 KB | 155.8 KB / 26.4 KB | 88, 30 embedded |
| langchain | 93.0 KB / 19.1 KB | 144.0 KB / 25.3 KB | 42, 30 embedded |
| hami (pilot) | 92.5 KB / 19.5 KB | 91.9 KB / 19.5 KB | 8 |
| 9router (empty before) | 69.6 KB / 15.6 KB | 81.8 KB / 17.5 KB | 4 |
| flyte (empty before) | not measured | 97.2 KB / 19.2 KB | 12 |

"Before" is the build of commit 72d8e2a. The build output grows from 203 MB to 222 MB, of which the on-demand files are 0.57 MB. The largest on-demand file is 95 KB raw (Claude Code, 181 relationships beyond the embedded 30).

## Exceptions (26)

These projects keep the empty state. Each line records what was searched on December 4, 2026 and why the names found do not count. "All text files" means every text file of the repository was searched, including examples, changelogs and configuration. "All documentation files" means every README, changelog and release note and every file under a docs, examples or integrations folder of a repository that was too large to download in full.

### Inference serving (3)

- archgw: the entry duplicates `plano` (see [Duplicate catalog entries](#duplicate-catalog-entries)). `katanemo/archgw` redirects to `katanemo/plano`, and all 118 documentation files it serves describe Plano.
- coral-npu: README and all 247 text files searched; 2 pages found under developers.google.com. PyTorch and Transformers appear only in a comment of a CI script, Google Research as a credit.
- litebox: README and all 17 documentation files searched; the documentation link is an `aka.ms` short link that served no pages. The only catalog-name match is an email address in the conduct documents.

### Training and optimization (3)

- chinese-llm-benchmark: 243 of 289 documentation files searched (46 downloads failed); 44 pages of nonelinear.com searched. Catalog projects appear in lists of evaluation repositories ranked by stars and in model news items.
- petri: README and all 351 text files searched; no documentation URL, and the project pages site served no pages.
- security-audit-skill: README and all 17 text files searched; no documentation URL. The skill is run by coding agents, but no catalog agent is named.

### Knowledge and context (2)

- pdfly: README and all 91 text files searched; 38 pages of pdfly.readthedocs.io searched. It depends on pypdf, which is not a catalog project.
- sqlite-vector: README and all 55 text files searched; 16 pages of sqlite.ai searched. The Google Research paper is credited for an algorithm, sentence-transformers (not in the catalog) generates the embeddings, and FAISS appears in a comparison table.

### Models and modalities (2)

- auto-subs: README and all 101 documentation files searched; 2 pages of the project site searched. NeMo and whisper.cpp appear only in a planning document; ONNX Runtime is a different project from the catalog's ONNX.
- awesome-image-video-prompts: 90 of 92 documentation files searched (2 downloads failed); 25 pages searched. Catalog names appear only inside prompts and in notes that record which agent and tools ran a prompt.

### Platform and infrastructure (4)

- intel-device-plugins-for-kubernetes: README and all 35 documentation files searched; no hosted documentation pages found. Node Feature Discovery, which it documents, is not a catalog project.
- nvtop: README and all 12 text files searched; no documentation URL. It is named only in the comparison table of `nvitop`.
- runpod-python: README and all 407 text files searched; 344 pages of docs.runpod.io and runpod.io searched. SkyPilot and Axolotl document the RunPod cloud and its templates, not this SDK.
- vm-operator: README and all 197 documentation files searched; 1 page of vm-operator.rtfd.io served. Claude Code appears only in agent instruction files.

### Applications and products (4)

- 5ire: README and all 270 text files searched; 3 pages of 5ire.app searched. MCP support and an Ollama logo do not count, LanceDB is the legacy store that newer releases migrate away from, and LiteLLM is named only as an OpenAI-compatible provider in source code.
- chef: README and all 9 documentation files searched; 300 pages of convex.dev and docs.convex.dev searched. Catalog names occur in a partner-application page and in pages about the Convex backend, not about Chef.
- elevenlabs-ui: README and all 146 text files searched; 150 pages of elevenlabs.io and ui.elevenlabs.io searched. The Vercel AI SDK is a dependency of the documentation site only, and the n8n mention is on the page of a different product, ElevenLabs Agents.
- oxdraw: README and all 32 text files searched; no documentation URL.

### Coding and developer tools (4)

- ai-hedge-fund: README and all 144 text files searched; no documentation URL. Ollama appears only in the roadmap for the retired v1 CLI, LangChain only in a comment that says it is not used.
- figma-context-mcp: README and all 99 text files searched; 167 pages of figma.com and help.figma.com searched (the Figma for VS Code extension is a different product). No catalog documentation site names this server.
- katana: README and all 7 documentation files searched; 54 pages of projectdiscovery.io searched. Ollama and vLLM appear only in a source comment that lists OpenAI-compatible endpoints, Claude Code only in the title of a webinar.
- mac-developer-bridge: README and all 43 text files searched; no documentation of its own. Chrome DevTools MCP and OpenSpec appear only in agent instruction files, as the project's own workflow tooling.

### Agents (4)

- agent-skills: README and all 282 text files searched; 13 pages of agentskills.io searched. Claude Code, Codex, Gemini CLI, OpenCode, OpenHands, Letta and other catalog clients are listed on the Client Showcase page, a list of adopters that documents no integration with any one of them.
- blades: README and all 201 text files searched; no documentation URL. Claude Code appears only as a design reference for the agent loop of Blades and in a CI workflow, Gemini CLI only in the provider list of a referenced third-party framework.
- joyagent-jdgenie: README and all 10 documentation files searched; no documentation URL. Dify, n8n, OpenManus and LlamaIndex appear only in a feature comparison table.
- universal-commerce-protocol: README and all 79 documentation files searched; 19 pages of ucp.dev searched. A2A and MCP are transport options of the protocol and are not counted under the shared-protocol rule.

## What remains

- The 26 exceptions above need either an integration that the project documents later or a maintainer decision about duplicate entries. Each line states the pages and files already searched, so the next pass can start from there.
- 63 evidence entries quote live documentation pages whose source is not in the project repository. They can move to pinned sources once the documentation repositories are checked for the same statement.
- The [candidate queue](../reviews/ecosystem-readme-candidates.tsv) from the first README scan stays review-only. It was used as a starting point, never as a source.
- The maintenance automation was not implemented when this plan closed. It is described in [the maintenance guide](../ecosystem-maintenance.md#automated-maintenance).

## Reproduce

Run `node scripts/ecosystem-coverage.mjs` for the offline summary, including the projects without a relationship. Add `--scan-readmes` with an authenticated GitHub CLI to regenerate a source review queue; that report lists each unavailable source.
