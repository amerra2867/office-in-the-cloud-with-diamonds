// proton_read2.js — find the first Proton inbox row matching a text needle and print it.
//   node proton_read2.js "<needle>"     search inbox, open first matching conversation
//   node proton_read2.js --list         print every inbox row, no open
//
// Pagination: Proton renders at most 50 rows per page and exposes numbered
// pagination controls (pagination-row:go-to-page-N / go-to-next-page). We walk
// up to MAX_PAGES pages / MAX_ROWS rows and print how many rows were scanned,
// so "not found" cannot silently mean "only page 1 was read".
// Exit: 0 found, 1 not found, 2 usage, 3 lock busy.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const LOCK = '/home/isomux/.proton-scan.lock';
const PROFILE = '/home/isomux/.proton-profile';
const MAX_PAGES = 10;
const MAX_ROWS = 500;

const argv = process.argv.slice(2);
const listMode = argv[0] === '--list';
const needle = listMode ? '' : String(argv[0] || '').trim().toLowerCase();
if (!listMode && !needle) {
  console.error('usage: node proton_read2.js "<needle>"   (or --list to dump inbox rows)');
  process.exit(2);
}

// One Chrome per profile: the inbox daemon also holds this lock.
const takeLock = () => {
  try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); return true; } catch (e) {
    try {
      const age = (Date.now() - fs.statSync(LOCK).mtimeMs) / 1000;
      if (age > 420) { fs.unlinkSync(LOCK); fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); return true; }
    } catch (e2) {}
    return false;
  }
};
if (!takeLock()) {
  console.error('LOCKED: another Proton scan holds ' + LOCK + '; retry shortly');
  process.exit(3);
}
process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch (e) {} });

(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: true, executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  try {
    const page = ctx.pages()[0] || await ctx.newPage();
    page.setDefaultTimeout(45000);
    // The office account is u/1; u/0 returns the no-JS shell.
    await page.goto('https://mail.proton.me/u/1/inbox', { waitUntil: 'domcontentloaded' });
    // The list first paints skeleton rows tagged "message-item:undefined".
    await page.waitForFunction(() => {
      const els = [...document.querySelectorAll('[data-testid^="message-item:"]')];
      return els.filter(e => !/:undefined$/.test(e.getAttribute('data-testid'))).length >= 3;
    }, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(2500);

    let scanned = 0, pages = 0, hit = null;
    for (let p = 1; p <= MAX_PAGES && scanned < MAX_ROWS; p++) {
      const items = page.locator('[data-testid^="message-item:"]');
      const n = await items.count();
      if (!n) break;
      const rows = [];
      for (let i = 0; i < n; i++) rows.push(((await items.nth(i).innerText().catch(() => '')) || '').replace(/\s+/g, ' ').trim());
      pages = p;
      if (listMode) rows.forEach((t, i) => console.log(p + ':' + i, JSON.stringify(t)));
      if (!listMode) {
        for (let i = 0; i < n; i++) {
          if (rows[i].toLowerCase().includes(needle)) { hit = { page: p, idx: i, text: rows[i] }; break; }
        }
      }
      scanned += n;
      if (hit || p === MAX_PAGES || scanned >= MAX_ROWS) break;

      const next = page.locator('[data-testid="pagination-row:go-to-next-page"]');
      if (!(await next.count()) || await next.first().isDisabled().catch(() => true)) break;
      const before = p;
      await next.first().click({ timeout: 8000 }).catch(() => {});
      const moved = await page.waitForFunction((want) => {
        const cur = document.querySelector('[data-testid^="pagination-row:go-to-page-"][aria-current="true"]');
        return !!cur && cur.getAttribute('data-testid') === 'pagination-row:go-to-page-' + want;
      }, before + 1, { timeout: 20000 }).then(() => true).catch(() => false);
      if (!moved) break;
      await page.waitForTimeout(1500);
    }

    if (listMode) {
      console.log('SCANNED ' + scanned + ' rows across ' + pages + ' page(s)');
      await ctx.close();
      return 0;
    }

    if (!hit) {
      console.error('NOT FOUND: no inbox row matched "' + argv[0] + '" after scanning ' + scanned + ' rows across ' + pages + ' page(s)');
      await ctx.close();
      return 1;
    }

    const items = page.locator('[data-testid^="message-item:"]');
    const row = items.nth(hit.idx);
    const subjectCell = row.locator('[data-testid="message-row:subject"]').first();
    if (await subjectCell.count().catch(() => 0)) await subjectCell.click();
    else await row.click();
    // A click that only selects the row must not read as an opened message.
    const opened = await page.waitForSelector('h1.message-conversation-summary-header, [data-testid^="message-header-expanded:"]', { timeout: 15000 })
      .then(() => true).catch(() => false);
    if (!opened) {
      console.error('ERR: clicked row ' + hit.idx + ' on page ' + hit.page + ' but no message header rendered');
      await ctx.close();
      return 1;
    }
    await page.waitForTimeout(7000);

    // The message body renders inside a sandboxed iframe; read that frame's DOM.
    let bodyText = '';
    for (const f of page.frames()) {
      if (f === page.mainFrame()) continue;
      const t = await f.evaluate(() => (document.body && document.body.innerText) || '').catch(() => '');
      if (t && t.length > bodyText.length) bodyText = t;
    }
    const info = await page.evaluate(() => {
      const grab = (s) => { for (const sel of s) { const e = document.querySelector(sel); if (e && (e.innerText || '').trim()) return e.innerText.trim(); } return ''; };
      const from = grab(['[data-testid="recipients:sender"]', '[data-testid^="message-header-expanded:From"]'])
        .replace(/^From\s+/, '').replace(/^Stored with zero-access encryption\s+/, '');
      return {
        // h1 alone is the sr-only "Proton Mail" app title; subject is this h1.
        subject: grab(['h1.message-conversation-summary-header', '[data-testid="message-header:subject"]', 'h1:not(.sr-only)']),
        from,
        date: grab(['[data-testid^="message-header-expanded:date"]', '[data-testid="message-header:date"]', '[data-testid="item-date-simple"]']),
      };
    });
    console.log('SCANNED ' + scanned + ' rows across ' + pages + ' page(s); match page ' + hit.page + ' row ' + hit.idx);
    console.log('SUBJ ' + info.subject);
    console.log('FROM ' + info.from);
    console.log('DATE ' + info.date);
    console.log('BODY ' + bodyText.replace(/\n{2,}/g, '\n').slice(0, 2000));
    await ctx.close();
    return 0;
  } catch (e) {
    await ctx.close().catch(() => {});
    throw e;
  }
})().then(code => process.exit(code)).catch(e => { console.error('ERR', e.message); process.exit(1); });
