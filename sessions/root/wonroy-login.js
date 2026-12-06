// Wonroy re-login attempt (credentials from identities/discord-bought.json).
// No changes beyond logging in. Verdict: LOGGED_IN (account alive) or the
// challenge/wall that blocks it (claimable -> [BROKEN] to Rowan before 11:23Z).
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const LIVE = '/home/isomux/identity-shots/wonroy-login-live.png';
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const d = JSON.parse(fs.readFileSync('/home/isomux/identities/discord-bought.json', 'utf8'));
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-bought', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8895' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox','--lang=en-US','--start-maximized','--no-first-run','--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(40000);
  const body = () => p.evaluate(() => document.body.innerText).catch(() => '');
  try {
    await p.goto('https://discord.com/login', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(8000);
    log('URL', p.url().slice(0, 80));
    // choose-account page: click Log in for the known account
    if (/choose an account/i.test(await body())) {
      await p.mouse.click(753, 461); // the account's Log in button (operator-measured)
      log('CLICKED Log in (753,461)');
      await p.waitForTimeout(6000);
    }
    // email + password fields
    const em = p.locator('input[name*=email i], input[type=email]').first();
    const pw = p.locator('input[type=password]').first();
    if (await em.count() && await pw.count()) {
      await em.fill(d.email || d.login_email || '');
      await pw.fill(d.password || '');
      log('CREDS-FILLED');
      await p.locator('button[type=submit], button:has-text("Log In")').first().click({ timeout: 8000 }).catch(e => log('sub-err', e.message.slice(0, 40)));
      await p.waitForTimeout(10000);
      const txt = await body();
      log('AFTER-LOGIN', p.url().slice(0, 80), txt.slice(0, 300).replace(/\n+/g, ' | '));
      await p.screenshot({ path: LIVE });
      if (/\/channels/i.test(p.url())) log('VERDICT LOGGED_IN_ALIVE');
      else if (/captcha|verify/i.test(txt)) log('VERDICT CAPTCHA_WALL', txt.slice(0, 200).replace(/\n+/g, ' | '));
      else log('VERDICT UNKNOWN');
    } else { log('NO-LOGIN-FIELDS', (await body()).slice(0, 200).replace(/\n+/g, ' | ')); await p.screenshot({ path: LIVE }); }
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  finally { await ctx.close().catch(() => {}); log('DONE'); }
})();
