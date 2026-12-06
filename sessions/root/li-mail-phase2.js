// Phase 2: complete the 6-digit code entry (typed into the split boxes) and land in Dario's OWA.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const EMAIL = 'DarioPaul564@hotmail.com', PASS = 'Kmt8C5tDsF';
const CODE = process.argv[2] || '382730';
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
  try {
    await p.goto(ENTRY, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(5000);
    let t = await txt(p);
    log('OPEN', p.url(), '|', t.slice(0, 250));
    if (/Enter your password|Email or phone/i.test(t)) {
      const em = await vis(p, '#i0116, input[type=email]');
      if (em) { await em.fill(EMAIL); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(5000); }
      const pw = await vis(p, '#i0118, input[type=password]');
      if (pw) { await pw.fill(PASS); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(9000); }
      t = await txt(p);
      log('AFTER_LOGIN', p.url(), '|', t.slice(0, 250));
    }
    if (/Enter your code|code we sent/i.test(t)) {
      const boxes = p.locator('input[maxlength="1"]:visible, input[inputmode="numeric"]:visible');
      const n = await boxes.count().catch(() => 0);
      log('CODE_BOXES', n);
      if (n > 0) {
        await boxes.first().click();
        await p.keyboard.type(String(CODE), { delay: 150 });
      } else {
        const box = await vis(p, 'input[type=text], input[name=code], input[inputmode=numeric]');
        if (box) { await box.click(); await box.fill(String(CODE)); }
      }
      log('TYPED', CODE);
      await p.waitForTimeout(3000);
      await p.keyboard.press('Enter').catch(() => {});
      await p.waitForTimeout(9000);
      t = await txt(p);
      log('AFTER_CODE', p.url(), '|', t.slice(0, 350));
      await p.screenshot({ path: '/tmp/dario-code2.png' });
    }
    for (let i = 0; i < 10; i++) {
      await p.waitForTimeout(5000);
      t = await txt(p);
      log('WAIT', i, p.url(), t.length, '|', t.slice(0, 160));
      if (/outlook\.live\.com\/mail/.test(p.url()) && t.length > 80) break;
    }
    await p.screenshot({ path: '/tmp/dario-inbox-final.png' });
    const c = await ctx.cookies();
    log('AUTH', c.filter(x => /MSPAuth|RPSSecAuth|ANON|NAP/.test(x.name)).map(x => x.name + '@' + x.domain).join(','));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
