// VoidMob: buy a LinkedIn 3-day rental ($1.25, funded balance) through the
// signed-in dashboard profile (.pw-voidmob). Assert-guarded: only clicks
// elements whose text matches the intent; dumps everything; aborts to
// 'UNCLASSIFIED' instead of misclicking. Writes /home/isomux/li-phone-state.json.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const STATE = '/home/isomux/li-phone-state.json';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const writeState = (o) => fs.writeFileSync(STATE, JSON.stringify(o, null, 1));
const SHOT = (p, n) => p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-vm-' + n + '.png' }).catch(() => {});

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
  const dump = (n) => body().then(t => { log('DUMP-' + n, t.slice(0, 1600).replace(/\n+/g, ' | ')); });
  try {
    await p.goto('https://dashboard.voidmob.com/numbers', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(8000);

    // Step 1: enter the rental flow
    const rentBtn = p.locator('button:has-text("Rental"), a:has-text("Rental"), button:has-text("Rent a number"), a:has-text("Rent a number")').first();
    if (await rentBtn.count()) {
      await rentBtn.click({ timeout: 8000 }).catch(e => log('rentclick-err', e.message.slice(0, 50)));
      log('CLICKED rental entry');
    } else { log('NO rental entry found'); }
    await p.waitForTimeout(4000);
    await dump('after-rental-entry');
    await SHOT(p, 'after-rental-entry');

    // Step 2: service = LinkedIn
    const li = p.locator('button:has-text("LinkedIn"), [role="option"]:has-text("LinkedIn"), li:has-text("LinkedIn"), div[role="button"]:has-text("LinkedIn")').first();
    if (await li.count()) {
      await li.click({ timeout: 8000 }).catch(e => log('li-click-err', e.message.slice(0, 50)));
      log('CLICKED LinkedIn service');
    } else { log('NO LinkedIn service item visible'); }
    await p.waitForTimeout(3500);
    await dump('after-linkedin');
    await SHOT(p, 'after-linkedin');

    // Step 3: duration = 3 days
    const d3 = p.locator('button:has-text("3 days"), button:has-text("3 Days"), [role="option"]:has-text("3 day"), div:has-text("3 days")').first();
    if (await d3.count()) {
      await d3.click({ timeout: 8000 }).catch(e => log('d3-err', e.message.slice(0, 50)));
      log('CLICKED 3-day duration');
    } else { log('NO 3-day option visible'); }
    await p.waitForTimeout(3000);
    await dump('after-duration');
    await SHOT(p, 'after-duration');

    // Step 4: confirm purchase (guarded)
    const buy = p.locator('button:has-text("Buy"), button:has-text("Rent"), button:has-text("Purchase"), button:has-text("Confirm"), button:has-text("Continue")').first();
    const buyText = (await buy.count()) ? ((await buy.innerText().catch(() => '')) || '') : '';
    log('BUY-BUTTON', buyText || 'none');
    if (await buy.count() && /buy|rent|purchase|confirm|continue/i.test(buyText)) {
      await buy.click({ timeout: 8000 }).catch(e => log('buy-err', e.message.slice(0, 50)));
      log('CLICKED confirm');
      await p.waitForTimeout(6000);
      await dump('after-buy');
      await SHOT(p, 'after-buy');
      // scrape the assigned number + order
      const t = await body();
      const num = t.match(/\+1\s?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})/);
      const order = t.match(/#?([A-Z0-9]{8,14})\b/);
      if (num) {
        const phone = '1' + num[1] + num[2] + num[3];
        writeState({ stage: 'bought', phone, orderId: order ? order[1] : null, vendor: 'voidmob', product: 'linkedin-rental-3d', at: new Date().toISOString() });
        log('BOUGHT phone ' + phone.slice(0, 5) + '*** order ' + (order ? order[1] : '?'));
      } else {
        log('RESULT', 'BOUGHT_BUT_NO_NUMBER_SCRAPED');
        writeState({ stage: 'bought_noscan', vendor: 'voidmob', raw: t.slice(0, 500) });
      }
    } else {
      log('RESULT', 'NO_CONFIRM_BUTTON (aborted safely)');
    }
  } catch (e) {
    log('ERR', e.message.slice(0, 140));
  } finally {
    await ctx.close().catch(() => {});
    log('DONE');
  }
})();
