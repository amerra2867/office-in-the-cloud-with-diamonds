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
    await p.goto('https://voidmob.com/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(6000);
    log('URL', p.url());
    const links = await p.evaluate(() => [...document.querySelectorAll('a')].map(a => a.getAttribute('href') + ' :: ' + (a.innerText || '').slice(0, 40)).filter(h => /sms|number|dashboard|app|verify|rent|panel|account|sign/i.test(h)).slice(0, 25));
    log('LINKS', JSON.stringify(links, null, 0));
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
