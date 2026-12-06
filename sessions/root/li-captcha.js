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
    await p.waitForTimeout(6000);
    // find recaptcha anchor iframe
    const frames = p.frames().map(f => f.url()).filter(Boolean);
    log('FRAMES', JSON.stringify(frames.map(u => u.slice(0, 90))));
    const fr = p.frameLocator('iframe[title*="reCAPTCHA"], iframe[src*="recaptcha"]').first();
    const cb = fr.locator('#recaptcha-anchor');
    log('anchor_count', await cb.count());
    if (await cb.count()) {
      await cb.click({ timeout: 15000 }).catch(e => log('clickerr', e.message.slice(0,80)));
      log('clicked anchor');
    }
    await p.waitForTimeout(8000);
    await p.screenshot({ path: '/tmp/li-captcha-1.png' });
    const bf = p.frames().find(f => /bframe/.test(f.url()));
    if (bf) {
      const t = (await bf.evaluate(() => document.body.innerText).catch(()=>'')).replace(/\n+/g,' | ');
      log('BFRAME', t.slice(0, 400));
    }
    log('URL', p.url());
    const c = await ctx.cookies('https://www.linkedin.com');
    log('HAS_LI_AT', c.some(x => x.name === 'li_at'));
    log('BODY', (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,400));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
