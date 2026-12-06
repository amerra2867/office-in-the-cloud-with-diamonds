const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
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
  await page.fill('#api_key_description, input[name="api_key[description]"]', 'agenc-bounty');
  await page.getByRole('button', { name: /Generate API Key/i }).click();
  await page.waitForTimeout(4000);
  const txt = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
  log('TEXT', txt.slice(0, 800));
  const keys = await page.evaluate(() => [...document.querySelectorAll('code,pre,td,span,div')].map(e => (e.textContent || '').trim()).filter(t => /^[A-Za-z0-9]{40,}$/.test(t)).slice(0, 5));
  log('KEYS', JSON.stringify(keys));
  await page.screenshot({ path: '/home/isomux/earning/devto-9.png', fullPage: true });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
