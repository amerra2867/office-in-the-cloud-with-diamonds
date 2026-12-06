const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox','--lang=en-US','--start-maximized'], env: {...process.env, DISPLAY: ':99'},
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('https://x.com/hexenc3e916', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(9000);
  const txt = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g,' ');
  console.log(txt.slice(0, 900));
  await page.screenshot({ path: '/home/isomux/earning/x-profile-now.png' });
  await ctx.close();
})().catch(e=>{console.log('ERR',e.message);process.exit(1);});
