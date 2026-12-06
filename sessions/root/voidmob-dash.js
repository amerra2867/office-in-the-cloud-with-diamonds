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
    await p.goto('https://dashboard.voidmob.com/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(9000);
    log('URL', p.url());
    log('BODY', (await p.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 450).replace(/\n+/g, ' | '));
    const links = await p.evaluate(() => [...document.querySelectorAll('a,button')].map(e => (e.innerText || '').trim().slice(0, 30)).filter(t => /sms|verif|rent|number|buy|start|open/i.test(t)).slice(0, 20));
    log('CTAS', JSON.stringify(links));
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-voidmob-dash.png' });
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
