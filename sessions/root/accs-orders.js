const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    await p.goto('https://accszone.com/my-orders', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
    await p.waitForTimeout(4000);
    let url = p.url();
    if (!/order/i.test(url)) { await p.goto('https://accszone.com/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2000); }
    console.log('URL', p.url());
    const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n{2,}/g, ' | ');
    console.log('BODY', txt.slice(0, 1800));
    await p.screenshot({ path: '/tmp/accs-orders.png', fullPage: true });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
