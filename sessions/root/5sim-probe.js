const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-5sim', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox','--no-first-run','--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(40000);
  try {
    await p.goto('https://5sim.io/', { waitUntil: 'domcontentloaded', timeout: 40000 });
    await p.waitForTimeout(8000);
    log('URL', p.url());
    log('BODY', (await p.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 300).replace(/\n+/g, ' | '));
    const csrf = await p.evaluate(async () => {
      try { const r = await fetch('/v1/guest/csrf', { credentials: 'include' }); return 'csrf status ' + r.status + ' cookie? ' + (document.cookie.match(/XSRF-TOKEN=([^;]+)/) ? 'yes' : 'no'); }
      catch (e) { return 'csrf fail ' + String(e).slice(0, 60); }
    });
    log('CSRF', csrf);
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-5sim-probe.png' });
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
