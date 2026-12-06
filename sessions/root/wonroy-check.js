const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-bought', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8895' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox','--no-first-run','--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 40000 });
    await p.waitForTimeout(9000);
    const url = p.url();
    const txt = (await p.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 300).replace(/\n+/g, ' | ');
    const alive = !/log in|register/i.test(url) && (txt.includes('Wonroy') || txt.includes('Null Exception') || txt.includes('Starting Something'));
    log('URL', url);
    log('TEXT', txt.slice(0, 240));
    log('VERDICT', alive ? 'ALIVE' : 'NOT-LOGGED-IN-OR-DEAD');
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-wonroy-check.png' });
  } catch (e) { log('ERR', e.message.slice(0, 110)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
