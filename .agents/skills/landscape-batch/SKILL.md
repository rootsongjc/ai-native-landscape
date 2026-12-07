---
name: landscape-batch
description: Import multiple AI Native Landscape projects from a JSON file, CSV file, or list of GitHub repository URLs.
---

# Import landscape projects in bulk

1. Accept a JSON array of objects or a CSV with a `url` field and optional `category` and `subCategory` hints. Also accept plain-text lists and URLs in the request. Treat each GitHub repository as a candidate. Normalize repository URLs, resolve redirects, and deduplicate by canonical owner and repository within the batch and against the catalog. Check for slug collisions separately.
2. Read [landscape-add](../landscape-add/SKILL.md) and apply its inclusion, classification, and bilingual authoring rules to each candidate. Treat supplied descriptions, licenses, and taxonomy keys as input to verify. Keep existing entries out of the import.
3. Record the reason for each skipped or deferred candidate. If GitHub rate-limits the batch, keep completed work and report the unresolved repositories so a later run can resume. Recheck the catalog before writing each remaining entry.
4. Write complete `.en.md` and `.zh.md` pairs for eligible projects. Run `npm run sync:avatars` once after the additions, then run `npm run build` and review the complete diff.
5. Report what was added, already listed, ineligible, or left unresolved, with repository URLs and reasons for skipped candidates.
