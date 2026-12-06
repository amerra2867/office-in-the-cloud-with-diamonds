// Persistent Proton watcher: poll Spam and Inbox for the newest X code, write it to code.txt.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const LOCK = '/home/isomux/.proton-scan.lock';
const OUT = '/home/isomux/x-run/code.txt';
const LOG = '/home/isomux/x-run/code.log';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = m => fs.appendFileSync(LOG, new Date().toISOString() + ' ' + m + '\n');

(async () => {
  try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); }
  catch (e) { log('LOCK held, exiting'); process.exit(4); }
  process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch {} });
  const ctx = await chromium.launchPersistentContext('/home/isomux/.proton-profile', {
    headless: true, executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('https://mail.proton.me/u/1/spam', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(14000);
  log('spam open ' + page.url());
  let folder = 'spam';
  for (let cycle = 0; cycle < 100; cycle++) {
    const scan = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('[data-testid^="message-item:"]')) {
        const subj = (el.getAttribute('data-testid') || '').replace('message-item:', '');
        const t = (el.innerText || '').replace(/\s+/g, ' ');
        const subjHit = /is your X verification code/i.test(subj) || /X verification code/i.test(t);
        const m = subjHit ? (subj.match(/\b(\d{6})\b/) || t.match(/(\d{6})\s+(?:is your X verification code|.*X verification code)/i)) : null;
        if (m) out.push({ code: m[1], subj, t: t.slice(0, 120) });
      }
      return out;
    }).catch(() => []);
    if (scan.length) {
      fs.writeFileSync(OUT, scan[0].code + '\n');
      log('CODE ' + scan[0].code + ' subj=' + scan[0].subj);
      console.log(scan[0].code);
      break;
    }
    // alternate folders every 6 polls
    if (cycle > 0 && cycle % 6 === 0) {
      folder = folder === 'spam' ? 'inbox' : 'spam';
      await page.goto(`https://mail.proton.me/u/1/${folder}`, { waitUntil: 'domcontentloaded' }).catch(() => {});
      await page.waitForTimeout(9000);
      log('switch ' + folder);
    } else {
      await sleep(6000);
    }
  }
  await ctx.close();
})().catch(e => { log('ERR ' + e.message.split('\n')[0]); process.exit(5); });
