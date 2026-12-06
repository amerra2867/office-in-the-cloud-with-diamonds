// Reach the Proton account from the office: log in, report what the page says.
// Session lives in a private profile dir so a later poller can reuse it.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');

const PROFILE = '/home/isomux/.proton-profile';
const env = fs.readFileSync('/home/isomux/.proton.env', 'utf8');
const user = env.match(/PROTON_USER=(.*)/)[1].trim();
const pass = env.match(/PROTON_PASS=(.*)/)[1].trim();

(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1280, height: 900 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(25000);
  await page.goto('https://account.proton.me/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: '/tmp/proton1.png' });

  const state = async (tag) => {
    const s = await page.evaluate(() => ({
      url: location.href,
      inputs: [...document.querySelectorAll('input')].map(i => i.id || i.name || i.type).slice(0, 8),
      text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 200),
    }));
    console.log(tag, JSON.stringify(s));
    await page.screenshot({ path: `/tmp/proton-${tag}.png` });
  };
  await state('step1');

  const fill = async (sel, v) => { const el = await page.$(sel); if (el) { await el.fill(v); return true; } return false; };
  const gotU = await fill('#username', user) || await fill('input[name=username]', user) || await fill('input[type=email]', user);
  console.log('filled username:', gotU);
  if (gotU) {
    const btn = await page.$('button[type=submit]');
    if (btn) await btn.click();
    await page.waitForTimeout(4000);
    await state('step2');
    const gotP = await fill('#password', pass) || await fill('input[name=password]', pass) || await fill('input[type=password]', pass);
    console.log('filled password:', gotP);
    if (gotP) {
      const b2 = await page.$('button[type=submit]');
      if (b2) await b2.click();
      await page.waitForTimeout(9000);
      await state('step3');
    }
  }
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
