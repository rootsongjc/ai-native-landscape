# GPU inference pilot verification

## Automated checks

- `npm test`: 52 passed, including ecosystem validation and the existing Tomb/static build regression.
- `npm run build`: passed the complete validation, index, export, worker manifest and Astro build pipeline; 765 projects, 2,813 generated pages.
- `git diff --check`: passed.
- Existing concentration warning remains: agent-frameworks contains 93/765 projects. No project data or classification was changed.

The new Node tests cover catalog references, self-loops, duplicate and reversed symmetric edges, required evidence, unsafe source URLs, type/direction consistency, valid dates, bilingual fields, endpoint lookup with incoming/outgoing semantics, six-neighbor truncation, expansion and honest localized empty states.

## Real Chromium browser checks

Built output served locally at `http://127.0.0.1:4175` with `python -m http.server 4175 --directory dist --bind 127.0.0.1`. Browser checks use `scripts/ecosystem-browser-check.mjs`, which accepts a standard Playwright Page. The IDE Playwright runner executed the exported function body against the built site; no browser package or UI framework was added to the site.

To reuse in a Playwright-equipped environment:

```js
import { chromium } from 'playwright';
import { checkEcosystem } from './scripts/ecosystem-browser-check.mjs';
const browser = await chromium.launch();
const page = await browser.newPage();
console.log(await checkEcosystem(page, {
  baseURL: 'http://127.0.0.1:4175',
  screenshotDir: 'docs/plans/screenshots',
}));
await browser.close();
```

| Project | Language | Viewport | Result | Screenshot |
| --- | --- | --- | --- | --- |
| HAMi | English | 1440×1050 | Passed | [Desktop](screenshots/hami-en-desktop.png) |
| HAMi | English | 390×1050 | Passed | [Mobile](screenshots/hami-en-mobile.png) |
| HAMi | Chinese | 1440×1050 | Passed | [Desktop](screenshots/hami-zh-desktop.png) |
| HAMi | Chinese | 390×1050 | Passed | [Mobile](screenshots/hami-zh-mobile.png) |
| GPUWorks | English | 1440×1050 | Passed | [Desktop](screenshots/gpuworks-en-desktop.png) |
| GPUWorks | English | 390×1050 | Passed | [Mobile](screenshots/gpuworks-en-mobile.png) |
| GPUWorks | Chinese | 1440×1050 | Passed | [Desktop](screenshots/gpuworks-zh-desktop.png) |
| GPUWorks | Chinese | 390×1050 | Passed | [Mobile](screenshots/gpuworks-zh-mobile.png) |

Each case verifies the selected overview, restored project header placement and the keyboard-operated four-dimension disclosure, tab switching, browser history, direct ecosystem links, real avatars, graph/list defaults, no page overflow, keyboard evidence, official source links, expansion, recentering and localized detail destinations. HAMi also verifies relationship type filtering. Alook was checked in both languages for its uncurated ecosystem tab. Without JavaScript, the ecosystem link jumps to all eight HAMi relationship cards with native evidence disclosure.

Chinese ecosystem screenshots show the [desktop graph](screenshots/hami-zh-ecosystem-desktop.png) and [mobile list](screenshots/hami-zh-ecosystem-mobile.png).

## Scope and remaining limits

This is a curated pilot, not automatic relationship discovery or a claim of exhaustive ecosystem coverage. Official source review does not replace running the GPU combinations on hardware. Avatar URLs remain external GitHub resources. Mobile diagrams intentionally scroll inside their own container; cards are the primary mobile representation. After the expansion, the first view renders only the current project's direct relations. Recenter fetches the selected project's view on demand. No runtime graph dependency, production deployment or merge is included.

The task-level `@RTK.md` reference was not present in this worktree or the checked ancestor/config locations. Repository AGENTS.md and the required codebase-memory workflow were followed; excluded scripts were inspected through source fallback.

## Review follow-up

The health-check removal workflow now removes ecosystem nodes and their incoming/outgoing edges alongside deleted catalog projects, so strict validation cannot block the maintenance PR on stale references. Two isolated subprocess tests mock archived and missing repositories, preserve unrelated relationships, and verify that dry runs leave both languages and the dataset unchanged. The complete test and build pipelines passed again after this change.

Behavioral mutation and truncation tests use an independent synthetic graph, so legitimate catalog removals cannot break assumptions about HAMi or edge ordering. Live catalog integrity is still validated separately.

## Detail information architecture follow-up

The approved Figma layout replaces the earlier modal and article-anchor navigation with overview and ecosystem tabs. Health remains visible in both states and uses the score API's analysis date. The eight browser cases were rerun and the screenshots updated against the approved arrangement.

The original project header was restored at the maintainer’s request. PR-Agent was checked in dark mode at 1440px, 390px and 320px, including the live ring, four-dimension disclosure and no horizontal overflow.
