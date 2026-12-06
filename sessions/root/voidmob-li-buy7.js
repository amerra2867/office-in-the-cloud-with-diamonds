const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const STATE = '/home/isomux/li-phone-state.json';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const writeState = (o) => fs.writeFileSync(STATE, JSON.stringify(o, null, 1));
const SHOT = (p, n) => p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-vm7-' + n + '.png' }).catch(() => {});
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return {}; } };
const tailOf = (t, n) => t.slice(-(n || 1600));

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-voidmob', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8895' },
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
    await p.getByText('LinkedIn', { exact: true }).last().click({ timeout: 8000, force: true }).catch(e => log('li-err', e.message.slice(0, 60)));
    await p.waitForTimeout(2000);
    const cont = p.locator('button:has-text("Continue")').first();
    for (let i = 0; i < 6; i++) { if (await cont.isEnabled().catch(() => false)) break; await p.waitForTimeout(1500); }
    await cont.click({ timeout: 8000 });
    log('Continue clicked');
    await p.waitForTimeout(4500);
    if (!/Ready to receive your verification code/.test(await body())) { writeState({ ...readState(), stage: 'aborted_not_ready' }); return; }
    // the modal's confirm button: the LAST "Start SMS" button (the hero's is behind the modal)
    const startBtns = p.locator('button:has-text("Start SMS")');
    log('start-btn count', await startBtns.count());
    const target = startBtns.last();
    let ok = false;
    try { await target.click({ timeout: 8000 }); ok = true; log('clicked last'); }
    catch (e) { log('last-click failed, force:', e.message.slice(0, 60)); await target.click({ timeout: 8000, force: true }).then(() => ok = true).catch(e2 => log('force failed', e2.message.slice(0, 60))); }
    if (!ok) { writeState({ ...readState(), stage: 'aborted_start_click' }); return; }
    log('CLICKED Start SMS');
    await p.waitForTimeout(9000);
    const t4 = await body();
    log('DUMP-AFTER-BUY', tailOf(t4, 1800));
    await SHOT(p, 'after-buy');
    const num = t4.match(/\+1\s?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})/);
    const order = t4.match(/#([A-Z0-9]{6,14})/);
    if (num) {
      writeState({ ...readState(), stage: 'bought', phone: '1' + num[1] + num[2] + num[3], orderId: order ? order[1] : null,
                   vendor: 'voidmob', product: 'linkedin-one-time', at: new Date().toISOString() });
      log('BOUGHT phone ' + ('1' + num[1]).slice(0, 4) + '*** order ' + (order ? order[1] : '?'));
    } else {
      writeState({ ...readState(), stage: 'bought_noscan', tail: tailOf(t4, 1000) });
      log('RESULT bought, number not scraped');
    }
  } catch (e) {
    log('ERR', e.message.slice(0, 140));
  } finally {
    await ctx.close().catch(() => {});
    log('DONE');
  }
})();
