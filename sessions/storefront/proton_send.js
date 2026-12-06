// proton_send.js — send one message from <mailbox>@proton.me using the saved session.
//   node proton_send.js <to> <subject> <body>
// Prints SENT / ERR plus the URL after send. Screenshots to /tmp/proton-send-*.png
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

const [to, subject, body] = process.argv.slice(2);
if (!to || !subject || !body) { console.error('usage: node proton_send.js <to> <subject> <body>'); process.exit(2); }

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.proton-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(45000);
  await page.goto('https://mail.proton.me/u/0/inbox', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(10000);

  // Dismiss promo/upsell dialogs that intercept clicks (seen 2026-12-01: "Upgrade ... Mail Plus").
  for (const label of ['Maybe later', 'No thanks', 'Close']) {
    const b = page.getByText(label, { exact: true });
    if (await b.count()) { await b.first().click({ force: true }).catch(() => {}); await page.waitForTimeout(1200); }
  }

  // compose
  const compose = page.locator('[data-testid="sidebar:compose"], button:has-text("New message")').first();
  await compose.click();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: '/tmp/proton-send-1.png' });

  // recipient
  const toField = page.locator('[data-testid="composer:to"] input, input[data-testid="composer:to"], input[placeholder*="Email"], input[placeholder*="Recipient"]').first();
  await toField.fill(to);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);

  // subject
  const subj = page.locator('[data-testid="composer:subject"], input[placeholder*="Subject"]').first();
  await subj.fill(subject);

  // body (lives in a composer iframe; find it by its contenteditable — the old
  // data-testid="rooster-iframe" body selector stopped working on 2026-12-03)
  let frame = null;
  for (const f of page.frames()) {
    try {
      if (await f.evaluate(() => document.querySelectorAll('[contenteditable="true"]').length)) { frame = f; break; }
    } catch {}
  }
  if (!frame) throw new Error('no composer frame with contenteditable');
  await frame.locator('[contenteditable="true"]').first().click();
  await page.keyboard.insertText(body);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: '/tmp/proton-send-2.png' });

  // send — precise locator only; a loose "Send" text match hits the minimise control
  for (const label of ['Maybe later', 'No thanks', 'Close']) {
    const b = page.getByText(label, { exact: true });
    if (await b.count()) { await b.first().click({ force: true }).catch(() => {}); await page.waitForTimeout(800); }
  }
  const send = page.getByTestId('composer:send-button');
  await send.click({ timeout: 20000 });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: '/tmp/proton-send-3.png' });
  if (await page.getByTestId('composer:send-button').count()) {
    // still there: read any inline error and retry once via keyboard
    console.log('RETRY inline=' + await page.evaluate(() => (document.body.innerText.match(/[^.\\n]*(error|invalid|required)[^.\\n]*/i) || [''])[0]));
    await page.getByTestId('composer:send-button').click({ timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(6000);
  }

  const after = await page.evaluate(() => ({
    url: location.href,
    toast: [...document.querySelectorAll('[role="status"], .notification, [data-testid*="toast"]')].map(e => (e.innerText || '').trim()).filter(Boolean).slice(0, 3),
    composerOpen: !!document.querySelector('[data-testid="composer:send-button"]'),
  }));
  console.log('AFTER ' + JSON.stringify(after));
  console.log(after.composerOpen ? 'ERR composer still open' : 'SENT');
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
