// Cloudflare account via Google OAuth (the gmail rail): Continue with Google ->
// Google login (email+password+TOTP) -> consent -> CF dashboard. Bypasses the
// signup Turnstile. Driver pattern; stops at the dashboard.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const CMD = '/home/isomux/li-solve-cmd.json';
const LIVE = '/home/isomux/identity-shots/cf-live.png';
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
fs.writeFileSync(CMD, JSON.stringify({}));

(async () => {
  const d = JSON.parse(fs.readFileSync('/home/isomux/identities/gmail.json', 'utf8'));
  const totp = fs.readFileSync('/home/isomux/.totp-gmail', 'utf8').trim();
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-cf', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox','--lang=en-US','--start-maximized','--no-first-run','--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);
  const body = () => p.evaluate(() => document.body.innerText).catch(() => '');
  const shot = () => p.screenshot({ path: LIVE }).catch(() => {});
  try {
    await p.goto('https://dash.cloudflare.com/sign-up', { waitUntil: 'domcontentloaded', timeout: 60000 });
    let n = 0;
    for (let i = 0; i < 30; i++) { n = await p.locator('input:visible').count(); if (n >= 2) break; await p.waitForTimeout(2000); log('wait form', i+1, n); }
    const gbtn = p.locator('button:has-text("Continue with Google")').first();
    log('GOOGLE-BTN', (await gbtn.count()) ? 'present' : 'absent');
    if (!await gbtn.count()) { log('NO-GOOGLE-BTN', (await body()).slice(0, 200)); await shot(); return; }
    await gbtn.click({ timeout: 10000 });
    log('CLICKED Continue with Google');
    await p.waitForTimeout(8000);
    // Google chooser/login
    for (let step = 0; step < 10; step++) {
      const url = p.url();
      const txt = await body();
      log('G-STEP', step, url.slice(0, 80), txt.slice(0, 120).replace(/\n+/g, ' | '));
      if (!url.includes('accounts.google.com')) { log('LEFT-GOOGLE'); break; }
      if (/Email or phone/i.test(txt)) {
        try {
          const em = p.waitForSelector('input[type=email]', { timeout: 12000, state: 'visible' });
          await em.then(async h => { await h.fill(d.email); await p.keyboard.press('Enter'); });
          log('email filled');
          await p.waitForTimeout(6000); continue;
        } catch (e) { log('email-wait err', e.message.slice(0, 40)); }
      }
      if (/password/i.test(txt)) {
        try {
          const pw = p.waitForSelector('input[type=password]', { timeout: 12000, state: 'visible' });
          await pw.then(async h => { await h.fill(d.password); await p.keyboard.press('Enter'); });
          log('password filled');
          await p.waitForTimeout(6000); continue;
        } catch (e) { log('pw-wait err', e.message.slice(0, 40)); }
      }
      if (/[2-]step verification|enter the code|get a verification code|security code/i.test(txt)) {
        try {
          const t = p.waitForSelector('input[type=tel], input[name*=pin i], input[id*=totp]', { timeout: 12000, state: 'visible' });
          await t.then(async h => { await h.fill(totp); await p.keyboard.press('Enter'); });
          log('totp filled');
          await p.waitForTimeout(8000); continue;
        } catch (e) { log('totp-wait err', e.message.slice(0, 40)); }
      }
      // choose-account and consent pages
      if (/choose an account/i.test(txt)) {
        const acc = p.locator(`div[data-identifier="${d.email}"], div:has-text("${d.email}")`).first();
        if (await acc.count()) { await acc.click({ timeout: 6000 }).catch(() => {}); await p.waitForTimeout(5000); continue; }
      }
      if (/continue to cloudflare/i.test(txt)) {
        const cont = p.locator('button:has-text("Continue"), span:has-text("Continue")').first();
        if (await cont.count()) { await cont.click({ timeout: 6000 }).catch(() => {}); await p.waitForTimeout(6000); continue; }
      }
      await p.waitForTimeout(4000);
    }
    log('FINAL', p.url().slice(0, 100), (await body()).slice(0, 300).replace(/\n+/g, ' | '));
    await shot();
  } catch (e) { log('ERR', e.message.slice(0, 130)); await shot(); }
  finally { await ctx.close().catch(() => {}); log('DONE'); }
})();
