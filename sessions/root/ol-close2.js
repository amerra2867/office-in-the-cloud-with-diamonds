// Inspect and force-click the interrupt's hidden #close-button; see where it leads.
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
    if (pw) { await pw.fill(PASS); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(9000); }
    log('URL', p.url());
    const info = await p.evaluate(() => {
      const els = [...document.querySelectorAll('[aria-label="Close"], #close-button')];
      return els.map(e => {
        const s = getComputedStyle(e), r = e.getBoundingClientRect();
        return { html: e.outerHTML.slice(0, 300), rect: { x: r.x, y: r.y, w: r.width, h: r.height }, display: s.display, visibility: s.visibility, opacity: s.opacity, pointerEvents: s.pointerEvents, zIndex: s.zIndex };
      });
    });
    log('CLOSE_INFO', JSON.stringify(info));
    if (info.length) {
      const r = await p.evaluate(() => { const e = document.querySelector('#close-button'); if (!e) return 'none'; e.click(); return 'clicked'; });
      log('JS_CLICK', r);
      for (let i = 0; i < 6; i++) {
        await p.waitForTimeout(4000);
        log('AFTER', i, p.url(), '|', (await txt(p)).slice(0, 200));
        if (/outlook\.live\.com/.test(p.url())) break;
      }
      await p.screenshot({ path: '/tmp/ol-close2.png' });
    }
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
