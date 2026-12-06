// x_proxy_signup.js — drive X's signup through the NodeMaven residential proxy, headful.
// Step-wise: it fills what it can, screenshots every stage, and stops at anything it does not know.
//   node x_proxy_signup.js [--email=...] [--stage=N]
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const nm = require('/home/isomux/identities/nodemaven.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const arg = (n, d = null) => { const h = process.argv.find((a) => a.startsWith('--' + n + '=')); return h ? h.slice(n.length + 3) : d; };

(async () => {
  const email = arg('email', '<mailbox>@proton.me');
  const proxy = {
    server: 'http://' + nm.host + ':8080',
    username: nm.username,
    password: nm.password,
  };
  const ctx = await chromium.launchPersistentContext('/home/isomux/.x-proxy-profile', {
    headless: false,
    executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized', '--lang=en-US'],
    viewport: null,
    proxy,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);

  // proof the proxy is carrying the session
  await page.goto('https://api.ipify.org', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  console.log('EGRESS', (await page.evaluate(() => document.body.innerText || '')).trim());

  await page.goto('https://x.com/i/flow/signup', { waitUntil: 'domcontentloaded' });
  await sleep(8000);
  await page.screenshot({ path: '/tmp/xp-1.png' });
  console.log('URL1', page.url());
  console.log('TEXT1', (await page.evaluate(() => document.body.innerText || '')).replace(/\n{2,}/g, '\n').slice(0, 600));

  const field = page.locator('#jf-input-username_or_email, input[name="username_or_email"], input[autocomplete="email"], input[type=email]').first();
  if (await field.count()) {
    await field.click().catch(() => {});
    await page.keyboard.type(email, { delay: 30 });
    await sleep(800);
    const next = page.getByRole('button', { name: /^next$/i }).first();
    if (await next.count()) await next.click().catch(() => {});
    else await page.keyboard.press('Enter');
    await sleep(9000);
  }
  await page.screenshot({ path: '/tmp/xp-2.png' });
  console.log('URL2', page.url());
  console.log('TEXT2', (await page.evaluate(() => document.body.innerText || '')).replace(/\n{2,}/g, '\n').slice(0, 800));
  await ctx.close();
})();
