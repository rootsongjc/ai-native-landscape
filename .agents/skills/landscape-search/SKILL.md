---
name: landscape-search
description: Find listed AI Native Landscape projects by name, category, or natural-language description and return matching tools with catalog links.
---

# Search the landscape catalog

Use the deployed catalog's [JSON export](https://landscape.jimmysong.io/exports/projects.json).

```sh
curl -fsSL --max-time 30 https://landscape.jimmysong.io/exports/projects.json
```

To search the current checkout, run `npm run export` and read `exports/projects.json`. Each record represents one project and includes its slug, name, repository, category, tags, and localized `description.en` and `description.zh`.

Apply requested filters such as category or license. Rank exact names and direct matches to the requested capability first. Use tags, category names, and localized descriptions to find related terms. The export includes project Markdown in `content.en` and `content.zh` for checking a specific capability.

Return the strongest matching projects with a brief explanation of the fit and a catalog link. Include the repository, license, or taxonomy when useful for comparing results. Use `https://landscape.jimmysong.io/projects/<slug>/` for English and `https://landscape.jimmysong.io/zh/projects/<slug>/` for Chinese. If the catalog yields no direct match, indicate which constraints excluded the closest entries.
