const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.PET_DEMO_URL || 'http://127.0.0.1:53300/';

(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    for (const [width,height] of [[1280,800],[320,640],[844,390]]) {
      const context = await browser.newContext({viewport:{width,height}, reducedMotion:'reduce'});
      const p = await context.newPage(); p.setDefaultTimeout(6000);
      const errors = []; p.on('pageerror', e => errors.push(e.message));
      for (const file of ['assignment.js','flow.js','app.html']) {
        const response = await p.request.get(new URL(file, base).href);
        assert.equal(response.status(), 200, `${file} must be served by the app server`);
      }
      await p.goto(base);
      const click = action => p.locator(`[data-action="${action}"]:visible`).click();
      const saved = () => p.evaluate(() => window.OneStepCompanion.snapshot());
      await p.locator('#pet-character').click();
      await p.locator('.popup-tabs [data-pet=open]').click();
      await click('flow:new'); await click('flow:to-q1'); await click('flow:to-q2');
      await p.locator('#flow-length').fill('60');
      await p.locator('#flow-rest').click();
      await click('flow:create'); await click('flow:save-later'); await click('pick:paper');
      assert.equal((await saved()).tasks.find(t=>t.id==='paper').plan.steps.length, 15);
      // 15 minutes on a 60-minute face occupies only the upper-right quadrant.
      // The fixed 7.5-minute large-arc threshold draws outside the dial instead.
      const bounds = await p.locator('.estimate-dial > path').first().evaluate(el => {
        const b=el.getBBox(); return {x:b.x,y:b.y,width:b.width,height:b.height};
      });
      assert.deepEqual(bounds, {x:30,y:6,width:24,height:24}, '15 / 60 must draw a quarter circle');
      await click('begin'); await click('timer-start'); await click('finish'); await click('break-start');
      await p.reload(); await p.locator('#pet-character').click();
      assert.equal((await saved()).view, 'activity');
      assert.equal((await saved()).support.minutes, 5);
      await click('return-start'); await click('help'); await click('adopt'); await click('finish');
      assert.equal((await saved()).tasks.find(t=>t.id==='paper').index, 1, 'help must not skip an original step');
      await click('flow:steps'); await click('flow:edit:s2');
      await p.locator('#flow-step-title').fill('My custom step <test>');
      await click('flow:save-step'); await click('flow:start');
      assert.equal(await p.locator('#work-title').innerText(), 'My custom step <test>');
      await p.reload(); await p.locator('#pet-character').click();
      assert.equal(await p.locator('#work-title').innerText(), 'My custom step <test>');
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(errors, []);
      console.log(`PASS served add-task flow, proportional dial, help, break and edited-step reload at ${width}×${height}`);
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
