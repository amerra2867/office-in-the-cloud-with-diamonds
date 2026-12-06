const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8899' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox','--no-first-run','--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(40000);
  try {
    await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(6000);
    log('URL', p.url());
    const fl = p.frameLocator('iframe[src*="recaptcha/enterprise/anchor"]');
    const n = await fl.locator('#recaptcha-anchor').count();
    log('ANCHORS', n);
    for (let i = 0; i < n; i++) {
      const cb = fl.nth(i).locator('#recaptcha-anchor');
      log('CLICK anchor', i, 'visible:', await cb.isVisible().catch(() => '?'));
      await cb.click({ timeout: 8000 }).catch(e => log('click-err', e.message.slice(0, 60)));
      await p.waitForTimeout(9000);
      const fields = await p.evaluate(() => [...document.querySelectorAll('input,select,button')].slice(0, 20).map(el => el.tagName + ':' + (el.type || '') + ':' + (el.id || '-') + ':' + (el.name || '-'))).catch(() => []);
      log('FIELDS-after-' + i, JSON.stringify(fields));
      log('BODY-after-' + i, (await p.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 300).replace(/\n+/g, ' | '));
      await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-li-gate-after-anchor' + i + '.png' });
      if (fields.length) break;
    }
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
