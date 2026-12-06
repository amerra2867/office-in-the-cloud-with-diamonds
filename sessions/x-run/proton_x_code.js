// Read newest X verification code from the office Proton session.
// Prints ONLY the 6-digit code on success. Honors the inbox daemon's profile lock.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const LOCK = '/home/isomux/.proton-scan.lock';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function takeLock() {
  const deadline = Date.now() + 150000;
  while (Date.now() < deadline) {
    try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); return true; } catch (e) {
      try {
        const age = (Date.now() - fs.statSync(LOCK).mtimeMs) / 1000;
        if (age > 420) { fs.unlinkSync(LOCK); continue; }
      } catch {}
      await sleep(5000);
    }
  }
  return false;
}

(async () => {
  if (!await takeLock()) { console.error('LOCKED'); process.exit(4); }
  process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch {} });
  const ctx = await chromium.launchPersistentContext('/home/isomux/.proton-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(45000);

  const readFolder = async (uid, folder) => {
    await page.goto(`https://mail.proton.me/u/${uid}/${folder}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(12000);
    const rows = page.locator('[data-testid^="message-item:"]');
    const n = await rows.count();
    for (let i = 0; i < Math.min(n, 8); i++) {
      const t = await rows.nth(i).innerText().catch(() => '');
      const subj = (await rows.nth(i).getAttribute('data-testid').catch(() => '')) || '';
      const subjCode = (subj.match(/\b(\d{6})\b/) || t.match(/(\d{6})\s+is your X verification code/i) || [])[1];
      if (subjCode) return subjCode;
      if (/is your X verification code|verification code/i.test(t + ' ' + subj)) {
        await rows.nth(i).click();
        await page.waitForTimeout(6000);
        let best = '';
        for (const f of page.frames()) {
          const x = await f.evaluate(() => (document.body && document.body.innerText) || '').catch(() => '');
          if (x.length > best.length) best = x;
        }
        const m = best.match(/\b(\d{6})\b/);
        if (m) return m[1];
      }
    }
    return null;
  };

  for (const uid of [1, 0]) {
    for (const folder of ['inbox', 'spam']) {
      const c = await readFolder(uid, folder).catch(() => null);
      if (c) { console.log(c); await ctx.close(); process.exit(0); }
    }
  }
  await ctx.close();
  console.error('NO CODE');
  process.exit(3);
})().catch(e => { console.error('ERR ' + e.message.split('\n')[0]); process.exit(5); });
