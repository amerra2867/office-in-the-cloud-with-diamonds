// Create/verify a dev.to account for the AgenC Taskmarket bounty.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const crypto = require('crypto');
const fs = require('fs');
const EMAIL = '<mailbox>@proton.me';
const USER = 'rowanhexen';
const PASS = 'Rh-' + crypto.randomBytes(10).toString('hex') + '-9x';

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-devto', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('https://dev.to/enter?state=new-user', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: '/home/isomux/earning/devto-1.png', fullPage: true });
  console.log('URL', page.url());
  const info = await page.evaluate(() => ({
    inputs: [...document.querySelectorAll('input,select,textarea')].map(e => ({ n: e.name, id: e.id, t: e.type, ph: e.placeholder })),
    buttons: [...document.querySelectorAll('button')].map(b => (b.textContent || '').trim().slice(0, 40)),
    captcha: [...document.querySelectorAll('iframe')].map(f => f.src).filter(s => /captcha|arkose|hcaptcha|turnstile|recaptcha/i.test(s)),
    text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 500),
  }));
  console.log('INFO', JSON.stringify(info));
  fs.writeFileSync('/tmp/devto-creds2.json', JSON.stringify({ email: EMAIL, user: USER, pass: PASS }, null, 1), { mode: 0o600 });
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
