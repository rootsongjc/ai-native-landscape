# GPU inference relationship evidence audit

Verified on 2026-12-04. The published dataset is `data/ecosystem.json`: **12 existing catalog projects, 17 single-stored relationships**. Every edge carries bilingual purpose, evidence summary, conditions, official URL and verification date. Direction is integrator/consumer → target; compatibility and documented combinations are symmetric. These are documentary claims, not new hardware benchmarks performed by this PR.

## Identity resolution

- **GPUStack** is [gpustack/gpustack](https://github.com/gpustack/gpustack), catalog ID `gpustack`. The official repository and documentation describe its inference orchestration and built-in vLLM/SGLang backends.
- **GPUWorks**, matching the spoken “GPU works”, is [flitai-io/gpuworks](https://github.com/flitai-io/gpuworks), catalog ID `gpuworks`, already present before this change. Its official repository links the documentation used below. It is a distinct project from GPUStack.
- **HAMi** (`hami`) and **HAMi-core** (`hami-core`) are separate existing catalog entries. A platform embedding HAMi-core is not automatically a user of the HAMi Kubernetes scheduler.
- No catalog projects were added, removed or re-ranked. Existing stable slugs are the edge IDs' endpoints; display-name or owner changes do not change identity. A future slug migration must update the edge references in the same PR, or validation fails.

## Published evidence register

| Relationship | Classification | Official source | Reviewed scope |
| --- | --- | --- | --- |
| HAMi → HAMi-core | Core runtime dependency | [HAMi FAQ](https://project-hami.io/docs/faq) | NVIDIA HAMi-core mode; not MIG or every vendor backend |
| GPUWorks → HAMi-core | Core runtime dependency | [dGPU explanation](https://gpuworks.readthedocs.io/stable/en/explanation/dgpu/) | NVIDIA memory budget path; no guaranteed proportional compute isolation |
| GPUWorks → HAMi | Official integration | [Kubernetes connector](https://gpuworks.readthedocs.io/stable/en/how-to/connect-kubernetes/) | Whole-card borrowing through HAMi scheduler; subsequent slicing belongs to GPUWorks |
| GPUWorks → vLLM | Official integration | [Image families](https://gpuworks.readthedocs.io/stable/en/reference/image-families/) | Supported catalog image and hardware combinations |
| GPUWorks → SGLang | Official integration | [Image families](https://gpuworks.readthedocs.io/stable/en/reference/image-families/) | Supported catalog image and hardware combinations |
| GPUStack → vLLM | Official integration | [Built-in backends](https://docs.gpustack.ai/latest/user-guide/built-in-inference-backends/) | Deployment-specific backend choice |
| GPUStack → SGLang | Official integration | [Built-in backends](https://docs.gpustack.ai/latest/user-guide/built-in-inference-backends/) | Deployment-specific backend choice |
| GPUStack → Ray | Core runtime dependency | [Architecture](https://docs.gpustack.ai/latest/architecture/) | Distributed vLLM Ray execution path only |
| HAMi ↔ vLLM | Documented combination | [vLLM lab](https://project-hami.io/tutorials/labs/hami-vllm), [FAQ](https://project-hami.io/docs/faq) | NVIDIA GPU shares; multi-GPU vLLM >0.18 requires HAMi >=2.9.0 |
| HAMi ↔ SGLang | Documented combination | [SGLang lab](https://project-hami.io/tutorials/labs/hami-sglang) | NVIDIA example verified on H100; size requests to actual hardware |
| HAMi ↔ KServe | Documented combination | [KServe DRA lab](https://project-hami.io/tutorials/labs/kserve-hami-dra) | Native HAMi-DRA 0.2.1 path, KServe 0.18.0, captured Kubernetes 1.36.1 run |
| KServe ↔ vLLM | Documented combination | [KServe DRA lab](https://project-hami.io/tutorials/labs/kserve-hami-dra) | The particular Standard-mode predictor example, not every runtime |
| HAMi ↔ Kueue | Documented combination | [Queue admission lab](https://project-hami.io/tutorials/labs/kueue-hami-vgpu) | HAMi 2.9.0, Kueue 0.18.1, Kubernetes 1.36.1, version-specific APIs |
| HAMi ↔ NVIDIA GPU Operator | Compatibility | [Operator FAQ](https://project-hami.io/docs/faq#is-hami-compatible-with-nvidia-gpu-operator-and-dcgm-metrics) | Disable Operator device plugin; check 25.10+ runtime changes |
| Volcano → HAMi | Official integration | [Integration FAQ](https://project-hami.io/docs/faq#integration-with-other-open-source-tools) | HAMi project's volcano-vgpu-device-plugin path, not two co-installed schedulers/plugins |
| Volcano → HAMi-core | Core runtime dependency | [Volcano vGPU lab](https://project-hami.io/tutorials/labs/volcano-vgpu-gang-queue) | HAMi-core mode; pinned plugin 1.11.0 with Volcano 1.9–1.15 |
| Koordinator → HAMi-core | Official integration | [Integration FAQ](https://project-hami.io/docs/faq#integration-with-other-open-source-tools) | Node installation and explicit Pod requests; not all Koordinator scheduling |

## Exclusions and limits

- GPUStack ↔ HAMi: not published. Reviewed GPUStack architecture and built-in backend documentation establish no direct HAMi integration. Shared engines and GPU scheduling goals do not prove one.
- GPUStack ↔ GPUWorks: not published. They are distinct platforms; similar scope is not a relationship.
- GPUWorks → HAMi as a blanket runtime dependency: rejected. Official documentation supports an optional Kubernetes connector and a separate HAMi-core dGPU dependency.
- HAMi ↔ Ray: not published. GPUStack's Ray usage and HAMi's vLLM examples do not establish this direct edge.
- vLLM ↔ SGLang: not published. Both being supported by the same platform is not direct compatibility evidence.
- KAI Scheduler, llama.cpp, NIXL and other potentially relevant projects: deferred to keep this pilot bounded. No inference of an edge from an ecosystem logo wall or shared protocol.
- Koordinator's linked manual could not be opened by the web reader. The published narrow integration claim is supported by HAMi's official FAQ; no unverified configuration details were imported from the unavailable manual.
- Official `latest`/`stable` URLs may evolve. Dates identify this review; version limits are stored on edges. Future edits should recheck the source and update both translations and verification date together. Source authority is an editorial review, while validation checks structural integrity and complete metadata.
