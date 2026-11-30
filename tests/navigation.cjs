const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.PET_DEMO_URL || 'http://127.0.0.1:53300/';

(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    for (const [width,height,touch] of [[1280,800,false],[320,640,true],[844,390,true]]) {
      const context = await browser.newContext({viewport:{width,height},hasTouch:touch});
      const p = await context.newPage();
      p.setDefaultTimeout(6000);
      const errors = [];
      p.on('pageerror', error => errors.push(error.message));
      const press = locator => touch ? locator.tap() : locator.click();
      const popup = p.locator('#pet-popup');
      const close = popup.locator('.popup-close');
      const kitten = p.locator('#pet-character');
      await p.goto(base);
      assert.equal(await p.locator('.pet-brand').getAttribute('href'),null);
      await press(kitten);
      await press(popup.locator('.popup-tabs [data-pet=open]'));
      await press(p.locator('[data-action="pick:reading"]'));
      await press(p.locator('[data-action="begin"]'));
      await press(p.locator('[data-language=en]'));
      assert.match(await popup.locator('.popup-tabs').innerText(),/Current step[\s\S]*Task list/);
      await press(close);
      await popup.waitFor({state:'hidden'});
      assert(await kitten.evaluate(el=>document.activeElement===el));
      const toggle = p.locator('#pet-menu-toggle');
      await press(toggle);
      await p.keyboard.press('Escape');
      assert(await toggle.evaluate(el=>document.activeElement===el));
      await press(kitten);
      await press(popup.locator('.popup-tabs [data-pet=open]'));
      await p.locator('#task-list').waitFor();
      await p.keyboard.press('Escape');
      await popup.waitFor({state:'hidden'});
      assert(await kitten.evaluate(el=>document.activeElement===el));
      await press(kitten);
      await p.locator('[data-action=finish]').waitFor();
      await p.keyboard.press('Escape');
      await popup.waitFor({state:'hidden'});
      await p.goto(new URL('tasks.html',base).href);
      await press(p.locator('[data-action=enter-step]'));
      await press(p.locator('[data-action=finish]'));
      await press(p.getByRole('link',{name:'Back to Miso'}));
      await p.waitForFunction(()=>window.OneStepCompanion);
      await press(kitten);
      await p.locator('#work-title').waitFor();
      assert.match(await p.locator('#work-title').innerText(),/first paragraph of the abstract/);
      await p.goto(new URL('pet.html#tasks',base).href);
      await p.locator('#task-list').waitFor();
      assert.equal(new URL(p.url()).hash,'');
      await press(close);
      // The two views link to each other, and the shop belongs to the app view.
      const view = n => p.locator('.view-switch a').nth(n);
      await press(view(1));
      await p.waitForURL('**/app.html');
      await press(p.locator('main a'));
      await p.waitForURL('**/shop.html?from=app');
      await press(p.locator('#shop-back'));
      await p.waitForURL('**/app.html');
      await press(view(0));
      await p.waitForFunction(()=>window.OneStepCompanion);
      await press(toggle);
      await press(p.locator('#pet-menu [data-pet=shop]'));
      await p.waitForURL('**/shop.html?from=pet');
      await press(p.locator('#shop-back'));
      await p.waitForFunction(()=>window.OneStepCompanion);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(errors,[]);
      console.log('PASS popup entry, close, focus, saved progress, direct links and view switching at '+width+'×'+height);
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
