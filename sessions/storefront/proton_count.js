// proton_count.js — how many conversations are in the inbox? Prints one line:
//   MAIL n        (n = current inbox count)
//   NEW n         (count increased since the last run; state in ~/.proton.count)
// The heavy lifting stays here so a scheduled agent does not have to parse a browser.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');

const STATE = '/home/isomux/.proton.count';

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
  await page.waitForTimeout(11000);

  const info = await page.evaluate(() => {
    const body = document.body.innerText || '';
    // sidebar renders "Inbox <n>" when non-zero
    const m = body.match(/Inbox\s+(\d+)/);
    const rows = [];
    for (const el of document.querySelectorAll('[data-testid="message-list-item"]')) {
      const t = (el.innerText || '').replace(/\s+/g, ' ').trim();
      if (t) rows.push(t.slice(0, 180));
    }
    return { count: m ? parseInt(m[1], 10) : 0, rows: rows.slice(0, 5), loggedIn: /New message/.test(body) };
  });

  if (!info.loggedIn) { console.log('AUTH lost — session needs a fresh login'); await ctx.close(); return; }

  let prev = 0;
  try { prev = parseInt(fs.readFileSync(STATE, 'utf8').trim() || '0', 10); } catch (e) {}
  fs.writeFileSync(STATE + '.tmp', String(info.count));
  fs.renameSync(STATE + '.tmp', STATE);

  if (info.rows.length) console.log('ROWS ' + JSON.stringify(info.rows));
  if (info.count > prev) console.log(`NEW ${info.count} (was ${prev})`);
  else console.log(`MAIL ${info.count}`);
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
