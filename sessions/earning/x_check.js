const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString(), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('https://x.com/hexenc3e916', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(7000);
  log('URL', page.url());
  const txt = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 700));
  log('TEXT', txt);
  await page.screenshot({ path: '/home/isomux/earning/x-prof.png' });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
