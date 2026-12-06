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
    await p.goto('https://dashboard.voidmob.com/numbers?service=linkedin&q=LinkedIn', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(9000);
    log('URL', p.url());
    log('BODY', (await p.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 700).replace(/\n+/g, ' | '));
    const btns = await p.evaluate(() => [...document.querySelectorAll('button,a[role="button"],a')].map(e => (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(t => t && /buy|get|rent|one|day|code|linkedin|price|\$/i.test(t)).slice(0, 25));
    log('CTAS', JSON.stringify(btns));
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-voidmob-li-page.png' });
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
