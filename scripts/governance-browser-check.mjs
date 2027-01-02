// Run against a built preview with a Playwright Page.
import assert from 'node:assert/strict';

export async function checkGovernance(page, { baseURL }) {
  const errors = [];
  const onError = error => errors.push(String(error));
  page.on('pageerror', onError);
  const mapTiles = (selector = '') => page.locator(`[data-lmap-tile]:not([hidden])${selector}`);
  const slugs = (selector, dataset) => page.locator(selector).evaluateAll((nodes, key) =>
    nodes.map(node => node.dataset[key]).sort(), dataset);
  const count = n => page.waitForFunction(n => document.querySelectorAll('[data-lmap-tile]:not([hidden])').length === n, n);
  const foundation = page.locator('[data-home-foundation]');
  const family = page.locator('[data-home-foundation-family]');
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
    await page.locator('[data-home-view-btn="list"]').click();
    assert.deepEqual(await slugs('[data-landscape-grid] .landscape-card:visible', 'cardSlug'), initial);
    assert.match(await page.locator('[data-card-slug="kserve"] .landscape-card__badges').innerText(), /CNCF/);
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

    await foundation.selectOption('linux-foundation');
    await count(0);
    assert(await page.locator('[data-lmap-empty]').isVisible());
    await category.selectOption('');
    await count(1);
    assert.deepEqual(await slugs('[data-lmap-tile]:visible', 'lmapTile'), ['mlflow']);
    await family.check();
    assert(await mapTiles('[data-lmap-tile="kserve"]').isVisible());
    assert.equal(new URL(page.url()).searchParams.get('foundationScope'), 'family');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await mapTiles('[data-lmap-tile="kserve"]').waitFor({ state: 'visible' });
    assert(await family.isChecked());
    await foundation.selectOption('independent');
    await count(1);
    assert.deepEqual(await slugs('[data-lmap-tile]:visible', 'lmapTile'), ['openclaw']);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => localStorage.setItem('ai-landscape-language-preference', 'zh'));
    await page.goto(`${baseURL}/zh/?foundation=fiscal&display=map`, { waitUntil: 'domcontentloaded' });
    await count(2);
    assert.deepEqual(await slugs('[data-lmap-tile]:visible', 'lmapTile'), ['dask', 'pandas']);
    assert.match(await page.locator('[data-home-filters]').innerText(), /基金会与治理/);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await foundation.selectOption('unverified');
    assert(await mapTiles('[data-lmap-tile="mcp"]').isVisible());
    assert(!await mapTiles('[data-lmap-tile="modelcontextprotocol"]').isVisible());

    await foundation.selectOption('donated');
    await page.locator('[data-home-technical]').selectOption('committee');
    await count(1);
    assert.deepEqual(await slugs('[data-lmap-tile]:visible', 'lmapTile'), ['modelcontextprotocol']);
    assert.equal(new URL(page.url()).searchParams.get('governance'), 'committee');
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.locator('.language-menu__trigger').hover();
    await page.locator('[data-language-option="en"]').click();
    await page.waitForURL(url => url.pathname === '/' && url.searchParams.get('governance') === 'committee');
    assert.equal(new URL(page.url()).searchParams.get('foundation'), 'donated');
    assert.equal(new URL(page.url()).searchParams.get('display'), 'map');
    await count(1);

    for (const [lang, prefix, title, type] of [['en', '', /Foundation & governance/, /Committee-led/], ['zh', '/zh', /基金会与治理/, /委员会治理/]]) {
      await page.evaluate(lang => localStorage.setItem('ai-landscape-language-preference', lang), lang);
      await page.goto(`${baseURL}${prefix}/projects/modelcontextprotocol/`, { waitUntil: 'domcontentloaded' });
      const section = page.locator('#project-governance');
      assert.match(await section.innerText(), title);
      assert.match(await section.innerText(), type);
      assert.equal(await section.locator('a[href^="https://"]').count(), 3);
      assert.equal(await section.locator('time').count(), 3);
      assert.match(await section.locator('a[href*="foundation="]').getAttribute('href'), /foundation=aaif&display=list/);
    }
    assert.deepEqual(errors, []);
  } finally {
    page.off('pageerror', onError);
  }
}
