const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const STATE = '/home/isomux/li-phone-state.json';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const writeState = (o) => fs.writeFileSync(STATE, JSON.stringify(o, null, 1));
const SHOT = (p, n) => p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-vm6-' + n + '.png' }).catch(() => {});
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return {}; } };
const tailOf = (t, n) => t.slice(-(n || 1400));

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
    await p.getByText('LinkedIn', { exact: true }).last().click({ timeout: 8000, force: true }).catch(e => log('li-err', e.message.slice(0, 60)));
    await p.waitForTimeout(2000);
    const cont = p.locator('button:has-text("Continue")').first();
    for (let i = 0; i < 6; i++) { if (await cont.isEnabled().catch(() => false)) break; await p.waitForTimeout(1500); }
    await cont.click({ timeout: 8000 });
    log('Continue clicked');
    await p.waitForTimeout(4500);
    const ready = /Ready to receive your verification code/.test(await body());
    log('READY-STEP', ready ? 'yes' : 'no');
    if (!ready) { writeState({ ...readState(), stage: 'aborted_not_ready', tail: tailOf(await body(), 700) }); return; }
    const start = p.locator('button:has-text("Start SMS")').first();
    const st = (await start.count()) ? (await start.innerText().catch(() => '')) : '';
    log('START-BTN', st || 'none');
    if (!/start/i.test(st)) { writeState({ ...readState(), stage: 'aborted_no_start_btn', tail: tailOf(await body(), 700) }); return; }
    await start.click({ timeout: 8000 });
    log('CLICKED Start SMS');
    await p.waitForTimeout(8000);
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
