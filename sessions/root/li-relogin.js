const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: { width: 1280, height: 900 }, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check', '--disable-blink-features=AutomationControlled'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    await p.screenshot({ path: '/tmp/li-relogin-1.png' });
    await p.locator('input[type=email]:visible').first().fill('DarioPaul564@hotmail.com');
    await p.locator('input[type=password]:visible').first().fill('Kmt8C5tDsF');
    await p.locator('input[type=password]:visible').first().press('Enter');
    log('submit');
    await p.waitForTimeout(15000);
    log('URL', p.url());
    const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g,' | ');
    log('TEXT', txt.slice(0, 900));
    await p.screenshot({ path: '/tmp/li-relogin-2.png' });
    const c = await ctx.cookies('https://www.linkedin.com');
    log('HAS_LI_AT', c.some(x => x.name === 'li_at'));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
