const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const STATE = '/home/isomux/li-phone-state.json';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const writeState = (o) => fs.writeFileSync(STATE, JSON.stringify(o, null, 1));
const SHOT = (p, n) => p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-vm4-' + n + '.png' }).catch(() => {});
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return {}; } };
const tailOf = (t, n) => t.slice(-(n || 1200));

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-voidmob', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8899' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  const body = () => p.evaluate(() => document.body.innerText).catch(() => '');
  try {
    await p.goto('https://dashboard.voidmob.com/numbers', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(8000);
    // open the picker, with retries and an assert
    let pickerOpen = false;
    for (let i = 0; i < 3 && !pickerOpen; i++) {
      await p.locator('button:has-text("Start SMS Verification"), a:has-text("Start SMS Verification")').first()
        .click({ timeout: 8000 }).catch(e => log('start-err', e.message.slice(0, 50)));
      await p.waitForTimeout(4500);
      pickerOpen = /Select a service and choose verification type/.test(await body());
      log('picker attempt', i + 1, pickerOpen ? 'OPEN' : 'not open');
    }
    if (!pickerOpen) { writeState({ ...readState(), stage: 'aborted_picker', tail: tailOf(await body(), 700) }); return; }

    // click the LinkedIn row via its own DOM node (React-safe .click())
    const clicked = await p.evaluate(() => {
      const rows = [...document.querySelectorAll('*')].filter(el => {
        const t = (el.innerText || '').trim();
        return t.startsWith('LinkedIn') && t.includes('$0.15') && t.length < 40;
      });
      if (!rows.length) return null;
      const leaf = rows.sort((a, b) => a.innerText.length - b.innerText.length)[0];
      leaf.click();
      return leaf.tagName + ' ' + String(leaf.className).slice(0, 40);
    });
    log('LI-CLICK', clicked || 'row not found');
    await p.waitForTimeout(2500);
    const t1 = await body();
    log('AFTER-LI', tailOf(t1, 700));
    // Continue
    const cont = p.locator('button:has-text("Continue")').first();
    if (await cont.count()) { await cont.click({ timeout: 8000 }); log('CLICKED Continue'); }
    await p.waitForTimeout(5000);
    const t2 = await body();
    log('DUMP-STEP2', tailOf(t2, 1600));
    await SHOT(p, 'step2');
    // United States option
    const us = p.locator('button:has-text("United States"), [role="option"]:has-text("United States"), li:has-text("United States"), tr:has-text("United States")').first();
    log('US-OPTION', (await us.count()) ? 'present' : 'absent');
    if (await us.count()) { await us.click({ timeout: 8000 }); log('CLICKED United States'); await p.waitForTimeout(2500); }
    const t3 = await body();
    log('DUMP-STEP3', tailOf(t3, 1200));
    await SHOT(p, 'step3');
    const buy = p.locator('button:has-text("Buy"), button:has-text("Get number"), button:has-text("Get Number"), button:has-text("Purchase"), button:has-text("Confirm")').first();
    const bt = (await buy.count()) ? (await buy.innerText().catch(() => '')) : '';
    log('BUY-BUTTON', bt || 'none');
    if (/buy|get|purchase|confirm/i.test(bt)) {
      await buy.click({ timeout: 8000 });
      log('CLICKED buy');
      await p.waitForTimeout(7000);
      const t4 = await body();
      log('DUMP-AFTER-BUY', tailOf(t4, 1500));
      await SHOT(p, 'after-buy');
      const num = t4.match(/\+1\s?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})/);
      const order = t4.match(/#([A-Z0-9]{6,14})/);
      if (num) {
        writeState({ ...readState(), stage: 'bought', phone: '1' + num[1] + num[2] + num[3], orderId: order ? order[1] : null,
                     vendor: 'voidmob', product: 'linkedin-one-time', at: new Date().toISOString() });
        log('BOUGHT phone ' + ('1' + num[1]).slice(0, 4) + '*** order ' + (order ? order[1] : '?'));
      } else {
        writeState({ ...readState(), stage: 'bought_noscan', tail: tailOf(t4, 900) });
        log('RESULT bought but number not scraped');
      }
    } else {
      writeState({ ...readState(), stage: 'aborted_no_buy', tail: tailOf(t3, 900) });
      log('RESULT aborted (no buy button)');
    }
  } catch (e) {
    log('ERR', e.message.slice(0, 140));
  } finally {
    await ctx.close().catch(() => {});
    log('DONE');
  }
})();
