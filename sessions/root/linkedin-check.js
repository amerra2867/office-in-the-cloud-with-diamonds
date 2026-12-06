// Check whether .linkedin-profile holds a live LinkedIn session.
// Headful on :99, residential proxy, no UA override (per office browser rules).
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false,
    channel: 'chrome',
    viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    await p.goto('https://www.linkedin.com/feed/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    console.log('URL', p.url());
    const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n{2,}/g, ' | ').slice(0, 500);
    console.log('TEXT', txt);
    console.log('TITLE', await p.title());
    await p.screenshot({ path: '/tmp/li-feed.png' });
    const c = await ctx.cookies('https://www.linkedin.com');
    console.log('COOKIES', c.map(x => x.name).join(','));
    console.log('HAS_LI_AT', c.some(x => x.name === 'li_at'));
  } catch (e) {
    console.log('ERR', e.message);
  }
  await ctx.close();
})();
