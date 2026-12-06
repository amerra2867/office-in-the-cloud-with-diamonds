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
  await page.waitForTimeout(2500);
  await page.fill('#user_name', 'Rowan Hexen');
  await page.fill('#user_username', creds.user);
  await page.fill('#user_email', creds.email);
  await page.fill('#user_password', creds.pass);
  await page.fill('#user_password_confirmation', creds.pass);
  let tok = '';
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(1500);
    tok = await page.evaluate(() => document.querySelector('[name="cf-turnstile-response"]')?.value || '');
    if (tok) break;
  }
  console.log('TURNSTILE_LEN', tok.length);
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.waitForTimeout(10000);
  console.log('URL', page.url());
  console.log('TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 700));
  await page.screenshot({ path: '/home/isomux/earning/devto-5.png', fullPage: true });
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
