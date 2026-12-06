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
  await page.waitForTimeout(3500);
  await page.getByRole('button', { name: /Generate a new Key/i }).first().click().catch(async () => {
    await page.click('text=Generate a new Key');
  });
  await page.waitForTimeout(3000);
  const txt = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
  log('TEXT', txt.slice(0, 500));
  const code = await page.evaluate(() => {
    const els = [...document.querySelectorAll('code, pre, input, .fs-l, div')];
    const m = els.map(e => (e.value || e.textContent || '').trim()).filter(t => /^[A-Za-z0-9]{24,}$/.test(t));
    return m.slice(0, 5);
  });
  log('MAYBE_KEY', JSON.stringify(code));
  await page.screenshot({ path: '/home/isomux/earning/devto-8.png', fullPage: true });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
