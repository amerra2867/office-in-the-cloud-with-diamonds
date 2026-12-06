// Reach the Microsoft "Help protect your account" interrupt and inspect every escape hatch.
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
    // email
    let em = await vis(p, '#i0116, input[type=email]');
    if (em) { await em.fill(EMAIL); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(5000); }
    let pw = await vis(p, '#i0118, input[type=password]');
    if (pw) { await pw.fill(PASS); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(9000); }
    log('URL', p.url());
    log('TEXT', (await txt(p)).slice(0, 400));
    const dump = await p.evaluate(() => {
      const q = (s) => [...document.querySelectorAll(s)].map(e => ({ tag: e.tagName, text: (e.innerText || '').trim().slice(0, 80), id: e.id, name: e.name, href: e.getAttribute('href') || '', aria: e.getAttribute('aria-label') || '', vis: !!(e.offsetWidth || e.offsetHeight) }));
      const h = document.documentElement.innerHTML;
      const hits = [];
      for (const w of ['skip', 'not now', 'later', 'cancel', 'back', 'remind']) {
        let i = -1, n = 0;
        while ((i = h.toLowerCase().indexOf(w, i + 1)) !== -1 && n < 3) { hits.push(w + ': ' + h.slice(Math.max(0, i - 60), i + 80).replace(/\s+/g, ' ')); n++; }
      }
      return { buttons: q('button, [role=button], a'), inputs: q('input'), hits, title: document.title };
    });
    log('DUMP_BUTTONS', JSON.stringify(dump.buttons).slice(0, 2000));
    log('DUMP_INPUTS', JSON.stringify(dump.inputs).slice(0, 800));
    log('HTML_HITS', JSON.stringify(dump.hits).slice(0, 1800));
    await p.screenshot({ path: '/tmp/ol-int2.png' });

    // Escape
    await p.keyboard.press('Escape'); await p.waitForTimeout(2500);
    log('AFTER_ESC', p.url(), '|', (await txt(p)).slice(0, 200));
    if (/outlook\.live\.com/.test(p.url())) { log('ESCAPE_WORKED'); }
    else {
      // Back
      await p.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {});
      await p.waitForTimeout(4000);
      log('AFTER_BACK', p.url(), '|', (await txt(p)).slice(0, 250));
      const next = await vis(p, '#idSIButton9, button[type=submit]');
      if (next && /login\.live\.com/.test(p.url())) {
        await next.click().catch(() => {});
        await p.waitForTimeout(8000);
        log('AFTER_BACK_NEXT', p.url(), '|', (await txt(p)).slice(0, 250));
      }
      // Add email page: inspect cancel path only, do not submit
      if (/interrupt\/credentialaction/.test(p.url())) {
        const add = await vis(p, 'button:has-text("Add email"), input[type=submit][value*="Add" i]');
        if (add) {
          await add.click().catch(() => {}); await p.waitForTimeout(4000);
          log('ADD_EMAIL_PAGE', p.url(), '|', (await txt(p)).slice(0, 400));
          const b2 = await p.evaluate(() => [...document.querySelectorAll('button, a')].map(e => ({ t: (e.innerText || '').trim().slice(0, 50), id: e.id, href: e.getAttribute('href') || '' })));
          log('ADD_EMAIL_UI', JSON.stringify(b2).slice(0, 1200));
          await p.screenshot({ path: '/tmp/ol-addemail.png' });
        }
      }
    }
    await p.screenshot({ path: '/tmp/ol-int2-end.png' });
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
