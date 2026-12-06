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
  await page.goto('https://dev.to/enter?state=new-user', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  await page.click('text=Sign up with Email');
  await page.waitForTimeout(2500);
  console.log('URL2', page.url());
  await page.screenshot({ path: '/home/isomux/earning/devto-2.png', fullPage: true });
  const info = await page.evaluate(() => ({
    inputs: [...document.querySelectorAll('input,select,textarea')].map(e => ({ n: e.name, id: e.id, t: e.type, ph: e.placeholder })),
    buttons: [...document.querySelectorAll('button')].map(b => (b.textContent || '').trim().slice(0, 40)),
    captcha: [...document.querySelectorAll('iframe')].map(f => f.src).filter(s => /captcha|arkose|hcaptcha|turnstile|recaptcha/i.test(s)),
    text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 600),
  }));
  console.log('INFO2', JSON.stringify(info));
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
