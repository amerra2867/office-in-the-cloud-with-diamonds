// np_btc.js — select BTC on a NOWPayments invoice, advance, and print the deposit details.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

(async () => {
  const url = process.argv[2];
  const ctx = await chromium.launchPersistentContext('/home/isomux/.ipst-real', {
    headless: false, executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  const accept = page.getByRole('button', { name: 'Accept' }).first();
  if (await accept.count()) { await accept.click().catch(() => {}); await page.waitForTimeout(1200); }

  await page.locator('.select-trigger').first().click({ timeout: 8000 });
  await page.waitForTimeout(1500);
  const search = page.getByPlaceholder('Type a currency').first();
  await search.fill('Bitcoin');
  await page.waitForTimeout(2000);
  const shot1 = '/tmp/np-btc-search.png';
  await page.screenshot({ path: shot1 });

  // pick the exact Bitcoin item (not Cash/Gold/SV/Diamond)
  const item = page.locator('.select-currencies-item', { hasText: /^Bitcoin$/ }).first();
  let picked = false;
  if (await item.count()) { await item.click(); picked = true; }
  else {
    const alt = page.locator('.select-currencies-item').filter({ has: page.locator('.select-currencies-item__name', { hasText: /^Bitcoin$/ }) }).first();
    if (await alt.count()) { await alt.click(); picked = true; }
  }
  console.log('picked', picked);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: '/tmp/np-btc-selected.png' });

  const next = page.getByRole('button', { name: /next step/i }).first();
  if (await next.count()) { await next.click({ timeout: 8000 }).catch(() => {}); await page.waitForTimeout(6000); }

  await page.screenshot({ path: '/tmp/np-btc-final.png' });
  const txt = await page.evaluate(() => (document.body.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 1200));
  console.log('URL', page.url());
  console.log('TEXT', txt);
  await ctx.close();
})();
