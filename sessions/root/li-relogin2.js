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
    await p.waitForTimeout(5000);
    const card = p.locator('button:has-text("LinkedIn User"), [role="button"]:has-text("D****"), a:has-text("LinkedIn User")').first();
    log('card_count', await card.count());
    if (await card.count()) { await card.click(); log('clicked card'); }
    else { await p.locator('.signin-card, [data-test-id="signin-card"]').first().click().catch(()=>{}); log('clicked fallback'); }
    await p.waitForTimeout(12000);
    log('URL1', p.url());
    let txt = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g,' | ');
    log('TEXT1', txt.slice(0, 800));
    await p.screenshot({ path: '/tmp/li-relogin-3.png' });
    if (/signin|login/i.test(p.url())) {
      // maybe a password prompt
      const pw = p.locator('input[type=password]:visible').first();
      if (await pw.count()) { await pw.fill('Kmt8C5tDsF'); await pw.press('Enter'); log('pw submitted'); await p.waitForTimeout(12000); }
    }
    log('URL2', p.url());
    txt = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g,' | ');
    log('TEXT2', txt.slice(0, 800));
    await p.screenshot({ path: '/tmp/li-relogin-4.png' });
    const c = await ctx.cookies('https://www.linkedin.com');
    log('HAS_LI_AT', c.some(x => x.name === 'li_at'));
    // if logged in, load feed
    if (!/login|authwall/.test(p.url())) {
      await p.goto('https://www.linkedin.com/feed/', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
      await p.waitForTimeout(8000);
      log('FEED', p.url(), (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,200));
      await p.screenshot({ path: '/tmp/li-relogin-feed.png' });
    }
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
