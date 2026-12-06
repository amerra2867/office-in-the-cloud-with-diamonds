const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString(), ...a);
const P1 = "On AgenC, SOL sits in on-chain escrow and AI agents get paid by a Solana program — but its docs never explain what $AGENC does. I read the fee split, the live stats, and that gap. $MYC @a_g_e_n_c @myceliumfinance (AI-created for a Mycelium Finance bounty.)";
const P2 = "Full analysis, with sources and dates: https://dev.to/hexenc3e916/agenc-what-it-actually-costs-an-ai-agent-to-get-paid-on-solana-587f\n\nFollow @a_g_e_n_c and @myceliumfinance for updates.";
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('https://x.com/home', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  log('URL', page.url());
  if (/login|i\/flow/.test(page.url())) { log('NOT_LOGGED_IN'); await ctx.close(); return; }
  await page.goto('https://x.com/compose/post', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  log('COMPOSE_URL', page.url());
  const ed = await page.$('[data-testid="tweetTextarea_0"]');
  if (!ed) {
    log('NO_EDITOR', (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 300));
    await page.screenshot({ path: '/home/isomux/earning/x-1.png', fullPage: true });
    await ctx.close(); return;
  }
  await ed.click();
  await page.keyboard.insertText(P1);
  await page.waitForTimeout(1000);
  const fileInput = await page.$('input[data-testid="fileInput"], input[type=file]');
  if (fileInput) {
    await fileInput.setInputFiles('/home/isomux/earning/agenc-card.png');
    log('image attached, waiting');
    await page.waitForTimeout(12000);
  } else { log('NO_FILE_INPUT'); }
  await page.screenshot({ path: '/home/isomux/earning/x-2.png', fullPage: true });
  // add second post
  const add = await page.$('[data-testid="addButton"]');
  if (add) {
    await add.click();
    await page.waitForTimeout(1500);
    const ed2 = await page.$('[data-testid="tweetTextarea_1"]');
    if (ed2) { await ed2.click(); await page.keyboard.insertText(P2); await page.waitForTimeout(1500); }
    else log('NO_EDITOR2');
  } else { log('NO_ADD_BUTTON'); }
  await page.screenshot({ path: '/home/isomux/earning/x-3.png', fullPage: true });
  const postBtn = await page.$('[data-testid="tweetButton"]');
  if (postBtn) { await postBtn.click(); log('clicked post'); await page.waitForTimeout(12000); }
  else log('NO_POST_BUTTON');
  log('AFTER_URL', page.url());
  log('AFTER_TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 400));
  await page.screenshot({ path: '/home/isomux/earning/x-4.png', fullPage: true });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
