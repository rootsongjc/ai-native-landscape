# Project detail information architecture

## Reader priorities

The reader first needs to identify the project, understand its purpose and use cases, then decide whether to visit the repository or website. Health signals support evaluation; ecosystem relationships support deeper exploration. Neither should displace the introduction.

## Layout

Desktop uses a readable main column and a 300px supporting sidebar. The title, one-sentence description and GitHub/website actions lead the page. Tags follow the identity instead of preceding it. The main column starts immediately with the existing authored overview, features and use cases, with compact section navigation derived from actual headings. Preserve authored content and its sequence; do not fabricate summaries or usage instructions. Related projects close the reading path and are explicitly category-based suggestions, separate from evidenced ecosystem relationships.

The sidebar contains a compact ecosystem preview (up to six linked project names and avatars, then an explicit full-view control) and project health/facts. Uncurated projects get one quiet sentence. The graph and evidence cards open in an accessible native dialog on demand, retaining keyboard operation, recentering, localization and expansion. No large graph is present in the initial reading flow. Without JavaScript a native disclosure keeps all relationship evidence readable.

Mobile uses identity and actions, authored content, then supporting sidebar information. Long descriptions wrap naturally; metadata and recommendation density are reduced. The full ecosystem dialog keeps its cards-first mobile presentation.

## Visual system

Retain IBM Plex Sans/system CJK and current tokens: canvas #f5f7fa, surface #ffffff, text #141c28, muted #4f5c6e, border #d6dde5, accent #17639b, with existing dark equivalents. Use title size for identity, 1.15rem article headings, 0.9rem sidebar headings, and subdued metadata. Remove competing nested metric pills and decorative card shadows. Keep body reading width below 80 characters, generous section spacing and compact supporting rows.

## Acceptance

Check HAMi and GPUWorks plus an uncurated project in both languages at desktop and mobile widths. The overview appears before ecosystem in DOM reading order; the desktop preview is a sidebar, not a full-width section. Verify modal open/close/Escape/focus return, all prior graph behaviors after opening, no-JS fallback, light/dark layout, long-name wrapping, no overflow and unchanged score/share controls. Update browser checks and capture full-page screenshots so information hierarchy is visible. Run Node tests and full build, update existing PR without merging.
