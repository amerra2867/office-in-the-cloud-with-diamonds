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
    await p.waitForTimeout(3000);
    const btn = p.getByRole('button', { name: /Proceed to Payment/i }).first();
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    await p.waitForTimeout(6000);
    console.log('URL', p.url());
    const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n{2,}/g, ' | ');
    console.log('PAYMENT_PAGE', txt.slice(0, 1600));
    await p.screenshot({ path: '/tmp/accs-pay.png', fullPage: false });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
