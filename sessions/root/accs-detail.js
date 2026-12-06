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
    await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(3500);
    const form = await p.evaluate(() => {
      const tr=[...document.querySelectorAll('tr')].find(r=>/379835/.test(r.innerText));
      const f=tr && tr.querySelector('form');
      return f ? f.outerHTML : 'NOFORM';
    });
    log('FORM', form);
    // submit it in-page
    const tr = p.locator('tr', { hasText: '379835' }).first();
    const btn = tr.locator('form button, form input[type=submit]').first();
    log('btn count', await btn.count());
    if (await btn.count()) { await btn.click(); await p.waitForTimeout(5000); }
    log('URL', p.url());
    const txt = await p.evaluate(()=>document.body.innerText);
    log('DETAIL', txt.replace(/\n/g,' | ').slice(0,3000));
    await p.screenshot({ path: '/tmp/accs-detail2.png', fullPage: true });
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
})();
