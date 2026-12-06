const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(5000);
    console.log('URL', p.url());
    let txt = (await p.evaluate(() => document.body.innerText)).replace(/\n{2,}/g, ' | ');
    console.log('ORDERS_BODY', txt.slice(0, 3000));
    await p.screenshot({ path: '/tmp/accs-claim-orders.png', fullPage: true });
    // click order row
    const row = p.getByText('#379835').first();
    if (await row.count()) {
      await row.click();
      await p.waitForTimeout(5000);
      console.log('ORDER_URL', p.url());
      txt = (await p.evaluate(() => document.body.innerText)).replace(/\n{2,}/g, ' | ');
      console.log('ORDER_BODY', txt.slice(0, 4000));
      await p.screenshot({ path: '/tmp/accs-claim-detail.png', fullPage: true });
      // list buttons/links
      const els = await p.evaluate(() => Array.from(document.querySelectorAll('a,button')).map(e => ({t:(e.innerText||'').trim().slice(0,60), href:e.href||'', tag:e.tagName})).filter(x=>x.t));
      console.log('CLICKABLE', JSON.stringify(els.slice(0,60)));
    } else {
      console.log('ROW_NOT_FOUND');
    }
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
