const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const STATE = '/home/isomux/li-phone-state.json';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const writeState = (o) => fs.writeFileSync(STATE, JSON.stringify(o, null, 1));
const SHOT = (p, n) => p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-vm3-' + n + '.png' }).catch(() => {});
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
    await p.locator('button:has-text("Start SMS Verification"), a:has-text("Start SMS Verification")').first()
      .click({ timeout: 8000 }).catch(e => log('start-err', e.message.slice(0, 50)));
    await p.waitForTimeout(4500);

    // select LinkedIn ($0.15) in the service list
    const liRow = p.locator('button:has-text("LinkedIn")').filter({ hasText: '$0.15' }).first();
    log('LI-ROW', (await liRow.count()) ? 'present' : 'absent');
    if (!(await liRow.count())) { writeState({ ...readState(), stage: 'aborted_no_li_row', tail: tailOf(await body()) }); return; }
    await liRow.click({ timeout: 8000 });
    log('CLICKED LinkedIn $0.15');
    await p.waitForTimeout(2000);

    // Continue to the country/confirm step
    const cont = p.locator('button:has-text("Continue")').first();
    log('CONTINUE', (await cont.count()) ? 'present' : 'absent');
    if (await cont.count()) { await cont.click({ timeout: 8000 }); log('CLICKED Continue'); }
    await p.waitForTimeout(5000);
    const t1 = await body();
    log('DUMP-STEP2', tailOf(t1, 1500));
    await SHOT(p, 'step2');

    // country: United States (+1) — guarded selection then final buy
    const us = p.locator('button:has-text("United States"), [role="option"]:has-text("United States"), li:has-text("United States"), tr:has-text("United States")').first();
    log('US-OPTION', (await us.count()) ? 'present' : 'absent');
    if (await us.count()) { await us.click({ timeout: 8000 }); log('CLICKED United States'); }
    await p.waitForTimeout(2500);
    const t2 = await body();
    log('DUMP-STEP3', tailOf(t2, 1200));
    await SHOT(p, 'step3');
    const buy = p.locator('button:has-text("Buy"), button:has-text("Get number"), button:has-text("Get Number"), button:has-text("Purchase"), button:has-text("Confirm")').first();
    const bt = (await buy.count()) ? (await buy.innerText().catch(() => '')) : '';
    log('BUY-BUTTON', bt || 'none');
    if (/buy|get|purchase|confirm/i.test(bt)) {
      await buy.click({ timeout: 8000 });
      log('CLICKED buy');
      await p.waitForTimeout(7000);
      const t3 = await body();
      log('DUMP-AFTER-BUY', tailOf(t3, 1500));
      await SHOT(p, 'after-buy');
      const num = t3.match(/\+1\s?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})/);
      const order = t3.match(/#([A-Z0-9]{6,14})/);
      if (num) {
        writeState({ ...readState(), stage: 'bought', phone: '1' + num[1] + num[2] + num[3], orderId: order ? order[1] : null,
                     vendor: 'voidmob', product: 'linkedin-one-time', at: new Date().toISOString() });
        log('BOUGHT phone ' + ('1' + num[1]).slice(0, 4) + '*** order ' + (order ? order[1] : '?'));
      } else {
        writeState({ ...readState(), stage: 'bought_noscan', tail: tailOf(t3, 900) });
        log('RESULT bought but number not scraped');
      }
    } else {
      writeState({ ...readState(), stage: 'aborted_no_buy_button', tail: tailOf(t2, 900) });
      log('RESULT aborted (no buy button)');
    }
  } catch (e) {
    log('ERR', e.message.slice(0, 140));
  } finally {
    await ctx.close().catch(() => {});
    log('DONE');
  }
})();
