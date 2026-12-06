// Verify refund state: balance, order #379835 status/detail, chat transcript.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(25000);
  try {
    await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    const top = await p.evaluate(() => document.body.innerText.slice(0, 1800));
    log('TOP', top.replace(/\n+/g, ' | '));
    // find money-ish strings
    const money = await p.evaluate(() => (document.body.innerText.match(/\$[\d.,]+/g) || []).slice(0, 20));
    log('MONEY', JSON.stringify(money));

    const tr = p.locator('tr', { hasText: '379835' }).first();
    log('ROW', (await tr.innerText()).replace(/\s+/g, ' '));
    const btn = tr.locator('form button, form input[type=submit], a').first();
    if (await btn.count()) { await btn.click(); await p.waitForTimeout(5000); }
    log('URL', p.url());
    const detail = await p.evaluate(() => document.body.innerText);
    const i = detail.search(/Order|Refund|Linkedin/i);
    log('DETAIL', detail.slice(Math.max(0, i), i + 2200).replace(/\n+/g, ' | '));
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-379835-refunded.png', fullPage: true });

    await p.goto('https://accszone.com/user/dashboard', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
    await p.waitForTimeout(4000);
    const dash = await p.evaluate(() => document.body.innerText);
    log('DASH_URL', p.url());
    log('DASH', dash.replace(/\n+/g, ' | ').slice(0, 1500));
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-accs-dashboard-refund.png' });

    // chat
    await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(6000);
    if (!(await p.locator('#crisp-chatbox').count())) {
      const l = p.locator('.crisp-client, [aria-label*="chat" i]').first();
      if (await l.count()) { await l.click().catch(() => {}); await p.waitForTimeout(4000); }
    }
    const chat = await p.evaluate(() => (document.querySelector('#crisp-chatbox') || {}).innerText || '');
    log('CHAT', JSON.stringify(chat));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
})();
