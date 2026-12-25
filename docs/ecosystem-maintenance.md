# Ecosystem relationship maintenance

## Ownership and source of truth

Catalog identity lives in `data/projects/<slug>.{en,zh}.md`. A slug is the stable project ID, independent of its display name, GitHub organization and category. Curated relationships live in `data/ecosystem.json`; store each edge once. The build derives both endpoint views, counts and diagrams from that record. Never maintain reverse copies or edit rendered pages.

The contributor proposing a relationship supplies evidence and both translations. A repository maintainer reviews the identity, meaning, direction and scope before merging. Adding a catalog project does not require inventing a relationship. The empty state means “not yet curated,” not “no ecosystem.”

## What updates automatically today

| Change | Automatic behavior | Maintainer action |
| --- | --- | --- |
| Add a catalog project | Existing edges remain unchanged; the new detail has an uncurated empty state | Optionally propose directly evidenced relationships to other listed projects |
| Edit name, repo URL or logo | Detail labels and avatar lookup use current catalog data at build time | Keep the slug; sync avatars after an owner change; check whether the documented integration still applies |
| Change category or tags | Catalog classification updates; relationship semantics do not change | Review ecosystem capability labels separately; they support multiple roles and are not inferred from taxonomy |
| Health-check removes an archived/404 project | Both language files, its ecosystem node and all incident edges are removed, and its Tomb record is added, in the proposed PR | Review the removal, its removed edges and the Tomb record before merging |
| Manually remove a project | Validation fails if its node or incident edges remain | Delete both language files, remove the node and every incoming/outgoing edge, and record departure on Tomb in the same PR |
| Rename a slug | Validation rejects old endpoint IDs | Treat as an explicit identity migration: update filenames, frontmatter, ecosystem project key and every endpoint together; review route redirects separately |
| Change or remove a relationship | Both detail views, visible counts and graph are rebuilt automatically | Update one record only; check both endpoints |
| Upstream docs change or disappear | Nothing rewrites published claims. The weekly report lists a quote that no longer stands on its cited line and a page that answers 404 or 410 | Recheck evidence and propose a scoped update or withdrawal |

Automatic cleanup is deliberately limited to confirmed catalog removals. It does not silently repair mistyped IDs, invent new edges, transfer relationships to a successor or refresh verification dates.

## Adding or updating an edge

1. Confirm both endpoints already meet catalog inclusion standards. Resolve the actual repository, not just a similar product name. A new catalog entry follows the normal inclusion process first, or is reviewed together in the same PR.
2. Read an official integration guide, runtime documentation or reproducible official example. Shared protocols, categories, dependencies, logo walls and mentions alone are insufficient.
3. Choose the narrowest supported meaning:
   - `integration`: directed from integrating project to integration target.
   - `runtime-dependency`: directed from consumer to required runtime, scoped to the documented feature.
   - `compatibility`: undirected, explicit compatibility evidence.
   - `co-use`: undirected, a documented combination, without implying official integration or dependency.
4. Add the missing capability memberships under `projects`, referencing existing capability keys or bilingual new labels. Do not duplicate project names or avatars here.
5. Store a unique edge ID, endpoints, type/direction, bilingual purpose and conditions, and at least one official evidence URL with bilingual summary and the actual review date. Prefer a versioned document or immutable repository permalink when available. State version/hardware restrictions explicitly. The pilot allows one edge per unordered pair; describe its documented scope in one record instead of publishing competing reverse or duplicate edges.
6. Run `npm run validate`, `npm test` and `npm run build`. Open both endpoint details in both languages. If UI/layout or neighbor count changes, check desktop/mobile, expansion, evidence controls and recentering.
7. In the PR, list added/changed/removed edge IDs, source links, old and new scope, and anything still unverified. Merge only after maintainer evidence review and passing CI.

The existing validator blocks dangling IDs, self-loops, duplicate pairs, invalid type/direction, missing bilingual text or evidence, invalid HTTPS URLs and invalid verification dates. These checks establish data integrity, not the truth of a source.

An evidence summary quotes the cited line as written between “ and ”: the weekly report looks for that quote, in the English summary first and in the Chinese one as a fallback, so both carry the same quote. The Chinese summary may explain the quote in Chinese before it, as in `提供方表格说明可在欢迎页安装并登录 Claude Code。原文：“…”`. A quote keeps the inline Markdown of its source, such as code, bold text and links. The ecosystem views render it, and resolve a relative link against the cited file in the same repository at the same revision; a relative link that would leave them is shown as its text.

## Review schedule and withdrawal policy

For the pilot, the maintainer reviews the evidence register monthly and rechecks each edge at least every 90 days. Recheck earlier when either project changes its runtime/backend support, makes a major release, changes ownership, or announces deprecation. The [weekly report](#weekly-maintenance-report) lists the evidence that has passed that age and the sources that no longer carry their quote. The review itself is an editorial decision and stays manual.

A successful HTTP response is not verification of the relationship. Update `verifiedOn` only after reading the relevant source and confirming the claim and conditions. Update both translations together. A transient timeout, 403 or 429 creates a retry item; it is not proof that an integration stopped working. A dead link should first be replaced by an official relocated or versioned source supporting the same claim.

When an official source withdraws support, narrow the conditions to a still-supported documented path or remove the edge. If no trustworthy source can substantiate the current claim, remove it from the published dataset until reverified. Record the removed edge ID, reason and prior evidence in the PR; Git history preserves the audit trail. Never relabel uncertain evidence as compatibility merely to keep a link on the graph.

For removals, review the complete diff before merging. Restoring a mistakenly removed catalog project also requires restoring and rechecking any edges removed with it. Tomb records remain outside the live relationship graph.

## Automated maintenance

Two workflows report on the relationships. Both are read-only: neither changes a relationship, an evidence entry or a `verifiedOn` date, and neither writes to the repository. Whatever they find is decided by a maintainer in a reviewed pull request. The rules are held by tests in `scripts/*.test.mjs`: fixture tests for the impact of an added, removed and renamed project, and classification tests for every status with a fake transport.

### Ecosystem impact of a pull request

The `ecosystem-impact` workflow (`.github/workflows/ecosystem-impact.yml`) runs on every pull request when it is opened, reopened or pushed to. `scripts/ecosystem-impact.mjs` compares the pull request with its fork point on the base branch and reports:

- the projects added, removed and renamed. A stable ID is the file name under `data/projects` and the key in `data/ecosystem.json`. A renamed project is one whose file git reports as moved.
- for each of them, the number and IDs of the relationships that touch it. A removed project is listed with the relationships of the base revision and any that still name it. A renamed one is listed with those carried to the new ID, those dropped and those left on the old ID.
- the relationships the change adds, removes or edits.
- every project of the change that has no curated relationship, marked as information: an added one, and one whose files changed without being added, removed or renamed. An added project without relationships is uncurated, not defective.

The report is the job summary and one comment on the pull request, which each run edits in place. A pull request from a fork gives the job a read-only token: the comment is then skipped with a warning and the summary carries the report.

The job fails only when the ecosystem data of the pull request has an error that `npm run validate` reports as well, for example a removed project whose relationship was left behind, or a renamed slug that still appears as an endpoint. Errors in project files are reported by the `ci` workflow.

To run it for one pull request: `gh workflow run ecosystem-impact.yml -f number=<n>`. The run asks GitHub for the branch that pull request targets and compares with it. Locally, `npm run ecosystem:impact -- --base origin/main --head <branch>` prints the report; add `--number <n>` to update the comment and `--dry-run` to print it instead.

### Weekly maintenance report

The `ecosystem-maintenance` workflow (`.github/workflows/ecosystem-maintenance.yml`) runs `scripts/ecosystem-maintenance.mjs` every Tuesday at 04:47 UTC and can be started at any time. The report has five sections:

1. Evidence older than 90 days by `verifiedOn`, grouped by relationship.
2. Pinned sources. Every evidence entry that cites a file at a commit is fetched again through the GitHub API, once per file however many entries share it, and the quoted text (the part of the summary between “ and ”) is looked for on the cited line. An entry is `confirmed`; `moved` (the quote stands elsewhere in the file); `missing`; `unavailable` (404 or 410: the file, the commit or the repository is gone); `transient` (a timeout, 403, 429 or a 5xx); `blocked` (any other status); or `unchecked` (the run stopped before it). An entry whose summary paraphrases instead of quoting is `unquoted` and cannot be checked.
3. Live pages. Every entry that cites a documentation page is requested: `ok`, `gone` (404 or 410), `transient` or `blocked`.
4. Projects in the catalog with no curated relationship, by category. This is information, the same list as `node scripts/ecosystem-coverage.mjs`.
5. Candidate queue. The README scan reads the README of every project without a relationship and of every project added since the previous report, and lists references to other catalog repositories that are neither published nor already in the review queue, with the line of the README that carries the link.

A request that times out or answers 403, 429 or a 5xx is attempted up to three times, honouring `retry-after`, and then reported as transient. It is never reported as a dead source, and the next run checks it again.

The report appears in three places: the job summary, the artifact `ecosystem-maintenance-report` (the Markdown report and a JSON file with the complete lists, kept for 28 days) and one tracked issue titled “Ecosystem maintenance report” with the label `ecosystem-report`. The issue is opened when a report has something to act on and its body is replaced by each later report, so there is never a second one. It is reopened when action is needed again, and a report with nothing to act on creates nothing. Action is needed for stale evidence, a moved, missing or unavailable source, a page that is gone, a new candidate reference, or a run that stopped early.

Start it by hand when GitHub drops the schedule: `gh workflow run ecosystem-maintenance.yml`. Pass `-f since=YYYY-MM-DD` to choose the date from which added projects count as new. Without it, the run looks back to the last successful run, so a dropped week is not a lost week, or 7 days on the first run. Nothing in the workflow depends on being started by the schedule. A local run writes the same report and leaves the issue alone:

```bash
GITHUB_TOKEN=$(gh auth token) npm run ecosystem:report -- --since 2026-11-28 --out report.md --details report.json
```

The run uses one token and makes one API request per pinned file, plus one GraphQL request per 24 READMEs. REST and GraphQL have separate limits; it keeps a reserve of 20 requests of each for writing the report. When a rate limit is reached or runs low, it stops making requests at once, writes the partial report with a notice at the top, updates the issue with it and fails the job, so that the gap is seen. READMEs read before the limit are reported, the others stay unscanned. The issue is created once and never replayed, so a lost answer cannot open a second one. The job has a hard limit of 25 minutes.

### What stays manual

- Every change to `data/ecosystem.json`: correcting or replacing evidence, narrowing or removing an edge, and any `verifiedOn` date, after reading the source.
- Reviewing README candidates. They stay in the report and in the review queue until a maintainer adds a relationship with evidence.
- The monthly review of the evidence register.
- Starting the weekly report when GitHub drops the schedule.

## No network in the build

The ordinary build and the default test command make no network requests, and CI enforces it. Both run with `scripts/offline-guard.mjs` preloaded, which refuses every request that leaves the machine (`fetch`, `http`, `https`, `net`, `tls` and DNS) and fails the step even when the caller swallowed the error. A DNS resolver query (`dns.resolve*`, `reverse`) is always refused, because it goes to the configured DNS server whatever name it asks for; `dns.lookup` is allowed for a loopback name. A loopback address is allowed, because a test reads pages from a server it starts itself. Astro's usage telemetry is switched off in `astro.config.mjs`: it was the one request the build used to make.

To check it locally:

```bash
NODE_OPTIONS="--import=$PWD/scripts/offline-guard.mjs" npm test
NODE_OPTIONS="--import=$PWD/scripts/offline-guard.mjs" npm run build
```

A script that needs the network has its own `npm run` command and takes a token. Its tests inject a fake transport and a fake API address, so `npm test` stays offline.

## Catalog coverage and candidate review

Run `node scripts/ecosystem-coverage.mjs` for current catalog and curated relationship counts. By default it is an offline summary: totals, a per-category breakdown, and the projects without a curated relationship. It makes no network requests.

To also collect links between exact catalog repositories from official Markdown READMEs, run it with `GITHUB_TOKEN` set or an authenticated GitHub CLI, add `--scan-readmes`, and redirect stdout to a JSON file. Add `--only a,b,c` to read those projects only, which is what the weekly report does for the projects it needs. That report lists each unavailable source by project and repository, and separates raw references from published graph data. A direct repository link can be a dependency clue, comparison, credit or mention. Review its context and an official implementation or guide before adding a relationship.

The [first catalog-wide report](plans/2026-12-04-ecosystem-expansion.md) records scan exposure and remaining gaps. The [candidate queue](reviews/ecosystem-readme-candidates.tsv) is for editorial review and is never imported by the site.
