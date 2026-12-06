// paylio_probe.js — inspect the PayLio dashboard with the signed-in profile.
// Usage: node storefront/paylio_probe.js [path] [shotfile]
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const LOCK = '/home/isomux/.paylio-chrome.lock';
const takeLock = () => {
  try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); return true; } catch (e) {
    try {
      const age = (Date.now() - fs.statSync(LOCK).mtimeMs) / 1000;
      if (age > 300) { fs.unlinkSync(LOCK); fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); return true; }
    } catch (e2) {}
    return false;
  }
};
if (!takeLock()) { console.log('LOCKED'); process.exit(0); }
process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch (e) {} });

const path = process.argv[2] || '/dashboard';
const shot = process.argv[3] || '';

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.paylio-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(45000);
  await page.goto('https://paylio.org' + path, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  const info = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 2500),
    links: [...document.querySelectorAll('a')].map(a => a.getAttribute('href') + ' :: ' + (a.innerText || '').trim().replace(/\s+/g, ' ')).filter(x => x.length > 4).slice(0, 60),
    buttons: [...document.querySelectorAll('button')].map(b => (b.innerText || '').trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 40),
  }));
  console.log(JSON.stringify(info, null, 1));
  if (shot) { await page.screenshot({ path: shot, fullPage: false }); console.log('shot ' + shot); }
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
