// Create a dev.to account with the server's Chrome, then report what happened.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const crypto = require('crypto');

const EMAIL = '<office-client-mailbox>@euploading.com';
const USER = 'verifiedbriefs';
const PASS = 'Vb-' + crypto.randomBytes(12).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 14) + '-9x';

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const ctx = browser.contexts()[0] || await browser.newContext();
  const page = await ctx.newPage();
  await page.goto('https://dev.to/users/sign_up', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: '/tmp/signup2.png', fullPage: true });

  const fields = await page.evaluate(() => [...document.querySelectorAll('input,select,textarea,button')]
    .map(e => ({ tag: e.tagName.toLowerCase(), name: e.getAttribute('name'), id: e.id,
                 type: e.getAttribute('type'), text: (e.textContent||'').trim().slice(0,30) }))
    .filter(e => e.name || e.tag === 'button'));
  const caps = await page.evaluate(() => [...document.querySelectorAll('iframe')]
    .map(f => f.src).filter(s => /captcha|arkose|hcaptcha|recaptcha/i.test(s)));
  console.log('FIELDS', JSON.stringify(fields));
  console.log('CAPTCHA_IFRAMES', JSON.stringify(caps));

  // fill if the expected fields exist
  const fill = async (sel, val) => { if (await page.$(sel)) { await page.fill(sel, val); return true; } return false; };
  const got = {
    email: await fill('#user_email', EMAIL),
    user: await fill('#user_username', USER) || await fill('#user_name', USER),
    pw: await fill('#user_password', PASS),
    pw2: await fill('#user_password_confirmation', PASS),
  };
  console.log('FILLED', JSON.stringify(got));
  fs.writeFileSync('/tmp/devto-creds.json', JSON.stringify({ email: EMAIL, user: USER, pass: PASS }, null, 1), { mode: 0o600 });

  if (got.email && got.pw) {
    const btn = await page.$('button[type=submit], input[type=submit], #submit-button');
    if (btn) { await btn.click(); } else { await page.press('#user_password', 'Enter'); }
    await page.waitForTimeout(6000);
    await page.screenshot({ path: '/tmp/signup3.png', fullPage: true });
    console.log('AFTER_URL', page.url());
    const txt = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 400);
    console.log('AFTER_TEXT', txt);
  }
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
