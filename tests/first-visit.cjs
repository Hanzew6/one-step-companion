const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.PET_DEMO_URL || 'http://first-visit.test/index.html';

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const [width,height] of [[1280,800],[390,844]]) {
      const context = await browser.newContext({viewport:{width,height},hasTouch:width<500});
      const p = await context.newPage();
      p.setDefaultTimeout(7000);
      const errors = [];
      p.on('pageerror',e=>errors.push(e.message));
      if (!process.env.PET_DEMO_URL) await p.route('http://first-visit.test/**', route =>
        route.fulfill({path:path.join(__dirname,'../dist',new URL(route.request().url()).pathname)}));
      await p.goto(url);
      const button = (name,scope=p) => scope.getByRole('button',{name,exact:true});
      const press = async el => {
        if (width>=500) return el.click();
        // Deliberate touches. The UI ignores a native double-tap on Start/Done.
        await p.waitForTimeout(550);
        await el.tap();
      };
      const click = async (name,scope) => press(button(name,scope));
      const popup = p.locator('#pet-popup'), menu = p.locator('#pet-menu');
      const reminder = () => p.locator('#reminder-status').textContent();
      const tab = name => click(name,p.locator('.popup-tabs'));
      const closePopup = () => press(popup.locator('.popup-close'));
      const scheduled = await reminder();
      assert.equal(await p.locator('.desktop-scene').locator('a, button').count(),0);
      await p.reload();
      assert.equal(await reminder(),scheduled);
      await press(p.locator('#pet-character'));
      assert.match(await popup.innerText(),/第 1\/3 步/);
      await click('开始这一小步 →',popup);
      await closePopup();
      await press(p.locator('#pet-character'));
      assert(await popup.locator('[data-action=finish]').isVisible());
      await click('标记这一步完成',popup);
      assert.match(await popup.innerText(),/刚才已完成[\s\S]*第 2\/3 步/);
      await click('卡住了',popup);
      await click('没看懂');
      await click('开始这个小动作');
      assert.match(await p.locator('#work-area').innerText(),/辅助小动作/);
      assert(await popup.locator('[data-action=finish]').isVisible());
      await click('休息一下');
      await click('走走 / 舒展');
      await click('回到刚才这一步');
      await click('今天先到这里');
      await p.locator('#resume-note').fill('下次圈出条件');
      await click('保存便签');
      await tab('任务清单');
      await p.locator('#demo-tools summary').click();
      await click('重置任务演示');
      assert.match(await p.locator('#reset-confirm').innerText(),/清除.*便签/);
      await click('保留进度');
      await closePopup();
      await press(p.locator('#pet-character'));
      await tab('任务清单');
      assert.equal(await p.locator('#resume-note').count(),0,'the list is only for choosing');
      await tab('当前这一步');
      assert.equal(await p.locator('#resume-note').inputValue(),'下次圈出条件');
      await closePopup();
      await press(p.locator('#pet-menu-toggle'));
      await press(menu.getByRole('button',{name:/和小猫击掌/}));
      assert.match(await popup.innerText(),/击掌/);
      await closePopup();
      await press(p.locator('#pet-menu-toggle'));
      await press(menu.getByRole('button',{name:/今天暂停提醒/}));
      assert.match(await reminder(),/今天安静/);
      await click('知道啦',popup);
      await click('EN');
      await press(p.locator('#pet-character'));
      await tab('Task list');
      await press(p.locator('[data-action="pick:reading"]'));
      await press(p.locator('[data-action=begin]'));
      assert.match(await p.locator('#work-area').innerText(),/Step 1 of 3/);
      assert(await popup.locator('[data-action=finish]').isVisible());
      await click('Mark this step done');
      assert.match(await p.locator('#work-area').innerText(),/Step 2 of 3/);
      assert.deepEqual(errors,[]);
      console.log('PASS first visit, one popup, start to completion, help, rest, saved note, cancel reset, social menu and English at '+width);
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
