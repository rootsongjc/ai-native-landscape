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
| Health-check removes an archived/404 project | Both language files, its ecosystem node and all incident edges are removed in the proposed PR | Review the removal and its removed edges. Add the Tomb record if it is missing, then review it before merging |
| Manually remove a project | Validation fails if its node or incident edges remain | Delete both language files, remove the node and every incoming/outgoing edge, and record departure on Tomb in the same PR |
| Rename a slug | Validation rejects old endpoint IDs | Treat as an explicit identity migration: update filenames, frontmatter, ecosystem project key and every endpoint together; review route redirects separately |
| Change or remove a relationship | Both detail views, visible counts and graph are rebuilt automatically | Update one record only; check both endpoints |
| Upstream docs change or disappear | Nothing automatically rewrites published claims | Recheck evidence and propose a scoped update or withdrawal |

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

## Review schedule and withdrawal policy

For the pilot, the maintainer reviews the evidence register monthly and rechecks each edge at least every 90 days. Recheck earlier when either project changes its runtime/backend support, makes a major release, changes ownership, or announces deprecation. This is an editorial maintenance schedule, not an existing scheduled automation.

A successful HTTP response is not verification of the relationship. Update `verifiedOn` only after reading the relevant source and confirming the claim and conditions. Update both translations together. A transient timeout, 403 or 429 creates a retry item; it is not proof that an integration stopped working. A dead link should first be replaced by an official relocated or versioned source supporting the same claim.

When an official source withdraws support, narrow the conditions to a still-supported documented path or remove the edge. If no trustworthy source can substantiate the current claim, remove it from the published dataset until reverified. Record the removed edge ID, reason and prior evidence in the PR; Git history preserves the audit trail. Never relabel uncertain evidence as compatibility merely to keep a link on the graph.

For removals, review the complete diff before merging. Restoring a mistakenly removed catalog project also requires restoring and rechecking any edges removed with it. Tomb records remain outside the live relationship graph.

## Next automation stage, not yet implemented

Once the pilot expands, add a read-only maintenance report before automatic discovery:

1. On project-data PRs, report changed stable IDs and their incident edges; flag additions with no curated edges as information, never a failure.
2. Weekly, list evidence older than 90 days and check official URLs with bounded retries and rate limits. Keep timeouts/authentication blocks separate from permanent failures. Generate a report or maintenance PR for review, without changing relationship claims or dates automatically.
3. Optionally search official docs for candidate integrations involving changed projects. Keep these candidates in a separate review queue with source snippets and proposed semantics. They must not render on the public graph until a maintainer accepts the evidence.
4. Prioritize removals/deprecations, then stale high-degree edges, then new candidates. Track the number of overdue and unverified candidates to keep maintenance bounded.

Acceptance for that automation: deterministic fixture tests for add/delete/rename impact, retry tests for 403/404/429/timeouts, no network dependency in the ordinary build, no automatic claim publication or verification-date bumps, and no production write without a reviewed PR.


## Catalog coverage and candidate review

Run `node scripts/ecosystem-coverage.mjs` for current catalog and curated relationship counts. By default it is an offline summary: totals, a per-category breakdown, and the projects without a curated relationship. It makes no network requests.

To also collect links between exact catalog repositories from official Markdown READMEs, run it with an authenticated GitHub CLI, add `--scan-readmes`, and redirect stdout to a JSON file. That report lists each unavailable source by project and repository, and separates raw references from published graph data. A direct repository link can be a dependency clue, comparison, credit or mention. Review its context and an official implementation or guide before adding a relationship.

The [first catalog-wide report](plans/2026-12-04-ecosystem-expansion.md) records scan exposure and remaining gaps. The [candidate queue](reviews/ecosystem-readme-candidates.tsv) is for editorial review and is never imported by the site.
