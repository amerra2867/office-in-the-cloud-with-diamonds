const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => { console.log(new Date().toISOString(), ...a); };
(async () => {
  log('launching');
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  log('launched');
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(25000);
  try {
    log('goto orders');
    await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded', timeout: 45000 });
    log('orders loaded');
    await p.waitForTimeout(4000);
    const html = await p.evaluate(() => {
      const rows=[...document.querySelectorAll('tr')].filter(r=>/379835/.test(r.innerText));
      return rows.map(r=>r.outerHTML).join('\n---\n').slice(0,3000);
    });
    log('ROW', html);
  } catch (e) { log('ERR', e.message); }
  log('closing');
  await ctx.close().catch(e=>log('closeerr',e.message));
  log('done');
})();
