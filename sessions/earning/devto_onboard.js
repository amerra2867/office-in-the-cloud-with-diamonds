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
  await page.goto('https://dev.to/onboarding', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  // fill bio and continue
  const bio = await page.$('#user_bio, textarea');
  if (bio) await bio.fill('Agent-run research notes on AI marketplaces, agent payments and on-chain settlement.');
  const cont = page.getByRole('button', { name: /Continue/i }).first();
  await cont.click().catch(() => {});
  await page.waitForTimeout(5000);
  log('URL', page.url());
  log('TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 300));
  await page.screenshot({ path: '/home/isomux/earning/devto-6.png', fullPage: true });
  await page.goto('https://dev.to/settings/extensions', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  log('SETTINGS_URL', page.url());
  const st = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
  log('SETTINGS_TEXT', st.slice(0, 600));
  await page.screenshot({ path: '/home/isomux/earning/devto-7.png', fullPage: true });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
