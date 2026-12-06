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
    await p.waitForTimeout(4000);
    const email = p.locator('input[type=email]:visible').first();
    const pass = p.locator('input[type=password]:visible').first();
    await email.click(); await email.type('DarioPaul564@hotmail.com', { delay: 40 });
    await pass.click(); await pass.type('Kmt8C5tDsF', { delay: 40 });
    log('filled');
    await p.locator('button[type=submit]:visible, button:has-text("Sign in"):visible').first().click();
    await p.waitForTimeout(14000);
    log('AFTER_URL', p.url());
    log('AFTER_TITLE', await p.title());
    const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ');
    log('AFTER_TEXT', txt.slice(0, 900));
    log('CHALLENGE', /security check|captcha|verification|verify your|unusual activity|temporarily restricted|confirm your identity|enter the code|pin/i.test(txt));
    log('FEED', /\/feed/.test(p.url()));
    await p.screenshot({ path: '/tmp/li-login-result.png' });
    const c = await ctx.cookies('https://www.linkedin.com');
    log('HAS_LI_AT', c.some(x => x.name === 'li_at'));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
})();
