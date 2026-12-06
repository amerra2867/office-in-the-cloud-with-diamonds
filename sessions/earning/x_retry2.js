const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString(), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('https://x.com/compose/post', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(7000);
  const body = await page.evaluate(() => document.body.innerText || '');
  log('hasDraft', body.includes('AgenC'));
  if (!body.includes('AgenC')) { log('NO DRAFT, abort'); await ctx.close(); return; }
  const state = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="tweetButton"]');
    return b ? {disabled: b.disabled, aria: b.getAttribute('aria-disabled'), text: b.innerText} : null;
  });
  log('btn', JSON.stringify(state));
  await page.waitForTimeout(3000);
  const btn = await page.$('[data-testid="tweetButton"]');
  await btn.click({force:true});
  log('clicked2');
  await page.waitForTimeout(20000);
  const after = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g,' ');
  log('AFTER2', after.slice(0, 300));
  await page.screenshot({ path: '/home/isomux/earning/x-retry-3.png' });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
