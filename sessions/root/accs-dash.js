const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    await p.goto('https://accszone.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(3000);
    const links = await p.evaluate(() => [...document.querySelectorAll('a')].map(a => ({t:(a.innerText||'').trim().slice(0,40), h:a.href})).filter(x=>/order|dashboard|account|profile/i.test(x.t+' '+x.h)));
    console.log('LINKS', JSON.stringify(links.slice(0,25)));
    // click Dashboard
    const d = p.locator('button:has-text("Dashboard"), a:has-text("Dashboard")').first();
    if (await d.count()) { await d.click(); await p.waitForTimeout(4000); }
    console.log('URL2', p.url());
    const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n{2,}/g, ' | ');
    console.log('DASH', txt.slice(0, 1500));
    await p.screenshot({ path: '/tmp/accs-dash.png', fullPage: false });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
