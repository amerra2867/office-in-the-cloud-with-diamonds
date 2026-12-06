const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString(), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-devto', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('https://dev.to/settings/extensions', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.click('text=agenc-bounty');
  await page.waitForTimeout(1500);
  const val = await page.evaluate(() => {
    const cands = [...document.querySelectorAll('input,code,pre,span,div,td')]
      .map(e => (e.value || e.textContent || '').trim())
      .filter(t => /^[A-Za-z0-9]{30,90}$/.test(t));
    return [...new Set(cands)];
  });
  log('VAL', JSON.stringify(val));
  await page.screenshot({ path: '/home/isomux/earning/devto-11.png', fullPage: true });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
