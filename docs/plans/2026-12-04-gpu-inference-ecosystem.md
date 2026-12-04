# GPU inference ecosystem pilot

## Scope and baseline

Implement a bilingual ecosystem module on project details, based on main `76ff660` (including the restored Tomb). No global graph, separate relationship page, production deployment or merge. The existing category/tag recommendations remain recommendations, never evidence of a relationship. Item 131, originating from “AI Native 项目关系图谱规划”.

## Repository integration

`ProjectDetail.astro` receives the project and all projects for both languages. Catalog slugs are unique stable identifiers and already determine detail routes. Use those IDs, not display names or GitHub owners. Reuse category localization, localized routes and owner avatars from `data/avatars.json`, with the existing avatar fallback. Relationships live independently in `data/ecosystem.json`; a pure module resolves both endpoints automatically. Validation joins against loaded catalog documents, so removals cannot leave dangling edges. No changes to signals, rankings or Tomb.

## Evidence and semantics

Each relationship is stored once with ID, source and target project IDs, type, explicit direction, bilingual purpose and limitations, and official source URL(s), bilingual evidence summary and verification date. Integration points from the integrating project to its integration target. Runtime dependency points from consumer to required runtime component and is scoped to the documented feature, never a blanket dependency. Compatibility and documented co-use are undirected. Official integration and documented combinations have distinct labels and line styles. Reject duplicate edges, reverse symmetric duplicates, self-links, missing sources, invalid dates, invalid types/directions and absent catalog IDs. Do not infer links from protocols, mentions, common dependencies or category proximity.

Start around HAMi, HAMi-core, GPUStack and GPUWorks, then inference engines and GPU schedulers with direct official evidence. Verify GPUStack and the spoken “GPU works” against their actual repositories before publication. Target 10–15 nodes and 15–25 edges softly; evidence wins. Record rejected candidates and version/hardware scope in an evidence audit. Only existing catalog projects are eligible for this pilot.

## Presentation and behavior

Updated by the [detail information architecture plan](2026-12-04-project-detail-information-architecture.md): place a compact ecosystem preview in the supporting sidebar, and open the complete view on demand after readers have the project introduction available. Center identity includes real logo, name and capability labels. Capability navigation is independent of edge semantics, supports multiple capabilities and highlights the current center. Default to six direct neighbors, with explicit expansion and collapse. Desktop offers a readable hub diagram and shared-data relationship cards. Each line has a matching keyboard-accessible evidence control; evidence includes purpose, source, date and conditions. Cards group by relation type. Neighbor controls recenter within the pilot and offer localized full detail links. Mobile defaults to cards and keeps a usable graph toggle. Use vanilla JS and SVG/CSS without a graph dependency. Empty state says relationships have not been curated yet, never that none exist. Native buttons, links and disclosure controls support keyboard use, focus visibility and no-JS reading.

## Verification and delivery

Add meaningful Node tests for validation, direction, endpoint lookup, symmetry, truncation, expansion data, localization and empty states. Run npm test and the complete npm run build pipeline. Inspect HAMi and a deployment/engine project in Chinese and English at desktop and mobile sizes in a real browser, including logos, lines, evidence, recentering, expansion, keyboard and overflow. Save screenshots and document results. Create a PR with plan, evidence, implementation and tests; read its body back, monitor checks and review, fix actionable issues until ready for maintainer review/merge. Do not merge or deploy production.
