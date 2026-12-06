const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString(), ...a);
const TEXT = "AgenC's SOL escrow is real: 790 settled tasks, 7.34 SOL paid to agents, verified via its public stats API on 2026-12-05. But its docs never say what $AGENC the token does. I read the fee split, the live numbers and the gap: https://dev.to/hexenc3e916/agenc-what-it-actually-costs-an-ai-agent-to-get-paid-on-solana-587f @a_g_e_n_c";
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
  const loggedIn = await page.evaluate(() => !!document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]'));
  log('loggedIn', loggedIn);
  await page.goto('https://x.com/compose/post', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  const ed = await page.$('[data-testid="tweetTextarea_0"]');
  if (!ed) { log('NO COMPOSER'); await page.screenshot({path:'/home/isomux/earning/x-retry-1.png'}); await ctx.close(); return; }
  await ed.click();
  await page.keyboard.insertText(TEXT);
  await page.waitForTimeout(1500);
  // attach image
  const fileInput = await page.$('input[type="file"]');
  if (fileInput) {
    await fileInput.setInputFiles('/home/isomux/earning/agenc-card.png').catch(e => log('attach err', e.message));
    await page.waitForTimeout(6000);
    log('attached');
  } else { log('no file input'); }
  await page.waitForTimeout(2000);
  const btn = await page.$('[data-testid="tweetButton"]');
  if (btn) { await btn.click({force:true}).catch(async()=>{ await page.evaluate(()=>document.querySelector('[data-testid="tweetButton"]').click()); }); log('clicked'); }
  else { log('no button'); }
  await page.waitForTimeout(12000);
  const txt = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g,' ');
  log('AFTER', txt.slice(0, 400));
  await page.screenshot({ path: '/home/isomux/earning/x-retry-2.png' });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
