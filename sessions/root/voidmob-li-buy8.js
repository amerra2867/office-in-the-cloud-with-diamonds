const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const STATE = '/home/isomux/li-phone-state.json';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const writeState = (o) => fs.writeFileSync(STATE, JSON.stringify(o, null, 1));
const SHOT = (p, n) => p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-vm8-' + n + '.png' }).catch(() => {});
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return {}; } };
const tailOf = (t, n) => t.slice(-(n || 1600));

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
    let pickerOpen = false;
    for (let i = 0; i < 3 && !pickerOpen; i++) {
      await p.locator('button:has-text("Start SMS Verification"), a:has-text("Start SMS Verification")').first()
        .click({ timeout: 8000 }).catch(e => log('start-err', e.message.slice(0, 50)));
      await p.waitForTimeout(4500);
      pickerOpen = /Select a service and choose verification type/.test(await body());
      log('picker', i + 1, pickerOpen ? 'OPEN' : 'no');
    }
    if (!pickerOpen) { writeState({ ...readState(), stage: 'aborted_picker' }); return; }
    // switch to the RENTAL (long-term) type tab
    const rentalTab = p.getByText('Rental', { exact: true }).last();
    log('Rental tab nodes', await rentalTab.count());
    if (await rentalTab.count()) { await rentalTab.click({ timeout: 8000, force: true }).catch(e => log('tab-err', e.message.slice(0, 60))); }
    await p.waitForTimeout(2500);
    const t0 = await body();
    log('AFTER-TAB', tailOf(t0, 800));
    await SHOT(p, 'after-tab');
    // LinkedIn row in rental mode
    const li = p.getByText('LinkedIn', { exact: true }).last();
    log('LI nodes', await li.count());
    if (!await li.count()) { writeState({ ...readState(), stage: 'aborted_no_li_rental', tail: tailOf(t0, 700) }); return; }
    await li.click({ timeout: 8000, force: true }).catch(e => log('li-err', e.message.slice(0, 60)));
    await p.waitForTimeout(2500);
    const cont = p.locator('button:has-text("Continue")').first();
    for (let i = 0; i < 6; i++) { if (await cont.isEnabled().catch(() => false)) break; await p.waitForTimeout(1500); }
    if (await cont.count()) { await cont.click({ timeout: 8000 }); log('Continue clicked'); }
    await p.waitForTimeout(5000);
    const t2 = await body();
    log('DUMP-RENTAL-STEP', tailOf(t2, 1800));
    await SHOT(p, 'rental-step');
    // duration 3 days if presented
    const d3 = p.getByText('3 days', { exact: false }).last();
    if (await d3.count()) { await d3.click({ timeout: 8000, force: true }).catch(e => log('d3-err', e.message.slice(0, 50))); log('clicked 3 days'); await p.waitForTimeout(2500); }
    const t3 = await body();
    log('DUMP-DURATION', tailOf(t3, 1200));
    await SHOT(p, 'duration');
    const buy = p.locator('button:has-text("Start SMS"), button:has-text("Buy"), button:has-text("Rent")').last();
    const bt = (await buy.count()) ? (await buy.innerText().catch(() => '')) : '';
    log('BUY-BTN', bt || 'none');
    if (/start|buy|rent/i.test(bt)) {
      await buy.click({ timeout: 8000, force: true }).catch(e => log('buy-err', e.message.slice(0, 60)));
      log('CLICKED buy');
      await p.waitForTimeout(9000);
      const t4 = await body();
      log('DUMP-AFTER-BUY', tailOf(t4, 1800));
      await SHOT(p, 'after-buy');
      const num = t4.match(/\+1\s?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})/);
      const order = t4.match(/#([A-Z0-9]{6,14})/);
      const failed = /Rental Failed|error occurred/i.test(t4);
      if (num && !failed) {
        writeState({ ...readState(), stage: 'bought', phone: '1' + num[1] + num[2] + num[3], orderId: order ? order[1] : null,
                     vendor: 'voidmob', product: 'linkedin-rental-3d', at: new Date().toISOString() });
        log('BOUGHT phone ' + ('1' + num[1]).slice(0, 4) + '*** order ' + (order ? order[1] : '?'));
      } else {
        writeState({ ...readState(), stage: failed ? 'purchase_failed_x2' : 'bought_noscan', tail: tailOf(t4, 900) });
        log('RESULT', failed ? 'FAILED AGAIN' : 'bought, number not scraped');
      }
    } else {
      writeState({ ...readState(), stage: 'aborted_no_buy_rental', tail: tailOf(t3, 900) });
      log('RESULT aborted (no buy button in rental flow)');
    }
  } catch (e) {
    log('ERR', e.message.slice(0, 140));
  } finally {
    await ctx.close().catch(() => {});
    log('DONE');
  }
})();
