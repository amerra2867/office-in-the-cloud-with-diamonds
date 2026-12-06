// Read the vendor's product description and order fields (read-only).
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(25000);
  try {
    await p.goto('https://accszone.com/user/orders/379835', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    const t0 = await p.evaluate(() => document.body.innerText);
    log('FIELDS', t0.replace(/\n+/g, ' | ').slice(0, 1800));
    // expand product description if collapsed
    const btn = p.locator('text=Product description').first();
    if (await btn.count()) { await btn.click().catch(() => {}); await p.waitForTimeout(2500); }
    const t1 = await p.evaluate(() => document.body.innerText);
    const i = t1.indexOf('Product description');
    log('DESC', t1.slice(i, i + 2500).replace(/\n+/g, ' | '));
    // click view product
    const vp = p.locator('text=View product').first();
    if (await vp.count()) {
      await vp.click().catch(() => {});
      await p.waitForTimeout(5000);
      log('PRODUCT_URL', p.url());
      const t2 = await p.evaluate(() => document.body.innerText);
      log('PRODUCT_TEXT', t2.replace(/\n+/g, ' | ').slice(0, 3000));
    }
    await p.screenshot({ path: '/tmp/accs-desc.png', fullPage: true });
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
})();
