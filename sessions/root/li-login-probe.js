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
    await p.waitForTimeout(8000);
    log('URL', p.url());
    log('BODY', (await p.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 400).replace(/\n+/g, ' | '));
    const fields = await p.evaluate(() => [...document.querySelectorAll('input,select,button')].slice(0, 25).map(el => el.tagName + ':' + (el.type || '') + ':' + (el.id || '-') + ':' + (el.name || '-'))).catch(e => ['evalfail']);
    log('FIELDS', JSON.stringify(fields));
    const frames = p.frames().map(f => f.url().slice(0, 80)).filter(Boolean);
    log('FRAMES', JSON.stringify(frames));
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-li-login-probe.png' });
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
