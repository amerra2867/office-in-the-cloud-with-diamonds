const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const creds = JSON.parse(fs.readFileSync('/tmp/devto-creds2.json', 'utf8'));
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-devto', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('https://dev.to/users/sign_up?state=email_signup', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3500);
  await page.fill('#user_name', 'Rowan Hexen');
  await page.fill('#user_username', creds.user);
  await page.fill('#user_email', creds.email);
  await page.fill('#user_password', creds.pass);
  await page.fill('#user_password_confirmation', creds.pass);
  await page.waitForTimeout(4000); // let turnstile settle
  await page.screenshot({ path: '/home/isomux/earning/devto-3.png', fullPage: true });
  const ts = await page.evaluate(() => document.querySelector('[name="cf-turnstile-response"]')?.value || '');
  console.log('TURNSTILE_LEN', ts.length);
  await page.click('input[type=submit], button[type=submit]').catch(async () => { await page.press('#user_password_confirmation', 'Enter'); });
  await page.waitForTimeout(8000);
  console.log('URL3', page.url());
  console.log('TEXT3', (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 800));
  await page.screenshot({ path: '/home/isomux/earning/devto-4.png', fullPage: true });
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
