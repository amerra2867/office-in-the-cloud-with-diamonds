const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  const html = await p.evaluate(() => {
    const rows=[...document.querySelectorAll('tr')].filter(r=>/379835/.test(r.innerText));
    return rows.map(r=>r.outerHTML).join('\n---\n').slice(0,3000);
  });
  console.log('ROWHTML', html);
  await ctx.close();
})();
