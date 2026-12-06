const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const LOCK = '/home/isomux/.proton-scan.lock';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  for (let i = 0; i < 30; i++) {
    try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); break; } catch (e) { if (i === 29) process.exit(4); await sleep(5000); }
  }
  process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch {} });
  const ctx = await chromium.launchPersistentContext('/home/isomux/.proton-profile', {
    headless: true, executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  for (const folder of ['inbox', 'spam', 'all-mail']) {
    await page.goto(`https://mail.proton.me/u/1/${folder}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(16000);
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="message-item:"]')].map(e => ({
      subj: (e.getAttribute('data-testid') || '').replace('message-item:', ''),
      t: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 110)
    })));
    console.log(`FOLDER ${folder} count=${rows.length}`);
    for (const r of rows.filter(r => /verification code|X|108514|rowanhexen/i.test(r.subj + ' ' + r.t)).slice(0, 8)) console.log('  ', r.subj.slice(0, 80));
  }
  await ctx.close();
})().catch(e => { console.log('ERR', e.message.split('\n')[0]); process.exit(1); });
