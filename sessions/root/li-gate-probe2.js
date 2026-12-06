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
    await p.waitForTimeout(12000);
    for (const f of p.frames()) {
      if (/recaptcha/.test(f.url())) {
        const html = await f.evaluate(() => document.documentElement.innerHTML).catch(e => 'evalfail ' + String(e).slice(0, 60));
        log('FRAME', f.url().slice(0, 60), 'len', html.length, 'head:', html.slice(0, 260).replace(/\s+/g, ' '));
      }
    }
    const fields = await p.evaluate(() => [...document.querySelectorAll('input,select,button,form')].slice(0, 20).map(el => el.tagName + ':' + (el.type || '') + ':' + (el.id || '-') + ':' + (el.name || '-'))).catch(() => []);
    log('FIELDS', JSON.stringify(fields));
    log('BODY', (await p.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 300).replace(/\n+/g, ' | '));
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-li-gate-probe2.png' });
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
