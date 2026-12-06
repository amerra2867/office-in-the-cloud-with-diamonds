// np_asset.js — open the NOWPayments invoice, open the asset picker, list currency options.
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

  // dismiss cookie banner if present
  const accept = page.getByRole('button', { name: 'Accept' }).first();
  if (await accept.count()) { await accept.click().catch(() => {}); await page.waitForTimeout(1500); }

  const picker = page.getByText('Choose asset', { exact: false }).first();
  console.log('picker count', await picker.count());
  if (await picker.count()) { await picker.click({ timeout: 8000 }).catch((e) => console.log('click err', e.message.split('\n')[0])); await page.waitForTimeout(2500); }
  await page.screenshot({ path: '/tmp/np-picker.png' });

  const opts = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('div,li,button,span,a')) {
      const t = (el.innerText || '').trim();
      if (!t || t.length > 40) continue;
      if (/^(BTC|Bitcoin|USDT|ETH|TRX|LTC|XMR|USDC|DOGE|BNB)\b/i.test(t)) out.push({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 40), t });
    }
    return out.slice(0, 25);
  });
  console.log('OPTIONS', JSON.stringify(opts));
  const search = await page.evaluate(() => [...document.querySelectorAll('input')].map((i) => i.placeholder || i.name || i.type));
  console.log('INPUTS', JSON.stringify(search));
  await ctx.close();
})();
