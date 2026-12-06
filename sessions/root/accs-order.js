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
    await p.waitForTimeout(4000);
    await p.getByText('#379835').first().click();
    await p.waitForTimeout(4000);
    console.log('URL', p.url());
    const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n/g, ' | ');
    console.log('ORDER', txt.slice(0, 2500));
    await p.screenshot({ path: '/tmp/accs-order-detail.png', fullPage: true });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
