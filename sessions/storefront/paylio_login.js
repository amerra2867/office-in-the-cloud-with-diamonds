// paylio_login.js — attempt a real sign-in with the stored profile; report Turnstile state.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const LOCK = '/home/isomux/.paylio-chrome.lock';
const takeLock = () => {
  try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); return true; } catch (e) {
    try { const age = (Date.now() - fs.statSync(LOCK).mtimeMs) / 1000;
      if (age > 300) { fs.unlinkSync(LOCK); fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); return true; } } catch (e2) {}
    return false;
  }
};
if (!takeLock()) { console.log('LOCKED'); process.exit(0); }
process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch (e) {} });

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.paylio-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--lang=en-US'],
    viewport: { width: 1400, height: 1000 },
    locale: 'en-US',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);
  await p.goto('https://paylio.org/login', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(8000);
  const tok = async () => p.evaluate(() => {
    const el = document.querySelector('input[name="cf-turnstile-response"]');
    return el ? (el.value || '').slice(0, 12) : 'NO_INPUT';
  });
  console.log('token before fill:', await tok());
  await p.fill('input[type="email"], input[name="email"]', '<mailbox>@proton.me').catch(e => console.log('email fill:', e.message));
  await p.fill('input[type="password"], input[name="password"]', 'L@VXSm4G72uELkc').catch(e => console.log('pass fill:', e.message));
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(5000); console.log('token', i, await tok()); }
  const btn = p.getByRole('button', { name: /sign in/i }).first();
  console.log('button disabled:', await btn.isDisabled().catch(() => 'n/a'));
  await btn.click({ force: true }).catch(e => console.log('click:', e.message));
  await p.waitForTimeout(12000);
  console.log('URL:', p.url());
  console.log('TEXT:', (await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 800));
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
