// Re-login to Dario (recovery now verified), choose Stay signed in = Yes, then load OWA with diagnostics.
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
    proxy: { server: 'http://127.0.0.1:8899' }, args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  const fails = [];
  p.on('requestfailed', r => { if (!/google|doubleclick|adservice|facebook/.test(r.url())) fails.push('FAIL ' + (r.failure()?.errorText || '') + ' ' + r.url().slice(0, 140)); });
  p.on('response', r => { if (r.status() >= 400 && /outlook|office|microsoft|live\.com/.test(r.url())) fails.push('HTTP ' + r.status() + ' ' + r.url().slice(0, 140)); });
  try {
    await p.goto(ENTRY, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    let t = await txt(p);
    if (/Email or phone|Enter your password/i.test(t)) {
      const em = await vis(p, '#i0116, input[type=email]');
      if (em) { await em.fill(EMAIL); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(5000); }
      const pw = await vis(p, '#i0118, input[type=password]');
      if (pw) { await pw.fill(PASS); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(9000); }
      t = await txt(p);
    }
    log('AFTER_LOGIN', p.url(), '|', t.slice(0, 260));
    if (/Stay signed in/i.test(t)) {
      const yes = await vis(p, '#idSIButton9');
      if (yes) { await yes.click(); log('STAY_YES'); } else { const y = await vis(p, 'button:has-text("Yes")'); if (y) await y.click(); }
      await p.waitForTimeout(8000);
    }
    t = await txt(p);
    log('AFTER_YES', p.url(), '|', t.slice(0, 260));
    // if still interrupt, report
    if (/Help protect|Add an email/i.test(t)) { log('STILL_INTERRUPT'); throw new Error('interrupt'); }
    for (let i = 0; i < 10; i++) {
      await p.waitForTimeout(5000);
      t = await txt(p);
      log('OWA_WAIT', i, p.url(), t.length, '|', t.slice(0, 140));
      if (/outlook\.live\.com\/mail/.test(p.url()) && t.length > 150) break;
    }
    await p.screenshot({ path: '/tmp/dario-owa-yes.png' });
    if (!/outlook\.live\.com\/mail/.test(p.url()) || (await txt(p)).length < 150) {
      log('RETRY_INBOX');
      await p.goto('https://outlook.live.com/mail/0/inbox', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(e => log('RETRY_ERR', e.message));
      for (let i = 0; i < 10; i++) { await p.waitForTimeout(5000); t = await txt(p); log('RETRY_WAIT', i, p.url(), t.length, '|', t.slice(0, 140)); if (t.length > 150 && /outlook\.live\.com\/mail/.test(p.url())) break; }
      await p.screenshot({ path: '/tmp/dario-owa-retry.png' });
    }
    const c = await ctx.cookies();
    log('COOKIES', c.filter(x => /MSPAuth|RPSSecAuth|ANON|NAP|__Host-MSAAUTH/.test(x.name)).map(x => x.name + '@' + x.domain + ':exp=' + x.expires).join(','));
    log('FAILS', JSON.stringify(fails.slice(0, 12)));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
