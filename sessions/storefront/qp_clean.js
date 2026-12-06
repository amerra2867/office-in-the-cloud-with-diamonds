// qp_clean.js — fresh browser profile, no cookies: is the captcha even required?
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const dir = process.argv[2] || '/home/isomux/.qp-profile2';
  const ctx = await chromium.launchPersistentContext(dir, {
    headless: false, executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);
  page.on('response', async (r) => {
    if (r.url().includes('/captcha')) {
      try { console.log('CAP', r.status(), r.url().split('/api/v1/auth/')[1], (await r.text()).slice(0, 220)); } catch (e) {}
    }
  });
  await page.goto('https://app.quantumproxies.io/register', { waitUntil: 'domcontentloaded' });
  await sleep(7000);
  const has = await page.getByText('Slide the piece into the gap', { exact: false }).count();
  const txt = (await page.evaluate(() => document.body.innerText || '')).slice(0, 300).replace(/\n+/g, ' | ');
  console.log('PUZZLE PRESENT', has);
  console.log('PAGE', txt);
  await page.screenshot({ path: '/tmp/qp-clean.png' });
  await ctx.close();
})();
