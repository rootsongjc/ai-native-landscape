// Run with a Playwright Page against a built-site preview. No browser runtime is
// shipped to the site. See the verification report for the invocation used.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function checkEcosystem(page, { baseURL, screenshotDir }) {
  await fs.mkdir(screenshotDir, { recursive: true });
  const results = [];
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  for (const slug of ['hami', 'gpuworks']) {
    for (const lang of ['en', 'zh']) {
      for (const mobile of [false, true]) {
        await page.setViewportSize({ width: mobile ? 390 : 1440, height: 1050 });
        const route = `${lang === 'zh' ? '/zh' : ''}/projects/${slug}/`;
        await page.goto(`${baseURL}${route}`, { waitUntil: 'networkidle' });
        const open = page.locator('[data-open-ecosystem]');
        await open.waitFor({state:'visible'});
        assert.equal(await page.locator('[data-ecosystem-dialog]').isVisible(), false);
        const contentBox = await page.locator('.content-card').boundingBox();
        const sidebarBox = await page.locator('.detail-sidebar').boundingBox();
        assert.ok(mobile ? sidebarBox.y > contentBox.y : sidebarBox.x > contentBox.x, 'supporting information must follow or sit beside the article');
        await open.click();
        const root = page.locator('#ecosystem');
        await page.locator('[data-toggle]').waitFor({ state: 'visible' });
        assert.equal(await root.locator('[data-view] [data-center-heading]').textContent(), slug === 'hami' ? 'HAMi' : 'GPUWorks');
        assert.equal(await root.locator('[data-view] [data-graph]').isVisible(), !mobile);
        const count = slug === 'hami' ? 6 : 4;
        assert.equal(await root.locator('[data-view] [data-card]:visible').count(), count);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'page overflow');
        const logoFailures = await root.locator('[data-view] img:visible').evaluateAll(images => images.filter(img => !img.complete || !img.naturalWidth).map(img => img.src));
        assert.deepEqual(logoFailures, [], 'visible real avatars must load');
        // Native disclosure and its source links are keyboard accessible.
        const summary = root.locator('[data-view] [data-card]:visible summary').first();
        await summary.focus(); await page.keyboard.press('Enter');
        assert.equal(await summary.locator('..').getAttribute('open'), '');
        assert.ok(await summary.locator('..').locator('a[href^="https://"]').count());
        assert.ok((await summary.locator('..').innerText()).includes('2026-12-04'));
        await page.keyboard.press('Enter');
        if (slug === 'hami') {
          const expand = root.locator('[data-view] [data-expand]');
          await expand.focus(); await page.keyboard.press('Enter');
          assert.equal(await root.locator('[data-view] [data-card]:visible').count(), 8);
          assert.equal(await expand.getAttribute('aria-expanded'), 'true');
          await expand.click();
          assert.equal(await root.locator('[data-view] [data-card]:visible').count(), 6);
        }
        if (mobile) await root.locator('[data-toggle]').click();
        assert.equal(await root.locator('[data-view] [data-node]:visible').count(), count);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'graph must scroll inside its container');
        const geometries = await root.locator('[data-view]').evaluate(view => {
          const hub = view.querySelector('.eco-hub').getBoundingClientRect();
          return [...view.querySelectorAll('[data-node]')].filter(n=>!n.hidden).map(n=>{
            const r=n.getBoundingClientRect();return r.right<=hub.left || r.left>=hub.right || r.bottom<=hub.top || r.top>=hub.bottom;
          });
        });
        assert.ok(geometries.every(Boolean), 'graph nodes overlap hub');
        const evidenceButton=root.locator('[data-view] [data-evidence]').first();
        const evidenceId=await evidenceButton.getAttribute('data-evidence');
        await evidenceButton.click();
        const proof=root.locator(`[data-view] [data-proof="${evidenceId}"]`);
        assert.equal(await proof.getAttribute('open'), '');
        await proof.locator('summary').click();
        if (mobile) await root.locator('[data-toggle]').click();
        // Keep the sticky header above the captured component.
        await root.evaluate(el=>window.scrollTo({top:el.getBoundingClientRect().top+scrollY-85,behavior:'instant'}));
        const filename=`${slug}-${lang}-${mobile?'mobile':'desktop'}.png`;
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('[data-ecosystem-dialog]').isVisible(), false);
        assert.equal(await open.evaluate(el=>el===document.activeElement), true, 'dialog returns focus');
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({ path:path.join(screenshotDir,filename),animations:'disabled',fullPage:true });
        await open.click();
        // A neighbor can become the center, and its detail URL retains locale.
        const next = root.locator('[data-view] [data-card]:visible [data-recenter]').first();
        const target=await next.getAttribute('data-recenter');
        await next.focus(); await page.keyboard.press('Enter');
        assert.equal(await root.locator('[data-view] .eco-view').getAttribute('data-center'),target);
        assert.equal(await root.locator('[data-view] .eco-identity > a').getAttribute('href'),`${lang==='zh'?'/zh':''}/projects/${target}/`);
        assert.equal(await page.evaluate(()=>document.activeElement.hasAttribute('data-center-heading')),true);
        await root.locator('[data-reset]').click();
        assert.equal(await root.locator('[data-view] .eco-view').getAttribute('data-center'),slug);
        await root.locator('[data-capability="engine"]').click();
        assert.equal(await root.locator('[data-browse] [data-recenter]:visible').count(),2);
        await root.locator('[data-browse] [data-recenter="vllm"]').click();
        assert.equal(await root.locator('[data-view] .eco-view').getAttribute('data-center'),'vllm');
        await root.locator('[data-view] .eco-identity > a').click();
        await page.waitForURL(`${baseURL}${lang==='zh'?'/zh':''}/projects/vllm/`);
        await page.locator('[data-open-ecosystem]').click();
        assert.equal(await root.locator('[data-view] .eco-view').getAttribute('data-center'),'vllm');
        await page.keyboard.press('Escape');
        results.push({ slug,lang,viewport:mobile?'390×1050':'1440×1050',neighbors:count,screenshot:filename,status:'passed' });
      }
    }
  }
  for(const prefix of ['', '/zh']) {
    await page.goto(`${baseURL}${prefix}/projects/ollama/`);
    assert.ok((await page.locator('.ecosystem-sidebar').innerText()).match(/not been curated|尚未整理/));
    assert.equal(await page.locator('[data-view]').count(),0);
  }
  // Server-rendered cards remain readable with scripting disabled.
  const noJs=await page.context().browser().newContext({javaScriptEnabled:false});
  const fallback=await noJs.newPage();
  await fallback.goto(`${baseURL}/projects/hami/`);
  await fallback.locator('[data-ecosystem-fallback] > summary').click();
  assert.equal(await fallback.locator('[data-card]:visible').count(),8);
  assert.equal(await fallback.locator('[data-graph]:visible').count(),0);
  await noJs.close();
  assert.deepEqual(errors,[], 'uncaught browser errors');
  return { results, emptyStates:'en + zh passed', noJavaScript:'all eight cards readable', errors };
}
