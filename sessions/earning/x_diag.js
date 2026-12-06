const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString(), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  const bad = [];
  page.on('response', async r => {
    if (r.status() >= 400 && /x\.com|twitter\.com/.test(r.url())) {
      let body = ''; try { body = (await r.text()).slice(0, 300); } catch (e) {}
      bad.push({ s: r.status(), u: r.url().slice(0, 120), b: body });
    }
  });
  await page.goto('https://x.com/compose/post', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  const ed = await page.$('[data-testid="tweetTextarea_0"]');
  await ed.click();
  await page.keyboard.insertText('Posting check for the AgenC write-up; full thread follows.');
  await page.waitForTimeout(2000);
  await page.locator('[data-testid="tweetButton"]').click({ force: true });
  await page.waitForTimeout(9000);
  log('BAD', JSON.stringify(bad.slice(-6)));
  log('TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 200));
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
