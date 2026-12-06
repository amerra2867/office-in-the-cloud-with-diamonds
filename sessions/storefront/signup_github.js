// Attempt a GitHub account with the server's Chrome. Report exactly where it stops.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const crypto = require('crypto');

const EMAIL = '<office-client-mailbox>@euploading.com';
const USER = 'verifiedbriefs';
const PASS = 'Vb' + crypto.randomBytes(9).toString('hex') + '!9xQ';

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const ctx = browser.contexts()[0] || await browser.newContext();
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);

  await page.goto('https://github.com/signup', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: '/tmp/gh1.png', fullPage: false });

  const probe = async (label) => {
    const info = await page.evaluate(() => ({
      url: location.href,
      inputs: [...document.querySelectorAll('input')].map(i => i.name || i.id || i.type).slice(0, 12),
      iframes: [...document.querySelectorAll('iframe')].map(f => f.src).filter(s => /captcha|arkose|hcaptcha/i.test(s)),
      text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 200),
    }));
    console.log(label, JSON.stringify(info).slice(0, 700));
  };
  await probe('STEP1');

  const set = async (sel, v) => { const el = await page.$(sel); if (el) { await el.fill(v); return true; } return false; };
  const filled = {
    email: await set('#email', EMAIL),
    pw: await set('#password', PASS),
    login: await set('#login', USER),
  };
  console.log('FILLED', JSON.stringify(filled));
  fs.writeFileSync('/tmp/gh-creds.json', JSON.stringify({ email: EMAIL, user: USER, pass: PASS }), { mode: 0o600 });
  await page.screenshot({ path: '/tmp/gh2.png', fullPage: false });
  await probe('STEP2');
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
