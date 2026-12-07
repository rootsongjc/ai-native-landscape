---
name: landscape-sync
description: Synchronize GitHub repository metadata across the AI Native Landscape catalog and report moves and removal candidates.
---

# Synchronize catalog metadata

1. Inventory one repository per project from the English files in `data/projects/`. Fetch GitHub metadata for each distinct repository. Process in batches that fit the available rate limit and track failures separately from verified repository changes. If GitHub reports a rate limit, use its reset information when deciding whether to resume or report deferred checks.
2. Compare with both localized files. Apply the field and evidence rules in [landscape-update](../landscape-update/SKILL.md). Check the final canonical repository against the catalog before applying a transfer or rename. Preserve catalog slugs, translated descriptions, and curated taxonomy unless the evidence supports a requested change.
3. Use [landscape-health](../landscape-health/SKILL.md) to verify suspected archives, missing repositories, and inactivity. Report removal candidates and use [landscape-remove](../landscape-remove/SKILL.md) for any removal included in the task.
4. If repository owners changed, run `npm run sync:avatars`. Run `npm run build` once after applying the metadata changes and inspect the diff for unexpected edits. If the request includes updating computed levels, use `npm run sync:levels` to refresh the generated signals snapshot.
5. Report repositories checked, metadata changes, removal candidates, and checks deferred because of rate limits or errors. If interrupted, resume with the unresolved repositories and compare again against the current files.
