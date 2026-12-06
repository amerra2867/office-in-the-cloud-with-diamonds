// Phase 4: robust add-email submit, code read, split-box entry, OWA landing.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const EMAIL = 'DarioPaul564@hotmail.com', PASS = 'Kmt8C5tDsF';
const RECOVERY = 'Reaper-Mission62@hotmail.com';
const ENTRY = 'https://login.live.com/login.srf?wa=wsignin1.0&wreply=https%3A%2F%2Foutlook.live.com%2Fowa%2F';
const txt = async (p) => (await p.evaluate(() => document.body.innerText).catch(() => '')).replace(/\n+/g, ' | ');
async function vis(p, sel) {
  const l = p.locator(sel); const n = await l.count().catch(() => 0);
  for (let i = 0; i < n; i++) { const x = l.nth(i); if (await x.isVisible().catch(() => false)) return x; }
  return null;
}
async function newestMSCode(p) {
  for (let attempt = 0; attempt < 8; attempt++) {
    await p.goto('https://outlook.live.com/mail/0/inbox', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(7000);
    const rows = await p.evaluate(() => [...document.querySelectorAll('[role=option]')].map(e => (e.innerText || '').replace(/\n+/g, ' | ').slice(0, 240)));
    const idx = rows.findIndex(r => /Microsoft account/i.test(r) && /code/i.test(r));
    log('SCAN', attempt, 'msIdx', idx, '|', (rows[idx] || '').slice(0, 180));
    if (idx >= 0) {
      await p.locator('[role=option]').nth(idx).click().catch(() => {});
      await p.waitForTimeout(5000);
      const body = await txt(p);
      const re = /(\d{6})/g; let m, cands = [];
      while ((m = re.exec(body))) { cands.push({ code: m[1], ctx: body.slice(Math.max(0, m.index - 80), m.index + 90) }); }
      log('CANDS', JSON.stringify(cands.slice(0, 8)).slice(0, 1800));
      const hit = cands.find(c => /code/i.test(c.ctx)) || cands[0];
      if (hit) return hit.code;
    }
    await p.waitForTimeout(6000);
  }
  return null;
}
(async () => {
  let ctxA, ctxB;
  try {
    ctxA = await chromium.launchPersistentContext('/home/isomux/.pw-li-bought', {
      headless: false, channel: 'chrome', viewport: null, timeout: 45000,
      proxy: { server: 'http://127.0.0.1:8899' }, args: ['--no-first-run', '--no-default-browser-check'],
    });
    const a = ctxA.pages()[0] || await ctxA.newPage();
    a.setDefaultTimeout(30000);
    await a.goto(ENTRY, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await a.waitForTimeout(4000);
    let t = await txt(a);
    if (!/Help protect|Enter your code|outlook\.live\.com\/mail/.test(t + a.url())) {
      const em = await vis(a, '#i0116, input[type=email]');
      if (em) { await em.fill(EMAIL); await (await vis(a, '#idSIButton9, button[type=submit]')).click(); await a.waitForTimeout(5000); }
      const pw = await vis(a, '#i0118, input[type=password]');
      if (pw) { await pw.fill(PASS); await (await vis(a, '#idSIButton9, button[type=submit]')).click(); await a.waitForTimeout(9000); }
    }
    t = await txt(a);
    log('STATE1', a.url(), '|', t.slice(0, 180));
    if (/Help protect/i.test(t) && !/Add an email address/i.test(t)) {
      const add = await vis(a, 'button:has-text("Add email")');
      if (add) { await add.click(); await a.waitForTimeout(5000); }
    }
    t = await txt(a);
    log('STATE2', a.url(), '|', t.slice(0, 240));
    const dom = await a.evaluate(() => {
      const q = (s) => [...document.querySelectorAll(s)].map(e => ({ html: e.outerHTML.slice(0, 200), vis: !!(e.offsetWidth || e.offsetHeight), rect: (r => ({ x: r.x, y: r.y, w: r.width, h: r.height }))(e.getBoundingClientRect()) }));
      return { inputs: q('input'), buttons: q('button, input[type=submit]') };
    });
    log('DOM_IN', JSON.stringify(dom.inputs).slice(0, 1800));
    log('DOM_BTN', JSON.stringify(dom.buttons).slice(0, 1800));
    const ae = await vis(a, 'input[type=email], input[name=email], #i0116, input[type=text]');
    if (!ae) throw new Error('no email input');
    await ae.click(); await ae.fill(RECOVERY);
    log('FILLED_VALUE', await ae.inputValue().catch(() => '?'));
    await a.waitForTimeout(1000);
    await a.keyboard.press('Enter').catch(() => {});
    await a.waitForTimeout(4000);
    t = await txt(a);
    log('AFTER_ENTER', a.url(), '|', t.slice(0, 240));
    if (/Add an email address/i.test(t)) {
      const nextInput = await vis(a, 'input[type=submit]');
      if (nextInput) await nextInput.click().catch(() => {});
      else {
        const nb = a.getByRole('button', { name: /next/i }).first();
        if (await nb.count()) await nb.click().catch(() => {});
      }
      await a.waitForTimeout(6000);
      t = await txt(a);
      log('AFTER_NEXT', a.url(), '|', t.slice(0, 240));
    }
    // poll for code page
    for (let i = 0; i < 8 && !/Enter your code/i.test(t); i++) { await a.waitForTimeout(4000); t = await txt(a); log('POLL', i, a.url(), '|', t.slice(0, 160)); }
    if (!/Enter your code/i.test(t)) throw new Error('never reached code page');
    await a.screenshot({ path: '/tmp/dario-codepage.png' });

    ctxB = await chromium.launchPersistentContext('/home/isomux/.pw-hotmail', {
      headless: false, channel: 'chrome', viewport: null, timeout: 45000,
      proxy: { server: 'http://127.0.0.1:8899' }, args: ['--no-first-run', '--no-default-browser-check'],
    });
    const b = ctxB.pages()[0] || await ctxB.newPage();
    b.setDefaultTimeout(30000);
    const code = await newestMSCode(b);
    log('CODE', code);
    if (!code) throw new Error('no code');

    const boxes = a.locator('input[maxlength="1"]:visible');
    const n = await boxes.count().catch(() => 0);
    log('BOXES', n);
    if (n >= 6) {
      await boxes.first().click();
      await a.keyboard.type(String(code), { delay: 200 });
      await a.waitForTimeout(1500);
      let vals = await boxes.evaluateAll(els => els.map(e => e.value));
      log('VALS', JSON.stringify(vals));
      if (vals.join('') !== String(code)) {
        for (let i = 0; i < String(code).length; i++) { await boxes.nth(i).click(); await boxes.nth(i).fill(String(code)[i]); }
        await a.waitForTimeout(800);
        vals = await boxes.evaluateAll(els => els.map(e => e.value));
        log('VALS2', JSON.stringify(vals));
      }
      await a.waitForTimeout(1000);
      await a.keyboard.press('Enter').catch(() => {});
    } else {
      const box = await vis(a, 'input[type=text], input[name=code]');
      if (box) { await box.click(); await a.keyboard.type(String(code), { delay: 150 }); }
    }
    for (let i = 0; i < 14; i++) {
      await a.waitForTimeout(4000);
      t = await txt(a);
      log('WAIT', i, a.url(), t.length, '|', t.slice(0, 160));
      if (/stay signed in/i.test(t)) {
        const no = await vis(a, '#idBtn_Back'); if (no) await no.click().catch(() => {});
        else { const nb = await vis(a, 'button:has-text("No")'); if (nb) await nb.click().catch(() => {}); }
      }
      if (/outlook\.live\.com\/mail/.test(a.url()) && t.length > 100) break;
    }
    await a.screenshot({ path: '/tmp/dario-inbox4.png' });
    const c = await ctxA.cookies();
    log('AUTH', c.filter(x => /MSPAuth|RPSSecAuth|ANON|NAP/.test(x.name)).map(x => x.name + '@' + x.domain).join(','));
    log('TITLE', await a.title());
  } catch (e) { log('ERR', e.message); }
  if (ctxA) await ctxA.close().catch(() => {});
  if (ctxB) await ctxB.close().catch(() => {});
  log('DONE');
})();
