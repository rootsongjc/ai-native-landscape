---
name: landscape-health
description: Audit AI Native Landscape catalog health, identify repository moves, archives, missing repositories, and inactivity, and propose follow-up.
---

# Audit catalog health

For a catalog-wide scan, start with the same script used by the weekly health-check workflow.

```sh
node scripts/health-check.mjs --dry-run
```

An authenticated `GITHUB_TOKEN` gives the scan a higher API rate limit. The script detects archives, missing repositories, and moves. Exit code 1 indicates proposed changes and exit code 2 indicates a runtime error. Read the summary for skipped repositories and individual API failures even when the command exits successfully. For inactivity, use the dated signals in `data/signals.json` as a starting point and verify current upstream activity before relying on them.

For an individual repository, inspect the upstream metadata.

```sh
gh api repos/OWNER/REPO --jq '{full_name, archived, disabled, pushed_at}'
```

If a repository returns 404, verify public access and check for a move before proposing removal. Report permission errors, rate limits, and unresolved checks separately. Record evidence for inactivity, including any explicit upstream end-of-life announcement or release activity relevant to the project.

Summarize repository moves, verified removal candidates, and unresolved cases. For each candidate, include the slug, repository URL, observed state, and supporting evidence. For an authorized removal, follow [landscape-remove](../landscape-remove/SKILL.md). The weekly workflow opens a reviewable PR for its catalog changes.
