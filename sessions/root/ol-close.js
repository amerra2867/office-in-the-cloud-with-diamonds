// Click the interrupt's Close and see whether sign-in completes to OWA.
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
    const em = await vis(p, '#i0116, input[type=email]');
    if (em) { await em.fill(EMAIL); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(5000); }
    const pw = await vis(p, '#i0118, input[type=password]');
    if (pw) { await pw.fill(PASS); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(8000); }
    log('PRE_CLOSE', p.url(), '|', (await txt(p)).slice(0, 200));
    const close = await vis(p, '#close-button');
    if (close) { await close.click(); log('CLICKED_CLOSE'); }
    else log('NO_CLOSE');
    for (let i = 0; i < 8; i++) {
      await p.waitForTimeout(5000);
      log('AFTER', i, p.url(), '|', (await txt(p)).slice(0, 200));
      if (/outlook\.live\.com\/mail/.test(p.url())) break;
    }
    await p.screenshot({ path: '/tmp/ol-after-close.png' });
    if (/outlook\.live\.com/.test(p.url())) {
      for (let i = 0; i < 8; i++) {
        await p.waitForTimeout(5000);
        const t = await txt(p);
        log('APP', i, p.url(), t.length);
        if (t.length > 100) break;
      }
      log('APP_TEXT', (await txt(p)).slice(0, 1000));
      await p.screenshot({ path: '/tmp/ol-after-close-app.png' });
    }
    const c = await ctx.cookies();
    const auth = c.filter(x => /MSPAuth|RPSSecAuth|CkTst|ANON|NAP|MSPVis|OParams/.test(x.name)).map(x => x.name + '@' + x.domain);
    log('AUTH_COOKIES', JSON.stringify(auth));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
