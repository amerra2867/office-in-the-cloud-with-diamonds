// x_phone_signup.js — X signup via the AgentLine number, through the residential proxy.
// Stage 1 (default): open signup, choose "Continue with phone", submit +12076306349, report.
// Stage 2 (--code=NNNNNN): enter the code on the verification screen.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const nm = require('/home/isomux/identities/nodemaven.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const arg = (n, d = null) => { const h = process.argv.find((a) => a.startsWith('--' + n + '=')); return h ? h.slice(n.length + 3) : d; };
const PHONE = '+12076306349';

(async () => {
  const code = arg('code');
  const ctx = await chromium.launchPersistentContext('/home/isomux/.x-phone-profile', {
    headless: false,
    executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized', '--lang=en-US'],
    viewport: null,
    proxy: { server: 'http://' + nm.host + ':8080', username: nm.username, password: nm.password },
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);

  await page.goto('https://api.ipify.org', { waitUntil: 'domcontentloaded' });
  await sleep(1200);
  console.log('EGRESS', (await page.evaluate(() => document.body.innerText || '')).trim());

  await page.goto('https://x.com/i/flow/signup', { waitUntil: 'domcontentloaded' });
  await sleep(9000);

  if (!code) {
    const phoneBtn = page.getByRole('button', { name: /Continue with phone/i }).first();
    console.log('phone btn', await phoneBtn.count());
    if (await phoneBtn.count()) { await phoneBtn.click({ force: true }).catch(() => {}); await sleep(6000); }
    await page.screenshot({ path: '/tmp/xphone-1.png' });
    const inputs = await page.evaluate(() => [...document.querySelectorAll('input')].map((e) => ({ n: e.name, t: e.type, id: e.id, ph: e.placeholder })));
    console.log('INPUTS', JSON.stringify(inputs));
    const f = page.locator('#jf-phone-input-phone, input[name=phone], input[type=tel]').first();
    if (await f.count()) {
      await f.click({ force: true });
      await page.keyboard.type(PHONE, { delay: 40 });
    }
    await sleep(800);
    await page.screenshot({ path: '/tmp/xphone-2.png' });
    const next = page.getByRole('button', { name: /^(Next|Continue)$/i }).first();
    console.log('next', await next.count());
    if (await next.count()) await next.click({ force: true }).catch(() => {});
    await sleep(12000);
    await page.screenshot({ path: '/tmp/xphone-3.png' });
    console.log('URL', page.url());
    console.log('TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\n{2,}/g, '\n').slice(0, 700));
  } else {
    const f = page.locator('input[name=verification_code], input[inputmode=numeric], input[type=text]').first();
    console.log('code field', await f.count());
    if (await f.count()) { await f.click({ force: true }); await page.keyboard.type(code, { delay: 60 }); }
    await sleep(800);
    await page.screenshot({ path: '/tmp/xphone-code.png' });
    const next = page.getByRole('button', { name: /^(Next|Continue|Verify)$/i }).first();
    if (await next.count()) await next.click({ force: true }).catch(() => {});
    await sleep(12000);
    await page.screenshot({ path: '/tmp/xphone-after.png' });
    console.log('URL', page.url());
    console.log('TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\n{2,}/g, '\n').slice(0, 700));
  }
  await ctx.close();
})();
