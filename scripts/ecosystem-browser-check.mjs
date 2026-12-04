// Run against a built preview with a Playwright Page.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function checkEcosystem(page, { baseURL, screenshotDir }) {
  await fs.mkdir(screenshotDir, { recursive: true });
  const results = [];
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const capture = filename => page.screenshot({
    path: path.join(screenshotDir, filename), animations: 'disabled', fullPage: true,
  });

  for (const slug of ['hami', 'gpuworks']) {
    for (const lang of ['en', 'zh']) {
      for (const mobile of [false, true]) {
        const width = mobile ? 390 : 1440;
        const prefix = lang === 'zh' ? '/zh' : '';
        const url = `${baseURL}${prefix}/projects/${slug}/`;
        await page.setViewportSize({ width, height: 1050 });
        await page.goto(url, { waitUntil: 'networkidle' });
        const overview = page.locator('#overview');
        const ecosystem = page.locator('#ecosystem-panel');
        const health = page.locator('.detail-hero');
        const overviewTab = page.locator('#tab-overview');
        const ecosystemTab = page.locator('#tab-ecosystem');
        await overviewTab.waitFor({ state: 'visible' });
        assert.equal(await overviewTab.getAttribute('aria-selected'), 'true');
        assert.equal(await ecosystem.isVisible(), false);
        assert.equal(await health.locator('[data-health-value]:visible').count(), 0);
        assert.ok(await health.locator('.detail-highlights').isVisible());
        const info = health.locator('[data-health-info] summary');
        await info.focus();
        await page.keyboard.press('Enter');
        assert.equal(await health.locator('[data-health-value]:visible').count(), 4);
        assert.equal(await noOverflow(), true);
        await page.keyboard.press('Escape');
        assert.equal(await health.locator('[data-health-value]:visible').count(), 0);
        assert.equal(await info.evaluate(el => el === document.activeElement), true);
        // Desktop: the aside sits right of the main column and overlaps it vertically. Mobile: it stacks below the main column, above the tabs.
        const [mainBox, sideBox, tabsBox] = await Promise.all([
          health.locator('.detail-hero__main').boundingBox(), health.locator('.detail-hero__side').boundingBox(), overviewTab.boundingBox(),
        ]);
        const beside = sideBox.x >= mainBox.x + mainBox.width && sideBox.y < mainBox.y + mainBox.height && sideBox.y + sideBox.height > mainBox.y;
        const below = sideBox.y >= mainBox.y + mainBox.height && sideBox.y + sideBox.height <= tabsBox.y;
        assert.ok(mobile ? below : beside, mobile ? 'health aside stacks below the main column' : 'health aside sits beside the main column');
        assert.equal(await noOverflow(), true);
        const filename = `${slug}-${lang}-${mobile ? 'mobile' : 'desktop'}.png`;
        await capture(filename);

        await page.locator('[data-show-ecosystem]').click();
        assert.equal(await overview.isVisible(), false);
        assert.equal(await ecosystemTab.getAttribute('aria-selected'), 'true');
        assert.ok(await health.locator('.detail-highlights').isVisible());
        assert.equal(await health.locator('[data-health-value]:visible').count(), 0);
        assert.equal(await ecosystem.locator('[data-graph]').isVisible(), !mobile);
        const count = slug === 'hami' ? 6 : 4;
        if (mobile) {
          assert.equal(await ecosystem.locator('[data-card]:visible').count(), count);
          const summary = ecosystem.locator('[data-card]:visible summary').first();
          await summary.focus();
          await page.keyboard.press('Enter');
          assert.equal(await summary.locator('..').getAttribute('open'), '');
          await ecosystem.locator('[data-toggle]').click();
        }
        assert.equal(await ecosystem.locator('[data-node]:visible').count(), count);
        assert.equal(await noOverflow(), true);
        const unloaded = await ecosystem.locator('[data-graph] img:visible').evaluateAll(images =>
          images.filter(img => !img.complete || !img.naturalWidth).length);
        assert.equal(unloaded, 0, 'real project avatars must load');
        const evidence = page.locator('[data-evidence-body]');
        const relation = ecosystem.locator('[data-evidence]:visible').last();
        const previous = await evidence.innerText();
        await relation.focus();
        await page.keyboard.press('Enter');
        assert.ok((await evidence.innerText()) !== previous, 'selection updates the evidence panel');
        assert.ok(await evidence.locator('a[href^="https://"]').count());
        assert.ok((await evidence.innerText()).includes('2026-12-04'));
        assert.equal(await relation.getAttribute('aria-pressed'), 'true');

        if (slug === 'hami') {
          await ecosystem.locator('[data-relation-filter="integration"]').click();
          assert.equal(await ecosystem.locator('[data-node]:visible').count(), 2);
          await ecosystem.locator('[data-relation-filter="all"]').click();
          const expand = ecosystem.locator('[data-expand]');
          await expand.click();
          assert.equal(await ecosystem.locator('[data-node]:visible').count(), 8);
          await expand.click();
          assert.equal(await ecosystem.locator('[data-node]:visible').count(), 6);
        }
        const neighbor = ecosystem.locator('[data-node]:visible [data-recenter]').first();
        const target = await neighbor.getAttribute('data-recenter');
        await neighbor.click();
        await ecosystem.locator(`.eco-view[data-center="${target}"]`).waitFor({state:'visible'});
        assert.equal(await ecosystem.locator('.eco-view').getAttribute('data-center'), target);
        assert.equal(await ecosystem.locator('.eco-identity > a').getAttribute('href'), `${prefix}/projects/${target}/`);
        const heading = ecosystem.locator('#ecosystem-title');
        const centerName = await ecosystem.locator('[data-center-heading]').innerText();
        assert.equal(await heading.innerText(), lang === 'zh' ? `${centerName} 的直接关系` : `Direct connections for ${centerName}`);
        await ecosystem.locator('[data-reset]').click();
        assert.ok((await heading.innerText()).includes(slug === 'hami' ? 'HAMi' : 'GPUWorks'));

        await ecosystemTab.focus();
        await page.keyboard.press('ArrowLeft');
        assert.equal(await overviewTab.getAttribute('aria-selected'), 'true');
        await page.goBack();
        assert.equal(await ecosystemTab.getAttribute('aria-selected'), 'true');
        await page.reload({ waitUntil: 'networkidle' });
        assert.equal(await ecosystemTab.getAttribute('aria-selected'), 'true', 'the ecosystem URL can be shared');
        if (slug === 'hami' && lang === 'zh') {
          await page.evaluate(() => window.scrollTo(0, 0));
          await capture(`hami-zh-ecosystem-${mobile ? 'mobile' : 'desktop'}.png`);
        }
        results.push({ slug, lang, width, filename });
      }
    }
  }

  // The empty state is checked on a project without a relationship. It is read from the data, so the check does not depend on one project staying uncurated.
  const root = path.resolve(import.meta.dirname, '..');
  const ecosystem = JSON.parse(await fs.readFile(path.join(root, 'data/ecosystem.json'), 'utf8'));
  const linked = new Set(ecosystem.relationships.flatMap(edge => [edge.source, edge.target]));
  const uncuratedSlug = (await fs.readdir(path.join(root, 'data/projects'))).filter(file => file.endsWith('.en.md')).map(file => file.slice(0, -'.en.md'.length)).sort().find(slug => !linked.has(slug));
  assert.ok(uncuratedSlug, 'the catalog has a project without a relationship');
  for (const prefix of ['', '/zh']) {
    const uncurated = `${baseURL}${prefix}/projects/${uncuratedSlug}/`;
    await page.goto(uncurated);
    assert.equal(await page.locator('#tab-overview').getAttribute('aria-selected'), 'true');
    await page.locator('#tab-ecosystem').click();
    const empty = page.locator('.eco-empty');
    await empty.waitFor({state: 'visible'});
    assert.ok((await empty.innerText()).match(/not been curated|尚未整理/));
  }
  // Hub project: 30 relationships are embedded, the rest load on demand.
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto(`${baseURL}/projects/claude-code/`);
  await page.locator('[data-show-ecosystem]').click();
  await page.locator('[data-ecosystem][data-enhanced]').waitFor();
  const hub = page.locator('#ecosystem-panel');
  assert.equal(await hub.locator('[data-card]').count(), 30, 'only the leading relationships are embedded');
  await hub.locator('[data-expand]').click();
  await hub.locator('[data-card]:visible').nth(100).waitFor();
  const total = await hub.locator('[data-card]').count();
  assert.ok(total > 100, 'the rest load on demand');
  assert.equal(await hub.locator('[data-edge]').count(), total, 'one line per relationship');
  assert.equal(await hub.locator('[data-card]').evaluateAll(cards => new Set(cards.map(card => card.dataset.card)).size), total, 'no duplicate relationships');
  await page.reload({ waitUntil: 'networkidle' });
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  // A response that cannot be built leaves the page unchanged; a retry then completes the list.
  let broken = true;
  await page.route('**/ecosystem/**', async route => {
    if (!broken) return route.continue();
    const response = await route.fetch();
    const json = await response.json();
    json.relationships[5].evidence[0].url = 'not a url';
    await route.fulfill({ response, json });
  });
  const retry = page.locator('#ecosystem-panel');
  await retry.locator('[data-expand]').click();
  await retry.locator('[data-eco-error]').waitFor({ state: 'visible' });
  assert.equal(await retry.locator('[data-card]').count(), 30, 'a failed build attaches nothing');
  broken = false;
  await retry.locator('.eco-retry').click();
  await retry.locator('[data-card]').nth(100).waitFor();
  assert.equal(await retry.locator('[data-card]').count(), total, 'retry completes the list');
  assert.equal(await retry.locator('[data-card]').evaluateAll(cards => new Set(cards.map(card => card.dataset.card)).size), total, 'retry adds no duplicates');
  const noJs = await page.context().browser().newContext({ javaScriptEnabled: false });
  const fallback = await noJs.newPage();
  await fallback.goto(`${baseURL}/projects/hami/`);
  await fallback.locator('#tab-ecosystem').click();
  assert.equal(await fallback.locator('[data-card]:visible').count(), 8);
  await noJs.close();
  assert.deepEqual(errors, []);
  return results;
}
