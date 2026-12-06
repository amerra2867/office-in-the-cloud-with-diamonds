// agensi_signup.js — create the Agensi account with the durable Proton address.
// Prints JSON. Stops at any captcha instead of trying to solve it (that would be new spend).
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');

const CRED = '/home/isomux/identities/agensi.json';
const EMAIL = '<mailbox>@proton.me';
const NAME = 'Rowan Hexen';

function newPassword() {
  const abc = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = n => Array.from({ length: n }, () => abc[Math.floor(Math.random() * abc.length)]).join('');
  return pick(18) + '-Ag9x';
}

(async () => {
  let cred = null;
  try { cred = JSON.parse(fs.readFileSync(CRED, 'utf8')); } catch (e) {}
  if (!cred) {
    cred = { service: 'agensi', email: EMAIL, display_name: NAME, password: newPassword(), created: new Date().toISOString() };
    fs.writeFileSync(CRED, JSON.stringify(cred, null, 1), { mode: 0o600 });
  }

  const ctx = await chromium.launchPersistentContext('/home/isomux/.agensi-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(30000);
  const out = { ok: false };
  try {
    await page.goto('https://www.agensi.io/auth', { waitUntil: 'networkidle', timeout: 60000 });
    await page.getByText('Sign up', { exact: false }).last().click();
    await page.waitForTimeout(1500);
    const box = await page.locator('input[type=email]').first();
    await box.fill(cred.email);
    await page.locator('input[type=password]').first().fill(cred.password);
    const nameInput = page.locator('input[type=text]').first();
    if (await nameInput.count()) await nameInput.fill(cred.display_name);
    out.captcha = await page.evaluate(() => !!document.querySelector('iframe[src*="turnstile"], iframe[src*="recaptcha"], iframe[src*="hcaptcha"]'));
    if (out.captcha) { out.ok = false; out.blocked = 'captcha-present'; }
    await page.getByRole('button', { name: /create account/i }).click();
    await page.waitForTimeout(6000);
    out.url = page.url();
    out.text = (await page.evaluate(() => document.body.innerText)).slice(0, 1200);
    out.ok = !/\/auth/.test(out.url);
  } catch (e) {
    out.error = e.message.slice(0, 300);
  }
  await page.screenshot({ path: '/home/isomux/agensi-signup-after.png', fullPage: true }).catch(() => {});
  console.log(JSON.stringify(out));
  await ctx.close();
})();
