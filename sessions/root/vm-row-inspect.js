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
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://dashboard.voidmob.com/numbers', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(8000);
    await p.locator('button:has-text("Start SMS Verification"), a:has-text("Start SMS Verification")').first().click({ timeout: 8000 });
    await p.waitForTimeout(4500);
    const rows = await p.evaluate(() => [...document.querySelectorAll('*')]
      .filter(el => (el.innerText || '').includes('LinkedIn') && (el.innerText || '').includes('$0.15') && el.children.length <= 6)
      .slice(0, 6)
      .map(el => el.tagName + ' cls=' + String(el.className).slice(0, 50) + ' | text=' + (el.innerText || '').slice(0, 40).replace(/\n/g, '/')));
    log('ROWS', JSON.stringify(rows, null, 1));
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
