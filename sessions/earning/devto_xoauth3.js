const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const x = JSON.parse(fs.readFileSync('/home/isomux/identities/x.json', 'utf8'));
const handle = x.handle.replace(/^@/, '');
const log = (...a) => console.log(new Date().toISOString(), ...a);
const totp = () => execFileSync('python3', ['/home/isomux/bin/totp.py', '--secret', x.totp_secret.trim()]).toString().trim();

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
  await page.waitForTimeout(3000);
  log('URL', page.url());
  // Continue with Sign In (already on login form)
  const signIn = await page.$('input[type=submit]:not([id=cancel])');
  if (signIn && !page.url().includes('/i/jf/onboarding')) {
    await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}), signIn.click()]);
    await page.waitForTimeout(4000);
  }
  log('URL2', page.url());
  // username step
  let body = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
  log('BODY2', body.slice(0, 200));
  const textInput = await page.$('input[autocomplete="username"], input[name="text"], input[type="text"]');
  if (textInput) {
    await textInput.fill(handle);
    const next = await page.$('button[role=button], div[role=button]');
    // use Enter which works on this flow
    await page.keyboard.press('Enter');
    await page.waitForTimeout(5000);
    log('URL3', page.url());
    await page.screenshot({ path: '/home/isomux/earning/devto-x7.png', fullPage: true });
    body = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
    log('BODY3', body.slice(0, 200));
    if (/couldn.t find|not found|Something went wrong/i.test(body)) { log('USERNAME_REJECTED'); }
    const pw = await page.$('input[name="password"], input[type="password"]');
    if (pw) {
      await pw.fill(x.password);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(6000);
      log('URL4', page.url());
      await page.screenshot({ path: '/home/isomux/earning/devto-x8.png', fullPage: true });
      body = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
      log('BODY4', body.slice(0, 250));
      // TOTP
      const code = await page.$('input[data-testid="ocfEnterTextTextInput"], input[name="text"], input[type="text"]');
      if (code && /code|verify|verification/i.test(body)) {
        log('entering totp');
        await code.fill(totp());
        await page.keyboard.press('Enter');
        await page.waitForTimeout(6000);
        log('URL5', page.url());
      }
    } else {
      log('NO_PW', body.slice(0, 200));
    }
  }
  await page.waitForTimeout(3000);
  body = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
  log('BODY5', body.slice(0, 400));
  log('URL6', page.url());
  await page.screenshot({ path: '/home/isomux/earning/devto-x9.png', fullPage: true });
  // authorize if prompted
  const btn = await page.$('input[type=submit]:not([id=cancel]), button:has-text("Authorize")');
  if (btn && /Authorize/i.test(body)) {
    log('authorizing');
    await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}), btn.click()]);
    await page.waitForTimeout(6000);
  }
  log('FINAL_URL', page.url());
  log('FINAL_TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 500));
  await page.screenshot({ path: '/home/isomux/earning/devto-x10.png', fullPage: true });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
