// Enter the device code at microsoft.com/link and see whether password auth completes or hits the protect gate.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const CODE = 'EYXLTH5R';
const EMAIL = 'DarioPaul564@hotmail.com', PASS = 'Kmt8C5tDsF';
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
    await p.goto('https://www.microsoft.com/link', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    log('URL0', p.url(), '|', (await txt(p)).slice(0, 200));
    const ci = await vis(p, 'input#otc, input[name=otc], input[type=text]');
    if (ci) { await ci.fill(CODE); }
    const nb = await vis(p, '#idSIButton9, button[type=submit], button:has-text("Next")');
    if (nb) await nb.click();
    await p.waitForTimeout(5000);
    log('AFTER_CODE', p.url(), '|', (await txt(p)).slice(0, 250));
    for (let step = 0; step < 10; step++) {
      const t = await txt(p);
      log('STEP', step, p.url(), '|', t.slice(0, 220));
      await p.screenshot({ path: `/tmp/dev-${step}.png` });
      if (/interrupt\/credentialaction|help protect/i.test(t + p.url())) { log('INTERRUPT_SEEN'); break; }
      if (/wants to access|permissions|accept/i.test(t) && /consent|permission/i.test(t)) { log('CONSENT_SEEN'); break; }
      const pw = await vis(p, '#i0118, input[type=password]');
      if (pw) {
        await pw.fill(PASS);
        const b = await vis(p, '#idSIButton9, button[type=submit]');
        if (b) await b.click(); else await pw.press('Enter');
        await p.waitForTimeout(8000); continue;
      }
      const em = await vis(p, '#i0116, input[type=email]');
      if (em) {
        await em.fill(EMAIL);
        const b = await vis(p, '#idSIButton9, button[type=submit]');
        if (b) await b.click(); else await em.press('Enter');
        await p.waitForTimeout(5000); continue;
      }
      const stay = await vis(p, '#idBtn_Back');
      if (/stay signed in/i.test(t)) { if (stay) await stay.click(); await p.waitForTimeout(4000); continue; }
      const no = await vis(p, 'button:has-text("No, sign out"), button:has-text("No")');
      if (no) { await no.click().catch(() => {}); await p.waitForTimeout(3000); continue; }
      await p.waitForTimeout(3000);
    }
    log('FINAL', p.url(), '|', (await txt(p)).slice(0, 400));
    await p.screenshot({ path: '/tmp/dev-final.png' });
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
