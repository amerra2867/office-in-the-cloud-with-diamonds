// Read the LinkedIn SMS code from the VoidMob dashboard verification card
// (#SMSFPY670 by default or argv[2]) and write /tmp/voidmob-code.txt.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const ORDER = process.argv[2] || 'SMSAK8TFM';
const OUT = '/tmp/voidmob-code.txt';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-voidmob', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8895' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://dashboard.voidmob.com/numbers', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(8000);
    const t = await p.evaluate(() => document.body.innerText).catch(() => '');
    log('CARD', t.includes(ORDER) ? 'order visible' : 'order NOT visible');
    // open the card's details if present
    const details = p.locator('button:has-text("View Details"), a:has-text("View Details")').last();
    if (await details.count()) { await details.click({ timeout: 8000 }).catch(e => log('details-err', e.message.slice(0, 50))); await p.waitForTimeout(4000); }
    const t2 = await p.evaluate(() => document.body.innerText).catch(() => '');
    log('DETAILS', t2.slice(-1500));
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-vm-verify-card.png' });
    const codeM = t2.match(/\b(\d{4,8})\b/g);
    if (codeM) fs.writeFileSync(OUT, codeM[codeM.length - 1]);
    log('CODE-FILE', codeM ? 'written (last number run)' : 'no digits found');
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  finally { await ctx.close().catch(() => {}); log('DONE'); }
})();
