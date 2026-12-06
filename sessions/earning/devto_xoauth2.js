const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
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
  await page.waitForTimeout(3000);
  log('URL', page.url());
  const forms = await page.evaluate(() => [...document.querySelectorAll('form')].map(f => ({ action: f.action, inputs: [...f.querySelectorAll('input')].map(i => ({ n: i.name, t: i.type, v: i.value })) })));
  log('FORMS', JSON.stringify(forms).slice(0, 800));
  // submit the authorize form
  const btn = await page.$('input[type=submit]:not([id=cancel])');
  if (btn) {
    log('submitting authorize');
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}),
      btn.click(),
    ]);
  } else {
    await page.evaluate(() => { const f = document.querySelector('form.oauth_form, form'); if (f) f.submit(); });
  }
  await page.waitForTimeout(8000);
  log('FINAL_URL', page.url());
  log('FINAL_TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 600));
  await page.screenshot({ path: '/home/isomux/earning/devto-x6.png', fullPage: true });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
