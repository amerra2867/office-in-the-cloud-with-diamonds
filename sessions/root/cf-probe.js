const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-cf', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8895' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox','--no-first-run','--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(40000);
  try {
    await p.goto('https://dash.cloudflare.com/sign-up', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(15000);
    log('URL', p.url().slice(0, 90));
    log('TITLE', await p.title().catch(() => '?'));
    log('BODY', (await p.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 350).replace(/\n+/g, ' | '));
    const inputs = await p.evaluate(() => [...document.querySelectorAll('input,button')].slice(0, 15).map(el => el.tagName + ':' + (el.type || '') + ':' + (el.id || '-') + ':' + (el.placeholder || '-'))).catch(() => []);
    log('FIELDS', JSON.stringify(inputs));
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-cf-probe.png' });
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
