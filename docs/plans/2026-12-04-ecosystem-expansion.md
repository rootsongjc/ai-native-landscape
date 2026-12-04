# Catalog-wide ecosystem rollout

Every project detail has an ecosystem tab. As of December 4, 2026, 666 of 765 projects have 1481 reviewed direct relationships across all eight catalog categories. The remaining 99 tabs explain that curation is pending and are listed under [Exceptions](#exceptions).

| Category | Projects | With a relationship | Without |
| --- | ---: | ---: | ---: |
| Inference serving | 108 | 97 | 11 |
| Training and optimization | 94 | 83 | 11 |
| Knowledge and context | 100 | 89 | 11 |
| Models and modalities | 28 | 22 | 6 |
| Platform and infrastructure | 66 | 55 | 11 |
| Applications and products | 84 | 67 | 17 |
| Coding and developer tools | 165 | 146 | 19 |
| Agents | 120 | 107 | 13 |
| Total | 765 | 666 | 99 |

## What counts as a relationship

A published relationship needs a verbatim quote from an official source (README, a file in the official repository, release notes or an official integration page), a commit permalink where the source is a file, a verification date and applicable conditions. Integration and runtime dependency edges are directed from the integrator or consumer to the target. Compatibility and documented combinations are symmetric.

- Supporting MCP, A2A or AG-UI alone is not a relationship. A host-specific statement is one, for example "Claude Code, Codex and Cursor connect in one click" or "an MCP server for n8n".
- Credits, "inspired by" notes, comparison tables and logo walls are not relationships.
- An install prerequisite is a runtime dependency. A plugin, provider or backend setting is an integration.

## How the expansion was done

Each category was handled in order and committed on its own. For every project the README was read for catalog names, then the repository documentation for projects without a hit, then the source of each candidate was read and quoted. Nothing was copied from the README scan queue without reading its context.

All 1405 evidence entries added in this expansion point to a pinned line of a pinned file. On December 4 a script fetched all 547 pinned files and confirmed that each quoted text stands on the cited line. The first 79 relationships from the pilot link live documentation pages with a prose summary; their 39 pages were requested again the same day and 38 responded. `https://docs.gpustack.ai/latest/architecture/` did not respond to the check.

Three evidence entries of the pilot were corrected: `dify-milvus`, `dify-pgvector` and `dify-qdrant` pointed to a Docker environment file that no longer exists. They now quote the provider configuration files and the vector store section of the Docker guide, pinned to a commit.

Two pairs of catalog entries point at the same work and should be resolved by a maintainer: `archgw` (its repository now serves the Plano code and README, the same as `plano`) and `genai-toolbox-databases` (the repository was renamed, `mcp-toolbox` lists it as well).

## Page weight

A detail page embeds at most 30 relationships. Only nine projects exceed that limit (Claude Code, Codex, Ollama, vLLM, OpenCode, Gemini CLI, LangChain, OpenClaw, LiteLLM). Their remaining relationships load from `/ecosystem/<slug>/<lang>.json` when the reader expands the list. The other 657 projects need no extra request. The graph shows at most 18 neighbors on each side and says so below the picture. Expanding a hub that outgrows the graph switches to the list view, which holds every relationship.

| Page | Before (raw / gzip) | After (raw / gzip) | Relationships |
| --- | ---: | ---: | ---: |
| claude-code | 67.5 KB / 15.0 KB | 189.6 KB / 30.0 KB | 186, 30 embedded |
| codex | 67.2 KB / 14.9 KB | 176.7 KB / 28.7 KB | 149, 30 embedded |
| ollama | 93.7 KB / 19.7 KB | 160.9 KB / 26.9 KB | 92, 30 embedded |
| vllm | 96.3 KB / 20.0 KB | 156.2 KB / 26.5 KB | 80, 30 embedded |
| langchain | 93.0 KB / 19.1 KB | 146.0 KB / 25.7 KB | 38, 30 embedded |
| 9router (empty before) | 69.6 KB / 15.6 KB | 83.6 KB / 17.9 KB | 4 |
| hami (pilot) | 92.5 KB / 19.5 KB | 92.7 KB / 19.6 KB | 8 |

"Before" is the build of commit 72d8e2a. The build output grows from 203 MB to 220 MB, of which the on-demand files are 0.5 MB. Each on-demand file is 40 KB or less raw.

## Exceptions (99)

These projects keep the empty state. Each line records what was looked at.


### Inference serving (11)

- agentgateway: README documents MCP and A2A gateway modes; neither is counted as a catalog relationship under the shared-protocol rule, and no other catalog project is named.
- archgw: the repository katanemo/archgw now serves the Plano code and README; the catalog entry duplicates plano (see the report).
- coral-npu: README and docs name no other catalog project (Google Research credit only).
- cs249r-book: course notes README name no catalog project.
- golem: docs only describe configuring an MCP server.
- kcoral: only a PyTorch example in the quickstart.
- litebox: README names no catalog project.
- modular: README points to external docs; no catalog project named in the repository.
- nvcf: README describes Kubernetes services only.
- roboflow-inference: README and docs name no catalog project.
- sub2api: catalog coding tools appear only in sponsor notices.

### Training and optimization (11)

- chinese-llm-benchmark: README compares evaluation products with star counts; no integration is documented.
- giskard-oss: README and docs name no other catalog project.
- google-research: README lists research projects without naming a catalog project.
- gymnasium: README and docs name no other catalog project.
- keploy: README and docs name no other catalog project.
- livebench: README names commercial model APIs only.
- nanochat: development log mentions Flash Attention and PyTorch as references, without a documented integration.
- petri: design notes name no catalog project.
- promptfoo: README names LLM providers only; the documentation tree could not be scanned.
- security-audit-skill: README documents installing a coding-agent skill without naming a catalog host.
- wandb: repository docs name no catalog project; integrations live on the hosted documentation site.

### Knowledge and context (11)

- embedding-atlas: README and repository docs name no other catalog project (an MCP server is described but does not count).
- letta: repository README and scanned docs name no other catalog project; the hosted documentation was not verified.
- mindsdb: README and scanned docs name no other catalog project.
- minecontext: README links to the related OpenViking project only.
- pandawiki: README and docs name no other catalog project.
- pdfly: README and docs name no other catalog project.
- pymupdf: README depends on ONNX Runtime, which is a different project from the catalog's ONNX.
- sqlite-vector: README and docs name no other catalog project (FAISS appears as a benchmark reference only).
- stirling-pdf: README and docs name no other catalog project.
- tesseract-ocr: README and docs name no other catalog project.
- vespa: repository docs could not be scanned in full; the hosted documentation was not verified.

### Models and modalities (6)

- auto-subs: README runs models through ONNX Runtime, which is a different project from the catalog's ONNX.
- awesome-image-video-prompts: a prompt collection; catalog names appear only inside prompts.
- open-generative-ai: README and repository docs name no other catalog project (Vibe and Wan2GP are not catalog projects).
- ten-framework: README and docs name no other catalog project.
- vertex-ai-creative-studio: the repository only describes MCP servers it ships.
- vosk-api: README and docs name no other catalog project.

### Platform and infrastructure (11)

- akash: README and docs name no other catalog project.
- amd-gpu-operator: docs mention PyTorch only inside a Slurm image example.
- gpuhunt: README lists dstack among users only.
- intel-device-plugins-for-kubernetes: README and docs name no other catalog project.
- nvidia-k8s-device-plugin: README and docs name no other catalog project.
- nvitop: README compares itself with nvtop only.
- nvtop: README and docs name no other catalog project.
- proton: the repository tree could not be scanned.
- runpod-python: README and docs name no other catalog project.
- vm-operator: README and docs name no other catalog project.
- yunikorn: the repository tree could not be scanned.

### Applications and products (17)

- 5ire: README and docs describe MCP support only.
- backlink-guard: README documents a skill and an MCP server without naming a catalog host.
- blinko: README and docs name no other catalog project.
- chatgpt-on-wechat: README mentions Claude Code and OpenClaw only as users of the separate Cow Skill Hub repository.
- chef: README and docs name no other catalog project.
- elevenlabs-ui: README depends on the ElevenLabs Agents CLI, which is not a catalog project.
- flyte: README and docs name no other catalog project.
- insforge: README and docs name no other catalog project (MCP with OAuth does not count).
- metaflow: README and docs name no other catalog project.
- motia: README and docs name no other catalog project.
- nextchat: README and docs name no other catalog project.
- oxdraw: README and docs name no other catalog project.
- sillytavern: README and docs name no other catalog project.
- siyuan: README lists Tesseract OCR only as a third-party component without documenting an integration.
- suna: README compares itself with Swarms; no integration is documented.
- supersonic: README and docs name no other catalog project.
- xyflow: a diagram library; README and docs name no other catalog project.

### Coding and developer tools (19)

- ai-hedge-fund: README and the sampled repository docs name no catalog project; integrations with model providers are not in the catalog.
- avante-nvim: README documents a generic MCP integration; no catalog project is named in the README or the sampled docs.
- browserskill: docs mention the Chrome DevTools Protocol generically; catalog names appear only in icon lists.
- figma-context-mcp: an MCP server for Figma; no catalog project is named.
- google-skills: a rule file lists SDK name prefixes (genkit-*, gemini-*); no integration is documented.
- google-workspace-cli: README and sampled docs name no catalog project.
- katana: README and docs name no catalog project.
- lark-cli: the only match is a generic LLM completion field plugin.
- lingo-dev: README is a pointer; compiler docs describe LLM translation generically.
- mac-developer-bridge: change documents mention OpenSpec validation as the project's own workflow tooling, not an integration with the catalog's OpenSpec.
- magika: a model identifier in the docs contains the word TensorFlow; no catalog project is documented.
- midscene: a model-provider card names Volcano Engine, which is not in the catalog.
- neovate-code: a design document cites OpenCode's tool-disabling design as a reference; not an integration.
- react-grab: the architecture note mentions the dev-server middleware in a VS Code context only.
- stagewise: README documents provider keys, not catalog projects.
- swe-agent: README names models (GPT-4o, Claude Sonnet 4), not a catalog project; hosted docs not verified.
- symbolicai: README and sampled docs name providers and models only.
- tura: README compares against Codex CLI in benchmark tables; comparisons are not relationships.
- vibesdk: README links Cloudflare Agents documentation as a pointer; no integration with a catalog project is documented.

### Agents (13)

- agent-skills: README describes the Agent Skills format only.
- bettafish: README and docs name no other catalog project.
- blades: README and docs name no other catalog project.
- boxagnts: README lists OpenCode among model providers by name only.
- finrobot: README compares itself with FinGPT and other platforms using star counts.
- joyagent-jdgenie: README compares benchmark scores with OWL, CAMEL and OpenManus.
- mai-ui: README and docs name no other catalog project.
- openmanus: README credits browser-use, crawl4ai and others in the acknowledgements only.
- stripe-ai: README lists MCP, Claude Code and Codex sections without a catalog relationship statement that could be verified.
- ufo: README names commercial LLM providers only.
- universal-commerce-protocol: README mentions A2A once, without a documented integration.
- vibe-skills: README and docs name no other catalog project.
- vm0: repository docs mention Claude Code and browser-use in fixtures and limits notes only.

## What remains

- Hosted documentation was not verified for projects whose repository names no catalog project. Several of those integrations exist and can be added later with a quote from the official documentation page.
- The [candidate queue](../reviews/ecosystem-readme-candidates.tsv) from the first README scan stays review-only. It was used as a starting point, never as a source.
- The maintenance automation described in [the maintenance guide](../ecosystem-maintenance.md#next-automation-stage-not-yet-implemented) is not implemented.

## Reproduce

Run `node scripts/ecosystem-coverage.mjs` for the offline summary, including the projects without a relationship. Add `--scan-readmes` with an authenticated GitHub CLI to regenerate a source review queue; that report lists each unavailable source.
