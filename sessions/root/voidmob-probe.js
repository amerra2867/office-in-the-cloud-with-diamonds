const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-voidmob', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8899' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox','--no-first-run','--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(40000);
  try {
    await p.goto('https://voidmob.com/dashboard/numbers', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(e => log('goto-1', e.message.slice(0,60)));
    await p.waitForTimeout(8000);
    log('URL', p.url());
    log('BODY', (await p.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 400).replace(/\n+/g, ' | '));
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-voidmob-probe.png' });
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
