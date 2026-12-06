const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

(async () => {
  // One-launch re-login experiment for LinkedIn order #379835 (issue of record:
  // identities/linkedin-bought.json). Single launch, no relaunch cycles, no
  // edits beyond the login itself. Credentials read at runtime, never printed.
  const cred = JSON.parse(fs.readFileSync('/home/isomux/identities/linkedin-bought.json', 'utf8'));
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8899' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized', '--no-first-run',
           '--no-default-browser-check', '--disable-blink-features=AutomationControlled'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);
  const shot = (n) => p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-li-relogin-' + n + '.png' }).catch(e => log('shotfail', e.message.slice(0, 50)));
  try {
    // 1. Exit-IP proof from inside the context (must be residential, not the box's own)
    await p.goto('https://api.ipify.org?format=json', { waitUntil: 'domcontentloaded', timeout: 30000 });
    log('EXIT', (await p.evaluate(() => document.body.innerText).catch(() => 'unreadable')).slice(0, 60));
    // 2. Already logged in?
    await p.goto('https://www.linkedin.com/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(4000);
    let url = p.url();
    let body = await p.evaluate(() => document.body.innerText).catch(() => '');
    log('LAND', url, body.slice(0, 120).replace(/\n+/g, ' | '));
    if (!/login|checkpoint|authwall/i.test(url) && /feed|Start a post/i.test(body)) {
      log('RESULT', 'ALREADY_LOGGED_IN');
      await shot('already-in');
      return;
    }
    // 3. Login flow — single pass
    await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(3000);
    const fr = p.frameLocator('iframe[title*="reCAPTCHA"], iframe[src*="recaptcha"]').first();
    if (await fr.locator('#recaptcha-anchor').count()) {
      await fr.locator('#recaptcha-anchor').click({ timeout: 10000 }).catch(e => log('anchor-err', e.message.slice(0, 60)));
      await p.waitForTimeout(9000); // let it solve itself (worked 04:17Z)
    }
    await p.fill('#session_key', cred.login_email);
    await p.fill('#session_password', cred.password);
    await p.click('button[type=submit]');
    log('SUBMITTED');
    // 4. Classify the outcome — one pass, no retries
    for (const ms of [4000, 6000, 8000]) {
      await p.waitForTimeout(ms);
      url = p.url();
      body = await p.evaluate(() => document.body.innerText).catch(() => '');
      log('POST', url, body.slice(0, 140).replace(/\n+/g, ' | '));
      if (!/checkpoint|authwall/i.test(url) && (/\/feed/i.test(url) || /Start a post/i.test(body))) {
        log('RESULT', 'LOGGED_IN');
        await shot('feed');
        return;
      }
      if (/checkpoint|challenge|security|phone|verify/i.test(body) || /checkpoint/i.test(url)) {
        log('RESULT', 'GATE', body.slice(0, 220).replace(/\n+/g, ' | '));
        await shot('gate');
        return;
      }
    }
    log('RESULT', 'UNCLASSIFIED');
    await shot('unclassified');
  } catch (e) {
    log('ERR', e.message.slice(0, 140));
    await shot('error').catch(() => {});
  } finally {
    await ctx.close().catch(() => {});
    log('DONE');
  }
})();
