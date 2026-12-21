# Contributing

Contributions are welcome. This guide covers adding projects, updating data, and submitting pull requests.

## Prerequisites

- Node.js 20+
- npm

## Local Setup

```bash
git clone https://github.com/rootsongjc/ai-native-landscape.git
cd ai-native-landscape
npm install
npm run dev          # http://127.0.0.1:4173
```

## Inclusion Standards

A new project must meet every requirement below. The same list is published on the
[methodology page](https://landscape.jimmysong.io/methodology/), and the thresholds are
defined once as `INCLUSION` in `src/lib/landscape.mjs`.

1. A public GitHub repository that is not a fork and is not archived.
2. An open source license that GitHub can detect.
3. At least 200 GitHub stars.
4. The repository is at least 60 days old and has a commit in the last 90 days.
5. A software project, not an awesome list, prompt collection, documentation-only repository, or landing page.
6. Not already listed, and it fits an existing subcategory.

Meeting these requirements makes a project eligible for review; it does not guarantee a
listing. Maintainers also weigh relevance to AI Native systems and differentiation in
crowded categories.

### How submissions are triaged

The `triage` workflow (`scripts/triage-submission.mjs`) checks every submission issue and
every external pull request that adds a project. It posts one comment with the result of
each check and applies a label, acting as the **AI Native Landscape Bot** GitHub App
(`ai-native-landscape-bot[bot]`):

| Label | Meaning | What happens |
|---|---|---|
| `eligible` | All requirements are met | Stays open for maintainer review |
| `not-yet-eligible` | One or more requirements are not met | Closed as not planned |
| `duplicate` | The repository is already listed | Closed as not planned |
| `needs-info` | No valid GitHub repository could be found, or a PR touches unrelated files | Stays open until fixed |
| `exception` | Applied by a maintainer only | Star, age, and activity requirements are waived |

A submitter can comment `/recheck` to run the checks again; a closed `not-yet-eligible`
submission is reopened automatically once it qualifies. Each author may have at most two
open submissions at a time.

To check a submission locally without changing anything:

```bash
GITHUB_TOKEN=$(gh auth token) npm run triage -- --number 48 --dry-run
```

## Adding a New Project

### Option 1: GitHub Issue (Recommended for new contributors)

1. Go to [Submit Project](https://github.com/rootsongjc/ai-native-landscape/issues/new?template=add-project.yml).
2. Fill in the issue form with project details.
3. The automated check replies with the result. A maintainer reviews eligible projects and adds them.

### Option 2: Pull Request

1. Search the [landscape](https://landscape.jimmysong.io) to confirm the project is not already listed.

2. Create two markdown files in `data/projects/`:

**`data/projects/<slug>.en.md`**:

```markdown
---
name: Project Name
slug: project-name
homepage: https://example.com/
repo: https://github.com/org/repo
license: Apache-2.0
category: coding-devtools
subCategory: mcp-tools
tags:
  - AI Agent
  - MCP
description: Short English description of the project.
author: Organization
ossDate: '2025-01-01T00:00:00.000Z'
status: tracked
---
```

**`data/projects/<slug>.zh.md`**:

```markdown
---
name: Project Name
slug: project-name
homepage: https://example.com/
repo: https://github.com/org/repo
license: Apache-2.0
category: coding-devtools
subCategory: mcp-tools
tags:
  - AI Agent
  - MCP
description: 项目的中文简介。
author: Organization
ossDate: '2025-01-01T00:00:00.000Z'
status: tracked
---
```

The markdown body below the frontmatter can contain extended project description in the respective language.

1. Validate the data:

```bash
npm run validate
```

1. Build to verify everything works:

```bash
npm run build
```

1. Commit and open a pull request.

### Required Fields

| Field | Rules |
|---|---|
| `slug` | Lowercase alphanumeric and hyphens only (`^[a-z0-9-]+$`). Must be unique. |
| `name` | Non-empty string. |
| `repo` | Valid GitHub repository URL. Must be unique across all projects. |
| `category` | Must match a top-level key from `data/categories.yaml`. |
| `subCategory` | Must match a subcategory key that belongs to the declared `category`. |
| `description` | Non-empty string in each file: English in `.en.md`, Chinese in `.zh.md`. |

### Category and SubCategory Keys

Refer to `data/categories.yaml` for the full list. The 8 categories are:

- `agents` -- Agent Systems
- `rag-knowledge` -- Knowledge & Context
- `models-modalities` -- Models & Modalities
- `inference-serving` -- Inference & Runtime
- `training-optimization` -- Training, Evaluation & Optimization
- `coding-devtools` -- Developer Tooling
- `applications-products` -- Applications & Experience
- `platform-infra` -- Platform & Infrastructure

If you are unsure which category to use, leave `subCategory` empty and let the auto-classification rules in `scripts/lib.mjs` assign one based on your tags.

### Status Values

| Status | Meaning |
|---|---|
| `tracked` | Listed and actively tracked |

`tracked` is the only valid value. A project that should no longer be listed is removed, see [Project Removal](#project-removal).

### Project Levels

Do not set a level or a `featured` flag in a project file; the schema rejects both. Each project's level (`mature`, `growing`, `emerging`) is computed from its health, and it decides the order within a category. Star count, foundation membership and vendor neutrality are not considered.

| Dimension | Scoring |
|---|---|
| Community health (overall health score) | 4 points ≥ 85 · 3 points ≥ 80 · 2 points ≥ 70 · 1 point ≥ 60 |
| Contributor base | 2 points ≥ 150 contributors · 1 point ≥ 30 |
| Sustained activity | 2 points: ≥ 300 commits in the last year and a commit in the last 30 days · 1 point: ≥ 50 commits and a commit in the last 90 days |
| Track record | 2 points: repository created ≥ 730 days ago · 1 point: ≥ 365 days ago |

| Level | Rule |
|---|---|
| `mature` | 10 points: full marks on every dimension |
| `growing` | At least 5 points, with at least 2 for community health and at least 1 for sustained activity |
| `emerging` | Every other listed project |

A new project is `emerging` until the next `npm run sync:levels` run picks up its signals. To change how projects are ranked, propose a change to the standard in `src/lib/levels.mjs`, which applies to every project.

## Updating an Existing Project

1. Edit the relevant files in `data/projects/` (`<slug>.en.md` and `<slug>.zh.md`).
2. Run validation:

```bash
npm run validate
```

1. Open a pull request with a clear description of the change.

Common updates: category reclassification, URL changes, description improvements.

## Maintaining Ecosystem Relationships

Follow the [ecosystem maintenance guide](ecosystem-maintenance.md) when adding, deleting or renaming projects, or changing documented integrations. Relationships are curated independently from catalog entries. Health-check removals prune their nodes and edges automatically; manual removals must do the same in their PR, or validation fails. New projects do not automatically acquire inferred relationships.

Two automated checks report on relationships and change nothing. On every PR, the `ecosystem-impact` check lists the projects the PR adds, removes or renames with the relationships that touch them, as a job summary and one comment. Weekly, the `ecosystem-maintenance` workflow lists stale evidence, sources that no longer carry their quote and new README candidates in one tracked issue. Act on a report in a PR of your own. To confirm that a change needs no network, run `npm test` and `npm run build` with the offline guard as described in the guide.

## Fixing Data Issues

Run validation to identify problems:

```bash
npm run validate
```

The validator checks:

- Schema compliance against `data/schema.project.json`
- Category and subCategory keys exist and are correctly paired
- Duplicate slugs or repository URLs
- Missing bilingual descriptions
- Category concentration warnings

Fix the reported issues in the project markdown files and re-run validation.

## Pull Request Checklist

Before submitting a PR, verify:

- [ ] `npm run validate` passes with no errors
- [ ] `npm run build` completes successfully
- [ ] Both `.en.md` and `.zh.md` files are included for new projects
- [ ] `category` and `subCategory` match valid keys in `data/categories.yaml`
- [ ] `repo` is a valid GitHub URL
- [ ] No duplicate slugs or repositories
- [ ] Ecosystem nodes and incident edges are updated for removals or slug migrations; relationship changes include reviewed official evidence in both languages
- [ ] Descriptions are present in both Chinese and English

The CI workflow (`.github/workflows/ci.yml`) runs `npm run build` on every push and pull request, which includes validation. PRs that fail validation cannot be merged.

## Project Removal

Projects are removed when:

- The repository has been archived or deleted
- No commits or releases for 6+ consecutive months
- The project has announced end-of-life

To remove a project, delete both language files (`<slug>.en.md` and `<slug>.zh.md`) in a pull request, and run `npm run sync:avatars` to drop avatar entries no other project uses. Record the departure on the Tomb page in `data/lifecycle/records.json`, which is separate from the catalog. The weekly `health-check` workflow proposes removals for archived or deleted repositories in a pull request that a maintainer reviews and merges, and writes the Tomb record of each project it removes.

For each record, cite the first listing and removal commit or PR, record the category and repository as listed, and add an API repository-state snapshot and date. Set `ownerAvatarId` to the owner's numeric GitHub user ID from `gh api users/<owner>`, or omit it if the owner cannot be read so the default logo is used. Use `archived` when the repository was archived at removal, `gone` when it returned 404 (which may mean private or temporarily inaccessible), and `removed` for other removals; give the reason only when a source supports it. Use `proposed` without a removal date while the removal PR is open. Supply English and Chinese notes and cite their source; leave unknown facts and unsupported death or successor claims unset. A successor needs a source and relation. Repository renames that remain listed are not removals. Run `npm test` and `npm run build`.
