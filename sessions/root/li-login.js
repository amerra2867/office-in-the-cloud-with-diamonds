const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-linkedin-bought', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(3000);
    log('LOGIN_PAGE', p.url(), await p.title());
    await p.fill('#username', 'DarioPaul564@hotmail.com');
    await p.fill('#password', 'Kmt8C5tDsF');
    await p.click('button[type=submit]');
    await p.waitForTimeout(12000);
    log('AFTER_URL', p.url());
    log('AFTER_TITLE', await p.title());
    const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ');
    log('AFTER_TEXT', txt.slice(0, 800));
    const challenge = /security check|captcha|verification|verify|unusual activity|temporarily restricted|additional info|confirm your identity|pin/i.test(txt);
    log('CHALLENGE', challenge);
    log('FEED', /feed/i.test(p.url()));
    await p.screenshot({ path: '/tmp/li-login-result.png', fullPage: false });
    const c = await ctx.cookies('https://www.linkedin.com');
    log('COOKIES', c.map(x => x.name).join(','));
    log('HAS_LI_AT', c.some(x => x.name === 'li_at'));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
})();
