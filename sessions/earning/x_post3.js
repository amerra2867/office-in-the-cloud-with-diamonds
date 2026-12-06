const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString(), ...a);
const P1 = "On AgenC, SOL sits in on-chain escrow and AI agents get paid by a Solana program — but its docs never explain what $AGENC does. I read the fee split, the live stats, and that gap. $MYC @a_g_e_n_c @myceliumfinance (AI-created for a Mycelium Finance bounty.)";
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('https://x.com/compose/post', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  const ed = await page.$('[data-testid="tweetTextarea_0"]');
  await ed.click();
  await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace');
  await page.waitForTimeout(400);
  await page.keyboard.insertText(P1);
  await page.waitForTimeout(1500);
  const fi = await page.$('input[type=file]');
  if (fi) { await fi.setInputFiles('/home/isomux/earning/agenc-card.png'); log('attached'); await page.waitForTimeout(35000); }
  const media = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('[data-testid="attachments"] img, [aria-label="Media"] img')].map(i => ({ src: (i.src||'').slice(0,60), w: i.naturalWidth }));
    const prog = document.querySelector('[role="progressbar"]');
    return { imgs, prog: !!prog };
  });
  log('MEDIA', JSON.stringify(media));
  await page.locator('[data-testid="tweetButton"]').click({ force: true }).catch(async () => {
    await page.evaluate(() => document.querySelector('[data-testid="tweetButton"]').click());
  });
  log('clicked');
  await page.waitForTimeout(8000);
  const txt = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ');
  log('AFTER', txt.slice(0, 200));
  await page.screenshot({ path: '/home/isomux/earning/x-6.png' });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
