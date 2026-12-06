// nm_signup.js — register a NodeMaven account (headful, after CF pass).
//   node nm_signup.js <email> <password>
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const email = process.argv[2];
  const pw = process.argv[3];
  const ctx = await chromium.launchPersistentContext('/home/isomux/.nm-profile', {
    headless: false, executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);
  await page.goto('https://dashboard.nodemaven.com/accounts/login/?next=%2Fcheckout%2Fpag%2Ftrial', { waitUntil: 'domcontentloaded' });
  await sleep(6000);
  // CF may need a moment; if the login form is present we are through
  for (let i = 0; i < 10; i++) {
    const has = await page.getByText('Sign up', { exact: false }).count();
    if (has) break;
    await sleep(2500);
  }
  const link = page.getByText('Sign up', { exact: false }).first();
  if (await link.count()) { await link.click().catch(() => {}); await sleep(5000); }
  await page.screenshot({ path: '/tmp/nm-signup.png' });
  console.log('URL', page.url());
  const text = (await page.evaluate(() => document.body.innerText || '')).replace(/\n{3,}/g, '\n').slice(0, 800);
  console.log('TEXT', text);
  const fields = await page.evaluate(() => [...document.querySelectorAll('input,button')].slice(0, 20).map((e) => `${e.tagName.toLowerCase()}[${e.type || ''}] name=${e.name || ''} ph=${e.placeholder || ''} txt=${(e.innerText || '').trim().slice(0, 20)}`));
  console.log('FIELDS', fields.join(' | '));

  if (email && pw) {
    const mail = page.locator('input[type=email], input[name*=email i], input[placeholder*=mail i]').first();
    if (await mail.count()) await mail.fill(email);
    const pwFields = page.locator('input[type=password]');
    const n = await pwFields.count();
    if (n >= 1) await pwFields.nth(0).fill(pw);
    if (n >= 2) await pwFields.nth(1).fill(pw);
    const cb = page.locator('input[type=checkbox]').first();
    if (await cb.count()) await cb.check({ force: true }).catch(() => {});
    const btn = page.getByRole('button', { name: /get started|sign up|create account|register|continue/i }).first();
    if (await btn.count()) { await btn.click().catch((e) => console.log('submit err', e.message.split('\n')[0])); await sleep(8000); }
    await page.screenshot({ path: '/tmp/nm-signup-done.png' });
    console.log('AFTER URL', page.url());
    console.log('AFTER TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\n{2,}/g, '\n').slice(0, 700));
  }
  await ctx.close();
})();
