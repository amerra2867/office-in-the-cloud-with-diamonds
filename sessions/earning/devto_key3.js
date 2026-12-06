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
  await page.waitForTimeout(3500);
  log('URL', page.url());
  const dom = await page.evaluate(() => ({
    inputs: [...document.querySelectorAll('input,textarea')].map(e => ({ id: e.id, n: e.name, t: e.type, ph: e.placeholder })),
    buttons: [...document.querySelectorAll('button,input[type=submit]')].map(b => (b.textContent || b.value || '').trim().slice(0, 30)),
  }));
  log('DOM', JSON.stringify(dom));
  const input = await page.$('input[placeholder*="My Project"], input[type="text"]');
  if (input) {
    await input.fill('agenc-bounty');
    await page.waitForTimeout(500);
  }
  const btn = await page.getByRole('button', { name: /Generate API Key/i }).first();
  await btn.click();
  await page.waitForTimeout(4000);
  const txt = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
  log('TEXT', txt.slice(0, 900));
  const keys = await page.evaluate(() => [...document.querySelectorAll('div,span,code,pre,td')].map(e => (e.textContent || '').trim()).filter(t => /^[A-Za-z0-9]{40,90}$/.test(t)).slice(0, 6));
  log('KEYS', JSON.stringify(keys));
  await page.screenshot({ path: '/home/isomux/earning/devto-9.png', fullPage: true });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
