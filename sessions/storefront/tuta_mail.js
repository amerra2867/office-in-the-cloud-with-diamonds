// tuta_mail.js — drive the Tuta (<mailbox>@tuta.io) mailbox in the .tuta-profile browser.
// Tuta has no IMAP and its web session does not survive a browser restart, so every run logs in fresh.
//   node storefront/tuta_mail.js list [Inbox|Drafts|Sent|Spam|Trash|Archive]
//   node storefront/tuta_mail.js read "<subject needle>"
//   node storefront/tuta_mail.js send <to> <subject> "<body>"
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const path = '/home/isomux/identities/tuta.json';
const cred = JSON.parse(fs.readFileSync(path, 'utf8'));

const [cmd, a1, a2, a3] = process.argv.slice(2);

async function login() {
  const ctx = await chromium.launchPersistentContext(cred.profile || '/home/isomux/.tuta-profile', {
    headless: true, executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--lang=en-US'],
    viewport: { width: 1400, height: 1100 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  await p.goto('https://app.tuta.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(8000);
  const email = p.locator('input[type=email], input[name=mailAddress]').first();
  if (await email.count() && !(await email.inputValue())) await email.fill(cred.email);
  const pw = p.locator('input[type=password]').first();
  if (await pw.count()) await pw.fill(cred.password);
  await p.keyboard.press('Enter');
  for (let i = 0; i < 12; i++) {
    await p.waitForTimeout(2500);
    if (!p.url().includes('/login')) break;
  }
  if (p.url().includes('/login')) {
    console.log('LOGIN-URL', p.url());
    console.log((await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '))).slice(0, 400));
    throw new Error('login did not complete');
  }
  await p.waitForTimeout(3000);
  return { ctx, p };
}

async function rows(p) {
  return p.evaluate(() => [...document.querySelectorAll('[role=listitem], li')]
    .map(e => (e.innerText || '').replace(/\n/g, ' / ').trim())
    .filter(t => t && t.length > 3).slice(0, 30));
}

(async () => {
  const { ctx, p } = await login();
  try {
    if (cmd === 'send') {
      if (!a1 || !a2 || !a3) throw new Error('usage: send <to> <subject> <body>');
      await p.getByRole('button', { name: /new email/i }).first().click();
      await p.waitForTimeout(3500);
      // a leftover draft opens a conflict dialog; discard it, then the composer appears
      const discard = p.locator('[role=dialog]').getByText('Discard draft', { exact: true });
      if (await discard.count()) {
        await discard.first().click({ force: true });
        await p.waitForTimeout(4500);
      }
      const to = p.locator('[data-testid="tfi:to_label"]').first();
      await to.fill(a1);
      await p.keyboard.press('Enter');
      await p.waitForTimeout(900);
      const subj = p.locator('[data-testid="tfi:subject_label"]').first();
      await subj.fill(a2);
      const body = p.locator('[data-testid="text_editor"]').first();
      await body.click();
      await p.keyboard.insertText(a3);
      await p.waitForTimeout(900);
      const buttons = await p.evaluate(() => [...document.querySelectorAll('button,[role=button]')]
        .filter(x => x.offsetParent !== null)
        .map(x => ({ aria: x.getAttribute('aria-label') || '', txt: (x.innerText || '').trim().slice(0, 20) }))
        .filter(x => x.aria || x.txt));
      const sendBtn = p.getByRole('button', { name: /^send$/i }).first();
      if (!(await sendBtn.count())) {
        const byAria = p.locator('button[aria-label="Send"], [role=button][aria-label="Send"]').first();
        if (await byAria.count()) await byAria.click();
        else { console.log('NO-SEND-BUTTON', JSON.stringify(buttons).slice(0, 800)); return; }
      } else {
        await sendBtn.click();
      }
      await p.waitForTimeout(7000);
      const open = await p.locator('[data-testid="text_editor"]').count();
      console.log(open ? 'ERR composer still open' : 'SENT', a2, '->', a1);
      return;
    }
    if (cmd === 'read') {
      const needle = (a1 || '');
      let row = p.locator('[role=listitem], li').filter({ hasText: needle }).first();
      if (!(await row.count())) {
        for (const folder of ['Drafts', 'Sent', 'Archive', 'Spam', 'Trash']) {
          const b = p.getByText(folder, { exact: true }).first();
          if (await b.count()) { await b.click().catch(() => {}); await p.waitForTimeout(4500); }
          row = p.locator('[role=listitem], li').filter({ hasText: needle }).first();
          if (await row.count()) break;
        }
      }
      if (!(await row.count())) { console.log('NOT FOUND', needle); console.log(JSON.stringify(await rows(p))); return; }
      await row.click();
      await p.waitForTimeout(5000);
      let best = '';
      for (const f of p.frames()) {
        try {
          const t = await f.evaluate(() => document.body ? document.body.innerText : '');
          if (t && t.length > best.length) best = t;
        } catch (e) {}
      }
      console.log(best.replace(/\n{3,}/g, '\n\n'));
      const shot = '/tmp/tuta-read-' + Date.now() + '.png';
      await p.screenshot({ path: shot, fullPage: true });
      console.log('SCREENSHOT', shot);
      return;
    }
    // list
    if (a1) {
      const b = p.getByText(a1, { exact: true }).first();
      if (await b.count()) { await b.click(); await p.waitForTimeout(4500); }
    }
    console.log(JSON.stringify(await rows(p), null, 1));
  } finally {
    await ctx.close();
  }
})().catch(e => { console.error('ERR', (e.message || '').slice(0, 200)); process.exit(1); });
