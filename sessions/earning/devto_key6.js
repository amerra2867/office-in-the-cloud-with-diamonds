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
  const dump = await page.evaluate(() => {
    const el = [...document.querySelectorAll('*')].find(e => (e.textContent || '').includes('agenc-bounty') && e.children.length < 6);
    if (!el) return null;
    const row = el.closest('div');
    return { text: row ? row.innerText : el.innerText, html: (row || el).innerHTML.slice(0, 1200) };
  });
  log('DUMP', JSON.stringify(dump));
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
