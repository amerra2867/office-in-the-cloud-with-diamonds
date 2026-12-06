// Sign in to the delivered Outlook mailbox in a FRESH profile via the login.live.com entry URL.
// Read-only: opens the inbox, checks Inbox + Junk, screenshots, reports whether mail is reachable.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const EMAIL = 'DarioPaul564@hotmail.com', PASS = 'Kmt8C5tDsF';
const ENTRY = 'https://login.live.com/login.srf?wa=wsignin1.0&wreply=https%3A%2F%2Foutlook.live.com%2Fowa%2F';

const txt = async (p) => (await p.evaluate(() => document.body.innerText).catch(() => '')).replace(/\n+/g, ' | ');
async function vis(p, sel) {
  const l = p.locator(sel); const n = await l.count().catch(() => 0);
  for (let i = 0; i < n; i++) { const x = l.nth(i); if (await x.isVisible().catch(() => false)) return x; }
  return null;
}

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-li-bought', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto(ENTRY, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    for (let step = 0; step < 16; step++) {
      const t = await txt(p);
      log('STEP', step, p.url(), '|', t.slice(0, 200));
      await p.screenshot({ path: `/tmp/ol-${step}.png` }).catch(() => {});
      if (/outlook\.live\.com\/mail/.test(p.url())) { log('IN_MAIL'); break; }
      // "Help us protect your account" -> Skip for now
      if (/help us protect/i.test(t)) {
        const s = await vis(p, '#iShowSkip, a:has-text("Skip for now"), button:has-text("Skip for now")');
        if (s) { await s.click().catch(() => {}); await p.waitForTimeout(3000); continue; }
      }
      // Stay signed in? -> No, minimal
      if (/stay signed in/i.test(t)) {
        const no = await vis(p, '#idBtn_Back');
        if (no) await no.click().catch(() => {});
        else { const b = await vis(p, 'button:has-text("No")'); if (b) await b.click().catch(() => {}); }
        await p.waitForTimeout(4000); continue;
      }
      if (/passkey/i.test(t)) {
        const b = await vis(p, 'button:has-text("Not now"), a:has-text("Not now"), #idBtn_Back');
        if (b) { await b.click().catch(() => {}); await p.waitForTimeout(2500); continue; }
      }
      const pw = await vis(p, '#i0118, input[type=password], input[name=passwd]');
      if (pw) {
        await pw.click(); await pw.type(PASS, { delay: 35 });
        const btn = await vis(p, '#idSIButton9, button[type=submit]');
        if (btn) await btn.click(); else await pw.press('Enter');
        await p.waitForTimeout(8000); continue;
      }
      const em = await vis(p, '#i0116, input[type=email], input[name=loginfmt]');
      if (em) {
        await em.click(); await em.type(EMAIL, { delay: 30 });
        const btn = await vis(p, '#idSIButton9, button[type=submit]');
        if (btn) await btn.click(); else await em.press('Enter');
        await p.waitForTimeout(5000); continue;
      }
      // generic welcome/skip/cookie
      const sk = await vis(p, 'button:has-text("Skip"), a:has-text("Skip"), button:has-text("No thanks"), button:has-text("Maybe later"), button:has-text("Accept")');
      if (sk) { await sk.click().catch(() => {}); await p.waitForTimeout(3000); continue; }
      await p.waitForTimeout(2500);
    }
    const t = await txt(p);
    log('FINAL_URL', p.url());
    log('FINAL_TEXT', t.slice(0, 500));
    await p.screenshot({ path: '/tmp/ol-final.png' });

    if (/outlook\.live\.com/.test(p.url())) {
      // inbox / junk pass
      for (const folder of ['inbox', 'junkemail']) {
        await p.goto(`https://outlook.live.com/mail/0/${folder}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
        await p.waitForTimeout(9000);
        const ft = await txt(p);
        log(`FOLDER ${folder}`, p.url(), '|', ft.slice(0, 700));
        log(`LINKEDIN_IN_${folder}`, /linkedin/i.test(ft));
        await p.screenshot({ path: `/tmp/ol-${folder}.png` });
      }
    }
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
