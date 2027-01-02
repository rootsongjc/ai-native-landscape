// Run against a built preview with a Playwright Page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const registry = JSON.parse(readFileSync(new URL('../data/governance.json', import.meta.url), 'utf8'));
const matching = predicate => Object.entries(registry.projects).filter(([, project]) => predicate(project)).map(([slug]) => slug).sort();

export async function checkGovernance(page, { baseURL }) {
  const errors = [];
  const onError = error => errors.push(String(error));
  page.on('pageerror', onError);
  const mapTiles = (selector = '') => page.locator(`[data-lmap-tile]:not([hidden])${selector}`);
  const slugs = (selector, dataset) => page.locator(selector).evaluateAll((nodes, key) =>
    nodes.map(node => node.dataset[key]).sort(), dataset);
  const count = n => page.waitForFunction(n => document.querySelectorAll('[data-lmap-tile]:not([hidden])').length === n, n);
  const foundation = page.locator('[data-home-foundation]');
  const technical = page.locator('[data-home-technical]');
  const category = page.locator('[data-landscape-category]');
  try {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${baseURL}/?foundation=cncf&display=map`, { waitUntil: 'domcontentloaded' });
    await mapTiles('[data-lmap-tile="kserve"]').waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.querySelector('[data-home-filter-count]').textContent.length > 0);
    assert.equal(await foundation.inputValue(), 'cncf');
    const initial = await slugs('[data-lmap-tile]:not([hidden])', 'lmapTile');
    await mapTiles('[data-lmap-tile="kserve"]').hover();
    const pop = page.locator('[data-lmap-pop]');
    await pop.waitFor({ state: 'visible' });
    assert.match(await pop.innerText(), /CNCF/);
    assert.doesNotMatch(await pop.innerText(), /Linux Foundation/);
    await page.locator('[data-home-view-btn="list"]').click();
    assert.deepEqual(await slugs('[data-landscape-grid] .landscape-card:visible', 'cardSlug'), initial);
    const kserveBadges = await page.locator('[data-card-slug="kserve"] .landscape-card__badges').innerText();
    assert.match(kserveBadges, /CNCF/);
    assert.doesNotMatch(kserveBadges, /Linux Foundation/);
    const kserveCategory = await page.locator('[data-card-slug="kserve"]').evaluate(card => card.closest('.landscape-cat').dataset.category);
    await category.selectOption(kserveCategory);
    const filtered = await slugs('[data-landscape-grid] .landscape-card:visible', 'cardSlug');
    assert(filtered.includes('kserve') && filtered.length < initial.length);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await count(filtered.length);
    assert.equal(await category.inputValue(), kserveCategory);
    assert.deepEqual(await slugs('[data-landscape-grid] .landscape-card:visible', 'cardSlug'), filtered);
    await page.locator('[data-home-view-btn="map"]').click();
    assert.deepEqual(await slugs('[data-lmap-tile]:visible', 'lmapTile'), filtered);
    assert.equal(new URL(page.url()).searchParams.get('display'), 'map');

    await category.selectOption('');
    await foundation.selectOption('linux-foundation');
    const direct = matching(({ affiliations }) => affiliations?.some(a => a.organization === 'linux-foundation' && a.type !== 'announced'));
    await count(direct.length);
    assert.deepEqual(await slugs('[data-lmap-tile]:visible', 'lmapTile'), direct);
    assert(direct.includes('mlflow') && direct.includes('newton') && !direct.includes('kserve'));
    await page.goto(`${baseURL}/?foundation=linux-foundation&foundationScope=family&display=list`, { waitUntil: 'domcontentloaded' });
    await count(direct.length);
    assert.equal(await foundation.inputValue(), 'linux-foundation');
    assert.deepEqual(await slugs('[data-landscape-grid] .landscape-card:visible', 'cardSlug'), direct);
    assert.equal(await page.locator('[data-home-foundation-family]').count(), 0);
    await page.locator('[data-home-view-btn="map"]').click();
    assert.deepEqual(await slugs('[data-lmap-tile]:visible', 'lmapTile'), direct);
    await foundation.selectOption('independent');
    assert(!new URL(page.url()).searchParams.has('foundationScope'));
    const independent = matching(({ affiliations }) => affiliations?.some(a => a.type === 'hosted' && registry.organizations[a.organization].independent));
    await count(independent.length);
    assert.deepEqual(await slugs('[data-lmap-tile]:visible', 'lmapTile'), independent);
    assert(independent.includes('openclaw'));

    await foundation.selectOption('openatom');
    await mapTiles('[data-lmap-tile="xllm"]').waitFor({ state: 'visible' });
    await technical.selectOption('vendor-led');
    assert(!await mapTiles('[data-lmap-tile="xllm"]').isVisible());
    if (!matching(p => p.technical?.type === 'vendor-led' && p.affiliations?.some(a => a.organization === 'openatom' && a.type !== 'announced')).length) {
      assert(await page.locator('[data-lmap-empty]').isVisible());
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => localStorage.setItem('ai-landscape-language-preference', 'zh'));
    await page.goto(`${baseURL}/zh/?foundation=fiscal&display=map`, { waitUntil: 'domcontentloaded' });
    const fiscal = matching(({ affiliations }) => affiliations?.some(a => a.type === 'fiscal'));
    await count(fiscal.length);
    assert.deepEqual(await slugs('[data-lmap-tile]:visible', 'lmapTile'), fiscal);
    assert(fiscal.includes('dask') && fiscal.includes('pandas') && !fiscal.includes('marimo'));
    await technical.selectOption('maintainer-led');
    await mapTiles('[data-lmap-tile="dask"]').waitFor({ state: 'visible' });
    assert.equal(new URL(page.url()).searchParams.get('governance'), 'maintainer-led');
    await technical.selectOption('');
    assert.match(await page.locator('[data-home-filters]').innerText(), /基金会与治理/);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await foundation.selectOption('unverified');
    assert(await mapTiles('[data-lmap-tile="mcp"]').isVisible());
    assert(!await mapTiles('[data-lmap-tile="modelcontextprotocol"]').isVisible());

    await foundation.selectOption('donated');
    await technical.selectOption('committee');
    const donated = matching(p => p.technical?.type === 'committee' && p.affiliations?.some(a => a.donation));
    await count(donated.length);
    assert.deepEqual(await slugs('[data-lmap-tile]:visible', 'lmapTile'), donated);
    assert(donated.includes('data-prep-kit') && !donated.includes('modelcontextprotocol'));
    assert.equal(new URL(page.url()).searchParams.get('governance'), 'committee');
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.locator('.language-menu__trigger').hover();
    await page.locator('[data-language-option="en"]').click();
    await page.waitForURL(url => url.pathname === '/' && url.searchParams.get('governance') === 'committee');
    assert.equal(new URL(page.url()).searchParams.get('foundation'), 'donated');
    assert.equal(new URL(page.url()).searchParams.get('display'), 'map');
    await count(donated.length);

    for (const [lang, prefix, title, type] of [['en', '', /Foundation & governance/, /Maintainer-led/], ['zh', '/zh', /基金会与治理/, /维护者主导/]]) {
      await page.evaluate(lang => localStorage.setItem('ai-landscape-language-preference', lang), lang);
      await page.goto(`${baseURL}${prefix}/projects/modelcontextprotocol/`, { waitUntil: 'domcontentloaded' });
      const section = page.locator('#project-governance');
      assert.match(await section.innerText(), title);
      assert.match(await section.innerText(), type);
      assert.equal(await section.locator('a[href^="https://"]').count(), 3);
      assert.equal(await section.locator('time').count(), 3);
      assert.match(await section.locator('a[href*="foundation="]').getAttribute('href'), /foundation=aaif&display=list/);
      await page.goto(`${baseURL}${prefix}/projects/kserve/`, { waitUntil: 'domcontentloaded' });
      const affiliation = section.locator('[aria-labelledby="foundation-affiliation-title"]');
      assert.match(await affiliation.innerText(), /CNCF/);
      assert.doesNotMatch(await affiliation.innerText(), /Linux Foundation|Linux 基金会/);
    }
    await page.goto(`${baseURL}/zh/projects/gateway-api-inference-extension/`, { waitUntil: 'domcontentloaded' });
    const via = await page.locator('#project-governance').innerText();
    assert.match(via, /Kubernetes SIG Network 子项目/);
    assert.doesNotMatch(via, /沙箱|孵化|毕业|Linux 基金会/);
    await page.goto(`${baseURL}/zh/projects/jupyter-notebook/`, { waitUntil: 'domcontentloaded' });
    const jupyter = page.locator('#project-governance [aria-labelledby="foundation-affiliation-title"]');
    assert.match(await jupyter.innerText(), /LF Charities/);
    assert.doesNotMatch(await jupyter.innerText(), /Jupyter 基金会|Linux 基金会/);
    await page.goto(`${baseURL}/zh/projects/litert/`, { waitUntil: 'domcontentloaded' });
    const vendor = await page.locator('#project-governance').innerText();
    assert.match(vendor, /公司主导.*Google/);
    assert.match(vendor, /尚未核实此项目的基金会归属/);
    await page.goto(`${baseURL}/zh/projects/ray/`, { waitUntil: 'domcontentloaded' });
    const decision = page.locator('#project-governance [aria-labelledby="technical-governance-title"]');
    assert.match(await decision.innerText(), /委员会治理.*技术指导委员会/);
    assert.match(await decision.locator('a[href^="https://"]').getAttribute('href'), /docs\.ray\.io/);
    assert.deepEqual(errors, []);
  } finally {
    page.off('pageerror', onError);
  }
}
