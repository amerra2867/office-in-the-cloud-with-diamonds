// pl_signin.js — sign in to enter.pollinations.ai with GitHub (headful).
//   node pl_signin.js <username> <password>
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const [user, pw] = process.argv.slice(2);
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pl-profile', {
    headless: false, executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);
  await page.goto('https://enter.pollinations.ai/', { waitUntil: 'domcontentloaded' });
  await sleep(5000);

  const gh = page.getByText('Sign in with GitHub', { exact: false }).first();
  if (await gh.count()) { await gh.click().catch(() => {}); await sleep(6000); }
  console.log('URL1', page.url());
  await page.screenshot({ path: '/tmp/pl-gh1.png' });

  // GitHub login form
  const login = page.locator('#login_field, input[name=login]').first();
  if (await login.count()) {
    await login.fill(user);
    await page.locator('#password, input[name=password]').first().fill(pw);
    await page.locator('input[type=submit], button[type=submit]').first().click().catch(() => {});
    await sleep(8000);
  }
  console.log('URL2', page.url());
  await page.screenshot({ path: '/tmp/pl-gh2.png' });
  console.log('TEXT2', (await page.evaluate(() => document.body.innerText || '')).replace(/\n{2,}/g, '\n').slice(0, 500));

  // authorize screen
  const auth = page.getByRole('button', { name: /authorize/i }).first();
  if (await auth.count()) { await auth.click().catch(() => {}); await sleep(7000); }
  console.log('URL3', page.url());
  await page.screenshot({ path: '/tmp/pl-gh3.png' });
  console.log('TEXT3', (await page.evaluate(() => document.body.innerText || '')).replace(/\n{2,}/g, '\n').slice(0, 700));
  await ctx.close();
})();
