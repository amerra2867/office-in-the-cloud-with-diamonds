const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const LOCK = '/home/isomux/.proton-scan.lock';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 30; i++) {
    try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); break; } catch (e) { if (i === 29) { console.log('LOCKED'); process.exit(4); } await sleep(5000); }
  }
  process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch {} });
  const ctx = await chromium.launchPersistentContext('/home/isomux/.proton-profile', {
    headless: true, executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  let found = false;
  for (const folder of ['inbox', 'spam']) {
    await page.goto(`https://mail.proton.me/u/1/${folder}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(11000);
    const rows = page.locator('[data-testid^="message-item:"]');
    const n = await rows.count();
    for (let i = 0; i < Math.min(n, 8); i++) {
      const subj = (await rows.nth(i).getAttribute('data-testid').catch(() => '')) || '';
      if (/is your X verification code/i.test(subj)) {
        await rows.nth(i).click();
        await page.waitForTimeout(7000);
        const info = await page.evaluate(() => {
          const txt = (s) => { const e = document.querySelector(s); return e ? (e.innerText || '').trim() : ''; };
          const ids = [...document.querySelectorAll('[data-testid^="message-header:"]')].map(e => e.getAttribute('data-testid') + '=' + (e.innerText || '').trim().slice(0, 80));
          let body = '';
          for (const el of document.querySelectorAll('[data-testid="message-content"], .message-content')) body = (el.innerText || '').slice(0, 500);
          return { ids, subject: txt('[data-testid="message-header:subject"]'), body };
        });
        console.log('FOLDER', folder);
        console.log('SUBJ', subj);
        console.log('HEADERS', JSON.stringify(info.ids));
        console.log('BODY', (info.body || '').replace(/\s+/g, ' ').slice(0, 300));
        found = true;
        break;
      }
    }
    if (found) break;
  }
  if (!found) console.log('NO X CODE MAIL');
  await ctx.close();
})().catch(e => { console.log('ERR', e.message.split('\n')[0]); process.exit(1); });
