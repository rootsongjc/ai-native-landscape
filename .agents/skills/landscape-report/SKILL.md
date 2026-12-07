---
name: landscape-report
description: Report AI Native Landscape catalog statistics, including taxonomy, licenses, computed levels, activity signals, and historical trends.
---

# Report landscape statistics

Use one record per project. For the current checkout, run `npm run export` and read `exports/projects.json`. The export merges the bilingual Markdown and attaches derived taxonomy, levels, and signals. For a report on the deployed catalog, use the [public project export](https://landscape.jimmysong.io/exports/projects.json). State which snapshot the report covers.

- Group by `category` and `subCategory` for taxonomy counts. Use `data/categories.yaml` to include valid categories or subcategories with zero projects.
- Group by `license`, `level`, or maintainer (`author`) when requested. Count missing values explicitly. Use `signals` for activity or health summaries and state how many projects have signals.
- Grouping by `ossDate` describes open-source dates as recorded by the catalog. Use dated catalog snapshots or Git history for listing growth, and name the revisions or dates compared. Use `data/lifecycle/records.json` for sourced removal counts.
- For ecosystem relationship coverage, use `npm run ecosystem:coverage`.

Return the requested figures and denominators, with tables when they help compare categories. Save an artifact if requested.
