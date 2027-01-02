# Annual reports

Each edition is a bilingual page and two PDFs:

| | English | Chinese |
| --- | --- | --- |
| Page | `/reports/<year>/` | `/zh/reports/<year>/` |
| PDF | `/reports/<year>/ai-native-landscape-<year>-en.pdf` | `/reports/<year>/ai-native-landscape-<year>-zh.pdf` |
| Data | `/reports/<year>/data.json` | same file |

An edition has two source files:

- `data/annual-reports/<year>.json`: the snapshot, written by `npm run report:build`. Never edit it by hand.
- `data/annual-reports/<year>.copy.mjs`: the headlines, text and forecasts in both languages. Figures are computed from the snapshot; do not type them in.

The build fails if a snapshot has no text file, so add both in the same pull request.

## Publish an edition

Collect in the first days of January. Commits, pull requests, issues and releases cover the calendar year in UTC, but stars, forks and repository files are read on the day you run the command.

1. Collect the data. This needs the network and a GitHub token (`GITHUB_TOKEN`, or a signed-in GitHub CLI):

   ```bash
   npm run report:build -- --year 2027
   ```

   Responses are cached in `node_modules/.cache/annual-report/<year>/`, so an interrupted run continues where it stopped. Add `--refresh` to read everything again.

2. Copy the previous `<year>.copy.mjs` to the new year and rewrite it. The charts stay, but the findings are new each year: check that every headline is still true. Start the watch list by checking last year's forecasts.

3. Preview with `npm run dev`, then build the site and print the PDFs:

   ```bash
   npm run build
   npm run report:pdf -- --year 2027
   ```

   Printing needs Chrome or Chromium; set `CHROME_BIN` if it is not found. The PDFs come from `/reports/<year>/print/` and `/zh/reports/<year>/print/`, which are laid out for A4 and left out of the sitemap. Look through both files: longer text can push a chart off its page.

4. Commit the snapshot, the text file and the PDFs in `public/reports/<year>/`.

## How the figures are defined

- The date a project was listed plays no part in any ranking.
- `src/lib/annual-report.mjs` derives every figure. The page, the PDF and the text all read its result.
- Growth compares projects with at least 200 commits in the previous year (50 for subfields).
- Time to merge is the median of up to 50 pull requests that merged in the target UTC year, ordered by most recently updated. A project needs at least five sampled merges.
- Release counts are based on the first 100 releases returned by GitHub, filtered by publication year. If more pages exist, the count is flagged as potentially incomplete.
- The AI-signed share reads a sample of each month's commits and counts explicit signatures only. It averages projects, not commits, and is a lower bound. The rules are in `src/lib/annual-report-signals.mjs`.
- A project depends on one account when that account made at least 75% of its sampled commits. Bots, release accounts and coding agents are left out.
- This edition does not collect historical star data or report stars gained during the year. Stars per day is a lifetime average as of the collection date. Once there are two snapshots, the change in stars can be computed by comparing them.

## Where things are

- `src/components/AnnualReportPage.astro`: the web page
- `src/components/AnnualReportPrint.astro`: the PDF pages
- `src/components/report/`: one file per chart, shared by both
- `src/styles/annual-report.css`, `src/scripts/annual-report.js`: styling and interaction
