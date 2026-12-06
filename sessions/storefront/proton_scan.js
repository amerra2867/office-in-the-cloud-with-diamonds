// proton_scan.js — list the Proton inbox rows as JSON for the inbox daemon.
// Prints one line: JSON {"rows":[{"subject":..,"sender":..,"date":..}],"ok":true}
// No state, no spooling: inboxd.py dedupes and spools. Session: /home/isomux/.proton-profile
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
// Two Chrome instances on one profile produce a blank page, which reads as "AUTH lost".
// Hold a lock so the daemon and a manual run can never overlap.
const LOCK = '/home/isomux/.proton-scan.lock';
const takeLock = () => {
  try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); return true; } catch (e) {
    try {
      const age = (Date.now() - fs.statSync(LOCK).mtimeMs) / 1000;
      if (age > 420) { fs.unlinkSync(LOCK); fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); return true; }
    } catch (e2) {}
    return false;
  }
};
if (!takeLock()) { console.log('JSON ' + JSON.stringify({ locked: true })); process.exit(0); }
process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch (e) {} });

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.proton-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(40000);
  await page.goto('https://mail.proton.me/u/0/inbox', { waitUntil: 'domcontentloaded' });
  // The list first paints skeleton rows tagged "message-item:undefined"; a fixed wait
  // sometimes reads only those. Wait for real rows, then settle (2026-12-03).
  await page.waitForFunction(() => {
    const els = [...document.querySelectorAll('[data-testid^="message-item:"]')];
    return els.filter(e => !/:undefined$/.test(e.getAttribute('data-testid'))).length >= 3;
  }, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);

  const out = await page.evaluate(() => {
    const rows = [];
    for (const el of document.querySelectorAll('[data-testid^="message-item:"]')) {
      const subject = (el.getAttribute('data-testid') || '').replace('message-item:', '');
      if (!subject || subject === 'undefined') continue;
      const txt = (sel) => { const e = el.querySelector(sel); return e ? (e.innerText || e.textContent || '').trim().replace(/\s+/g, ' ') : ''; };
      rows.push({
        subject,
        sender: txt('[data-testid="message-row:sender-address"]') || txt('[data-testid="message-column:sender-address"]'),
        date: txt('[data-testid="item-date-simple"]'),
        unread: !!el.querySelector('[data-testid="item-unread-dot"], .unread'),
      });
    }
    const loggedIn = /New message/.test(document.body.innerText || '');
    return { loggedIn, rows: rows.slice(0, 40) };
  });
  console.log('JSON ' + JSON.stringify(out));
  await ctx.close();
})().catch(e => { console.log('JSON ' + JSON.stringify({ ok: false, err: e.message })); process.exit(0); });
