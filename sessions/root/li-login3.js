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
  p.on('response', r => { if (/login|checkpoint|uas|auth/i.test(r.url())) log('RESP', r.status(), r.url().slice(0,120)); });
  try {
    await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(3500);
    const email = p.locator('input[type=email]:visible').first();
    const pass = p.locator('input[type=password]:visible').first();
    await email.fill('DarioPaul564@hotmail.com');
    await pass.fill('Kmt8C5tDsF');
    await pass.press('Enter');
    log('enter pressed');
    await p.waitForTimeout(15000);
    log('URL', p.url());
    log('TITLE', await p.title());
    const err = await p.evaluate(() => {
      const el=[...document.querySelectorAll('[role=alert], .form__label--error, .artdeco-inline-feedback__message')].map(e=>e.innerText).join(' / ');
      return el;
    });
    log('ERRORS', err);
    const txt=(await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ');
    log('TEXT', txt.slice(0,700));
    await p.screenshot({ path: '/tmp/li-login3.png' });
    const c=await ctx.cookies('https://www.linkedin.com');
    log('HAS_LI_AT', c.some(x=>x.name==='li_at'));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
})();
