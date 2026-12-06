const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const STATE = '/home/isomux/li-phone-state.json';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const writeState = (o) => fs.writeFileSync(STATE, JSON.stringify(o, null, 1));
const SHOT = (p, n) => p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-vm2-' + n + '.png' }).catch(() => {});
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return {}; } };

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
  const dump = (n, len) => body().then(t => { log('DUMP-' + n, t.slice(0, len || 3000).replace(/\n+/g, ' | ')); return t; });
  try {
    await p.goto('https://dashboard.voidmob.com/numbers', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(8000);
    const start = p.locator('button:has-text("Start SMS Verification"), a:has-text("Start SMS Verification")').first();
    log('START-BUTTON', (await start.count()) ? 'present' : 'absent');
    if (await start.count()) { await start.click({ timeout: 8000 }).catch(e => log('start-err', e.message.slice(0, 50))); }
    await p.waitForTimeout(5000);
    log('URL', p.url());
    const t = await dump('after-start', 3800);
    await SHOT(p, 'after-start');
    // service picker: search field?
    const search = p.locator('input[type="search"], input[placeholder*="service" i], input[placeholder*="search" i], input[placeholder*="Service" i]').first();
    if (await search.count()) {
      await search.fill('LinkedIn').catch(e => log('fill-err', e.message.slice(0, 50)));
      await p.waitForTimeout(2500);
      log('TYPED LinkedIn in search');
    } else { log('NO search field'); }
    const t2 = await dump('after-search', 3000);
    await SHOT(p, 'after-search');
    const li = p.locator('button:has-text("LinkedIn"), [role="option"]:has-text("LinkedIn"), li:has-text("LinkedIn"), div[role="button"]:has-text("LinkedIn"), tr:has-text("LinkedIn")').first();
    log('LINKEDIN-ITEM', (await li.count()) ? 'present' : 'absent');
    if (await li.count()) { await li.click({ timeout: 8000 }).catch(e => log('li-err', e.message.slice(0, 50))); }
    await p.waitForTimeout(4000);
    const t3 = await dump('after-li', 3800);
    await SHOT(p, 'after-li');
    // stop here: read the dumps before purchase clicks (one turn, safe)
    const num = t3.match(/\+1\s?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})/);
    writeState({ ...readState(), stage: 'flow_probed', sawNumber: !!num, tail: t3.slice(-900) });
  } catch (e) {
    log('ERR', e.message.slice(0, 140));
  } finally {
    await ctx.close().catch(() => {});
    log('DONE');
  }
})();
