// dev.to signup via X (Twitter) OAuth. Requires the X account from identities/x.json.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const x = JSON.parse(fs.readFileSync('/home/isomux/identities/x.json', 'utf8'));
const handle = x.handle.replace(/^@/, '');
const totp = execFileSync('python3', ['/home/isomux/bin/totp.py', '--secret', x.totp_secret.trim()]).toString().trim();

const log = (...a) => console.log(new Date().toISOString(), ...a);

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-devto', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('https://dev.to/enter?state=new-user', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}),
    page.click('text=Sign up with Twitter (X)'),
  ]);
  await page.waitForTimeout(4000);
  log('URL1', page.url());
  await page.screenshot({ path: '/home/isomux/earning/devto-x1.png', fullPage: true });
  fs.writeFileSync('/tmp/devto-x-state.txt', page.url());

  const inputs = await page.evaluate(() => [...document.querySelectorAll('input')].map(e => ({ n: e.name, t: e.type, ph: e.placeholder, id: e.id })));
  log('INPUTS', JSON.stringify(inputs));

  // X login step 1: username
  const userField = await page.$('input[name="text"], input[autocomplete="username"], input[name="username_or_email"]');
  if (userField) {
    log('filling username');
    await userField.fill(handle);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(5000);
    log('URL2', page.url());
    await page.screenshot({ path: '/home/isomux/earning/devto-x2.png', fullPage: true });
    const pw = await page.$('input[name="password"]');
    if (pw) {
      log('filling password');
      await pw.fill(x.password);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(6000);
      log('URL3', page.url());
      await page.screenshot({ path: '/home/isomux/earning/devto-x3.png', fullPage: true });
      // 2FA
      const codeField = await page.$('input[data-testid="ocfEnterTextTextInput"], input[name="text"]');
      const bodyTxt = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
      if (/verification code|authentication code|Enter the code/i.test(bodyTxt) || page.url().includes('challenge')) {
        const t2 = execFileSync('python3', ['/home/isomux/bin/totp.py', '--secret', x.totp_secret.trim()]).toString().trim();
        log('TOTP step', bodyTxt.slice(0, 120));
        if (codeField) { await codeField.fill(t2); await page.keyboard.press('Enter'); await page.waitForTimeout(6000); }
      }
      log('URL4', page.url());
      await page.screenshot({ path: '/home/isomux/earning/devto-x4.png', fullPage: true });
    } else {
      log('NO PASSWORD FIELD', (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 300));
    }
  }
  // Authorize app if present
  const body = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
  log('BODY', body.slice(0, 500));
  const authorize = await page.$('input[value*="Authorize"], button:has-text("Authorize")');
  if (authorize) {
    log('clicking authorize');
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}),
      authorize.click(),
    ]);
    await page.waitForTimeout(6000);
  }
  log('FINAL_URL', page.url());
  log('FINAL_TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 400));
  await page.screenshot({ path: '/home/isomux/earning/devto-x5.png', fullPage: true });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
