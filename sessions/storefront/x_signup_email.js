// x_signup_email.js — X signup via Proton email; logs failed requests + console errors.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const EMAIL = '<mailbox>@proton.me';
const clickVisible = async (page, text, timeout = 20000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const btns = page.locator(`button:has-text("${text}")`);
    const n = await btns.count();
    for (let i = 0; i < n; i++) if (await btns.nth(i).isVisible().catch(() => false)) { await btns.nth(i).click(); return true; }
    await new Promise(r => setTimeout(r, 600));
  }
  return false;
};
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.x-profile', { headless: true, executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--disable-blink-features=AutomationControlled','--lang=en-US'], viewport: { width: 1280, height: 900 }, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36' });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(40000);
  page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 160)); });
  page.on('requestfailed', r => console.log('REQFAIL', r.url().slice(0, 110), (r.failure() || {}).errorText));
  await page.goto('https://x.com/i/flow/signup', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  const f = page.locator('#jf-input-username_or_email, input[name="username_or_email"]').first();
  await f.click();
  await page.keyboard.type(EMAIL, { delay: 25 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: '/tmp/x-e1.png' });
  await clickVisible(page, 'Continue');
  await page.waitForTimeout(9000);
  await page.screenshot({ path: '/tmp/x-e2.png' });
  console.log('URL', page.url());
  console.log('TEXT', (await page.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 700));
  console.log('INPUTS', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('input')].map(i => ({ n: i.name, t: i.type, id: i.id })).slice(0, 10))));
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
