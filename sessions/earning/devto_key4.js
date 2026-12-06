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
  await page.fill('#api_secret_description', 'agenc-bounty');
  await page.getByRole('button', { name: /Generate API Key/i }).click();
  await page.waitForTimeout(5000);
  const txt = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
  log('TEXT', txt.slice(0, 1200));
  const all = await page.evaluate(() => [...document.querySelectorAll('body *')].map(e => (e.textContent || '').trim()).filter(t => t.length >= 40 && t.length <= 90 && /^[A-Za-z0-9]+$/.test(t)));
  log('CAND', JSON.stringify([...new Set(all)].slice(0, 10)));
  await page.screenshot({ path: '/home/isomux/earning/devto-10.png', fullPage: true });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
