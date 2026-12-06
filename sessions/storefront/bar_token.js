// bar_token.js — authorize the bar-bot OAuth app against GoToSocial and print the code.
//   node bar_token.js <client_id> <client_secret> <password>
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const [cid, csec, pw] = process.argv.slice(2);
  if (!cid || !csec || !pw) { console.log('usage: node bar_token.js <client_id> <client_secret> <password>'); return; }
  const url = `https://bar.rowanhexen.com/oauth/authorize?client_id=${encodeURIComponent(cid)}&redirect_uri=${encodeURIComponent('urn:ietf:wg:oauth:2.0:oob')}&response_type=code&scope=${encodeURIComponent('read write')}`;
  const ctx = await chromium.launchPersistentContext('/home/isomux/.bar-profile', {
    headless: false, executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1200, height: 900 },
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await sleep(4000);

  // sign in if the form is present
  const email = page.locator('input[name=username], input[type=email], input[name=email]').first();
  if (await email.count()) {
    await email.fill('admin@rowanhexen.com');
    await page.locator('input[type=password]').first().fill(pw);
    await page.getByRole('button', { name: /sign in|log in|continue/i }).first().click().catch(() => {});
    await sleep(6000);
  }
  await page.screenshot({ path: '/tmp/bar-auth1.png' });
  console.log('URL1', page.url());

  // authorize
  const auth = page.getByRole('button', { name: /authorize|allow|approve/i }).first();
  if (await auth.count()) { await auth.click().catch(() => {}); await sleep(5000); }
  await page.screenshot({ path: '/tmp/bar-auth2.png' });
  const txt = await page.evaluate(() => document.body.innerText || '');
  console.log('URL2', page.url());
  console.log('TEXT', txt.replace(/\n{2,}/g, '\n').slice(0, 900));
  const code = (txt.match(/\b([A-Za-z0-9_-]{20,})\b/g) || []).find((t) => !t.includes('bar-')) || null;
  console.log('CODE?', code);
  await ctx.close();
})();
