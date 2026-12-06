// Login and boot OWA with the static CDN bypassing the proxy.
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
    proxy: { server: 'http://127.0.0.1:8899', bypass: 'res.public.onecdn.static.microsoft,*.static.microsoft' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  const fails = [];
  p.on('requestfailed', r => { if (!/google|doubleclick|adservice|facebook/.test(r.url())) fails.push('FAIL ' + (r.failure()?.errorText || '') + ' ' + r.url().slice(0, 130)); });
  try {
    await p.goto(ENTRY, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    let t = await txt(p);
    if (/Email or phone|Enter your password/i.test(t)) {
      const em = await vis(p, '#i0116, input[type=email]');
      if (em) { await em.fill(EMAIL); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(5000); }
      const pw = await vis(p, '#i0118, input[type=password]');
      if (pw) { await pw.fill(PASS); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(9000); }
    }
    t = await txt(p);
    log('AFTER_LOGIN', p.url(), '|', t.slice(0, 220));
    for (let i = 0; i < 12; i++) {
      await p.waitForTimeout(5000);
      t = await txt(p);
      log('WAIT', i, p.url(), t.length, '|', t.slice(0, 130));
      if (/stay signed in/i.test(t)) {
        const yes = await vis(p, '#idSIButton9'); if (yes) { await yes.click(); log('STAY_YES'); }
        await p.waitForTimeout(4000);
      }
      if (/outlook\.live\.com\/mail/.test(p.url()) && t.length > 200) break;
    }
    await p.screenshot({ path: '/tmp/dario-bypass-inbox.png' });
    log('TITLE', await p.title());
    log('TEXT', (await txt(p)).slice(0, 600));
    log('FAILS', JSON.stringify(fails.slice(0, 8)));
    const c = await ctx.cookies();
    log('COOKIES', c.filter(x => /MSPAuth|RPSSecAuth|ANON|NAP|__Host-MSAAUTH/.test(x.name)).map(x => x.name + ':' + x.expires).join(','));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
