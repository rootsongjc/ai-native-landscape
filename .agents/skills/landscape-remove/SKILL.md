---
name: landscape-remove
description: Remove an approved dead or out-of-scope AI Native Landscape project, update dependent catalog data, and record the departure in the Tomb.
---

# Remove a landscape project

1. Identify the canonical repository and exact catalog slug. Verify the reason for removal and retain its source. Check whether a 404 reflects a move or an access problem. If the same project moved, update the repository URL in both language files.
2. Before deleting the files, collect their project metadata, original listing evidence, and the GitHub owner avatar ID from `data/avatars.json` or GitHub. Use `data/lifecycle/records.json` and `scripts/lifecycle.test.mjs` for the record shape. Update the applicable record or add one with the listing and repository-check dates, source links, and an accurate outcome. For a completed removal, set `removedDate` to the date of the catalog removal change and link `removalSource` to its evidence. For a proposal that keeps the project listed, use `outcome: proposed`, link the proposal, and omit `removedDate`.
3. Delete both `data/projects/<slug>.en.md` and `data/projects/<slug>.zh.md` for a removal. Remove the project entry and any relationships with that slug as source or target in `data/ecosystem.json`, and remove the project entry in `data/governance.json`. Review remaining references to the slug and keep intentional historical links.
4. Run `npm run sync:avatars` to prune catalog owners no longer used. Run `npm run build` and `node --test scripts/lifecycle.test.mjs` to verify the catalog and Tomb record.
5. Publish the removal through a maintainer-reviewed PR when authorized. Include the reason and its evidence in the PR. If the PR provides the removal source, create the PR first and add the source link to the record before merge.

For batch removals, gather evidence for each project and run validation after the full set of changes. To restore a project, locate both files in Git history and reassess eligibility using [landscape-add](../landscape-add/SKILL.md). Review the Tomb record and any ecosystem relationships as part of the restoration.

The only catalog status is `tracked`. Tomb outcomes belong in the lifecycle data.
