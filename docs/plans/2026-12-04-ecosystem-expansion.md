# Catalog-wide ecosystem rollout

Every project detail has an ecosystem tab. As of December 4, 2026, 52 of 765 projects have 79 reviewed direct relationships across all eight catalog categories. The remaining 713 tabs explain that curation is pending.

The first expansion adds 62 sourced relationships beyond the GPU inference pilot. It uses the official [LangChain](https://docs.langchain.com/oss/python/integrations/vectorstores), [Haystack](https://haystack.deepset.ai/integrations), [LiteLLM](https://docs.litellm.ai/docs/providers), [Open WebUI](https://docs.openwebui.com/getting-started/quick-start/connect-a-provider/), [Dify](https://github.com/langgenius/dify/blob/main/docker/README.md), [Hugging Face](https://huggingface.co/docs/transformers/peft), [Langfuse](https://langfuse.com/integrations), and coding assistant documentation. Each published edge records its own exact source, scope, verification date and bilingual purpose in `data/ecosystem.json`.

The December 4 catalog scan attempted all 765 official repositories and read 759 Markdown READMEs. Six READMEs were missing or unavailable through the source lookup. After excluding pairs already in the graph, it found 562 directed repository references involving 378 catalog projects. The [candidate list](../reviews/ecosystem-readme-candidates.tsv) includes source permalinks where available. These references need editorial review. For projects without candidates, consult integration guides, source manifests and maintainer documentation. Site builds use only the curated dataset and never contact upstream repositories.

The comparison between 12 pilot projects and 765 entries prompted a rendering change. Each project initially renders only its own direct connections. Changing the explorer's center loads the selected project's existing static view on demand, with direct navigation as a fallback. The capability picker shows capabilities represented in the current neighborhood. No site-wide graph is embedded in a project page.

Reproduce the coverage summary with `node scripts/ecosystem-coverage.mjs`. Add `--scan-readmes` to regenerate a fresh source review queue through the authenticated GitHub CLI.
