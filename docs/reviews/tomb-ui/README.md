# Tomb UI review

The project identity is the primary navigation target: logo, name and repository address share one native link, with a small external-link icon beside the name. There is no repeated CTA or button strip. Historical evidence stays outside that link so dates, notes and successor sources remain independently accessible and selectable. Unavailable destinations have a plain identity block with an explicit unavailable label.

The existing IBM Plex Sans typography and theme palette are retained: white `#ffffff`, text `#141c28`, muted `#4f5c6e`, border `#d6dde5`, blue `#17639b`, and archival amber `#8f5a13`, with the site's dark theme equivalents. Larger names and logos establish hierarchy; amber identifies the archived outcome. Three aligned date columns stay in three compact columns on small screens. Icons accompany the short labels Listed / Flagged / Removed and 收录 / 标记 / 移除. Full meanings are available as accessible descriptions and date-link names, with hover titles on the labels. Unknown dates are explicit. First catalog flags, catalog removal and upstream archive dates are separate concepts; the records do not supply actual upstream archive dates.

## Screenshots

Captured in a real Chromium browser at 1440 × 1000 and 390 × 844.

| View | Before | After |
| --- | --- | --- |
| English desktop | [Before](before-en-desktop.png) | [After](after-en-desktop.png) |
| English mobile | [Before](before-en-mobile.png) | [After](after-en-mobile.png) |
| Chinese desktop | [Before](before-zh-desktop.png) | [After](after-zh-desktop.png) |
| Chinese mobile | [Before](before-zh-mobile.png) | [After](after-zh-mobile.png) |

[Keyboard focus](keyboard-focus.png)

## Verification

- EN and ZH at 320, 390, 768 and 1440 pixels: no horizontal overflow; date links have 32-pixel minimum height.
- Desktop primary target: 516 × 68 pixels. Native link activation includes the logo, project name and action; no nested links.
- Keyboard Tab and Shift+Tab move between the primary link and independent date evidence, with a visible 3-pixel focus outline. Hover highlights the identity area.
- Click verification records distinct destinations for inclusion evidence and the project repository.
- Outcome filtering preserves all 26 records, the 17 archived / 5 unavailable / 0 proposed / 4 other counts, and the proposed empty state.
- Temporary rendered fixtures exercise missing dates, a long project name and an unbroken identifier in both languages at mobile width. Missing dates remain explicitly unrecorded, and a 404 repository has no primary link.
- Lifecycle regression suite: 7 passing tests, including bilingual rendering, proposal/source retention, missing dates, unavailable repository semantics and catalog isolation.
- Full build passes and emits 2,813 static pages.

The UI revision did not change the project catalog or project detail components. The later source correction is documented below.

## Public source correction

The original Heretic record introduced by landscape PR 68 used a private planning PR as its `noteSource`. `TombPage.astro` rendered that field as the link around the bilingual explanatory note, so ordinary visitors could not inspect the evidence. The note now cites the original maintainer's [public farewell announcement](https://github.com/p-e-w/heretic/issues/601), which explicitly states that the repository is being archived and no successor is named. The existing community continuation link remains independent. No lifecycle dates were changed.

An additional private planning issue reference in `docs/gpu-compute-taxonomy.md` was removed and honestly described as not publicly available. The source comment identifying the score worker's repository is not a link or published page. Public `jimmysong.io` links remain unchanged.

Regression checks cover every lifecycle field, public source directories, documentation, and every emitted HTML/text asset. They reject private repository links across GitHub page, raw, API, media and download hosts, including case and encoded-path variants. The build-output audit found no private source links in 2,838 text assets, including both Tomb pages.

## Density revision

Reduced card padding to 12 px, logos to 40 px, grid gaps to 12 px and source-link minimum height to 32 px. Dates remain 14 px with tabular numerals and no wrapping; their numeric font keeps complete dates within a 320 px viewport. Main project links remain approximately 516 × 68 px on desktop with independent source links and visible focus rings.

Measured card heights in CSS pixels, rounded to the nearest pixel:

| Language / viewport | AWorld before | AWorld after | Heretic before | Heretic after | Screenshots |
| --- | ---: | ---: | ---: | ---: | --- |
| en / 320 | 395 | 225 | 617 | 366 | [Before](density-before-en-320.png) / [After](density-after-en-320.png) |
| en / 390 | 367 | 196 | 569 | 338 | [Before](density-before-en-390.png) / [After](density-after-en-390.png) |
| en / 1440 | 273 | 196 | 374 | 274 | [Before](density-before-en-1440.png) / [After](density-after-en-1440.png) |
| zh / 320 | 398 | 196 | 523 | 317 | [Before](density-before-zh-320.png) / [After](density-after-zh-320.png) |
| zh / 390 | 370 | 196 | 523 | 296 | [Before](density-before-zh-390.png) / [After](density-after-zh-390.png) |
| zh / 1440 | 273 | 196 | 350 | 253 | [Before](density-before-zh-1440.png) / [After](density-after-zh-1440.png) |

Both languages were checked at 320, 390 and 1440 px with no horizontal overflow. At 320 px, dates measure about 72 px inside 79 px columns and remain on one line. Tab focus and independently clicked repository/source destinations were checked in Chromium. Private-source regression tests remain enabled.
