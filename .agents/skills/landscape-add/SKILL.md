---
name: landscape-add
description: Add one project to the AI Native Landscape from a GitHub repository URL or an inclusion issue.
---

# Add a landscape project

1. Resolve the canonical repository and read its README, license, and relevant docs. For an inclusion issue, run `npm run triage -- --number <issue> --dry-run` with `GITHUB_TOKEN` set. If GitHub CLI is already authenticated, use `GITHUB_TOKEN="$(gh auth token)" npm run triage -- --number <issue> --dry-run`. For a repository URL, apply the same checks using `INCLUSION` in `src/lib/landscape.mjs` and the decision logic in `scripts/triage-submission.mjs`. Review ambiguous licenses against the repository's license text.
2. Check `data/projects/` for the canonical GitHub owner and repository, comparing case-insensitively and resolving renamed repositories. Check that the proposed slug is unique. Use a stable lowercase, hyphenated slug.
3. Choose the category and subcategory in `data/categories.yaml` that match the project's primary function. Compare similar entries and check the classification rules in `scripts/lib.mjs` when tags could change the resolved category. If no valid pair fits, skip the entry and explain why.
4. Add `data/projects/<slug>.en.md` and `data/projects/<slug>.zh.md`. Use `data/schema.project.json` and a nearby project as examples. Set the same slug, canonical repo, category, subcategory, and `status: tracked` in both files. Keep other shared metadata consistent and localize the description and Markdown body. Use upstream evidence for claims and dates. Choose descriptive tags from upstream topics or documentation, and explain the project’s main capabilities and use cases in each language. Leave computed levels and generated signals to the data pipeline.
5. Run `npm run sync:avatars` to resolve new owners and `npm run build` to validate the catalog and render both detail pages. Review the diff for the bilingual pair and any related avatar changes.

For multiple projects, use [landscape-batch](../landscape-batch/SKILL.md).
