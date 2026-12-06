// Read the Proton inbox using the saved session. Prints sender + subject per conversation.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.proton-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(30000);
  await page.goto('https://mail.proton.me/u/0/inbox', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(12000);
  await page.screenshot({ path: '/tmp/proton-inbox.png' });

  const rows = await page.evaluate(() => {
    const out = [];
    // Proton renders each conversation as an item element with aria-label carrying sender + subject
    for (const el of document.querySelectorAll('[data-testid="message-list-item"], li[class*="item"], [aria-label]')) {
      const label = el.getAttribute('aria-label') || '';
      if (label && /,/.test(label) && label.length < 300) out.push(label);
      if (out.length > 15) break;
    }
    return out;
  });
  console.log('URL', page.url());
  console.log('ROWS', JSON.stringify(rows.slice(0, 15), null, 1));
  const txt = (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 400);
  console.log('TEXT', txt);
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
