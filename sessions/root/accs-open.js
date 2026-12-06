const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    await p.goto('https://accszone.com/ad_details/linkedincom-accounts-email-included-outlookhotmailcom-male-or-female-accounts-are-partially-filled-registered-from-usa', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    console.log('URL', p.url());
    const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n{2,}/g, ' | ');
    console.log('TEXT', txt.slice(0, 700));
    // balance if shown
    const bal = txt.match(/(?:balance|Balance)[^\d$]{0,20}\$?\s?([\d.,]+)/);
    console.log('BAL', bal ? bal[1] : 'not visible');
    const price = txt.match(/Price for 1 Piece:[^0-9]{0,10}([\d.,]+)/);
    console.log('PRICE', price ? price[1] : 'n/a');
    await p.screenshot({ path: '/tmp/accs-product.png', fullPage: false });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
