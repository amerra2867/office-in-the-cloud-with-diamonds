// FINAL: Dario OWA (proxy + CDN bypass) + LinkedIn OTP login, read code, confirm /feed.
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
async function mailLogin(p) {
  await p.goto(ENTRY, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(4000);
  let t = await txt(p);
  if (/Email or phone|Enter your password/i.test(t)) {
    const em = await vis(p, '#i0116, input[type=email]');
    if (em) { await em.fill(EMAIL); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(5000); }
    const pw = await vis(p, '#i0118, input[type=password]');
    if (pw) { await pw.fill(PASS); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(9000); }
  }
  for (let i = 0; i < 10; i++) {
    t = await txt(p);
    if (/stay signed in/i.test(t)) { const y = await vis(p, '#idSIButton9'); if (y) await y.click().catch(() => {}); await p.waitForTimeout(4000); }
    if (/outlook\.live\.com\/mail/.test(p.url()) && t.length > 150) break;
    await p.waitForTimeout(4000);
  }
  await p.screenshot({ path: '/tmp/final-mail-inbox.png' });
  log('MAIL_STATE', p.url(), '|', (await txt(p)).slice(0, 220));
}
async function linkedInMail(p) {
  for (let attempt = 0; attempt < 8; attempt++) {
    for (const folder of ['inbox', 'junkemail']) {
      await p.goto(`https://outlook.live.com/mail/0/${folder}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(6000);
      const rows = await p.evaluate(() => [...document.querySelectorAll('[role=option]')].map(e => (e.innerText || '').replace(/\n+/g, ' | ').slice(0, 240)));
      const idx = rows.findIndex(r => /linkedin/i.test(r));
      log('LI_MAIL_SCAN', attempt, folder, 'rows', rows.length, 'idx', idx, '|', (rows[idx] || rows[0] || '').slice(0, 170));
      if (idx >= 0) {
        await p.locator('[role=option]').nth(idx).click().catch(() => {});
        await p.waitForTimeout(4000);
        const body = await txt(p);
        await p.screenshot({ path: '/tmp/final-li-mail.png' });
        const re = /(\d{6})/g; let m, cands = [];
        while ((m = re.exec(body))) cands.push({ code: m[1], ctx: body.slice(Math.max(0, m.index - 80), m.index + 100) });
        log('LI_CANDS', JSON.stringify(cands.slice(0, 8)).slice(0, 1800));
        const hit = cands.find(c => /code|verification|sign in/i.test(c.ctx)) || cands[0];
        if (hit) return hit.code;
      }
    }
    await p.waitForTimeout(6000);
  }
  return null;
}
(async () => {
  let ctxM, ctxL;
  try {
    // 1) mail session
    ctxM = await chromium.launchPersistentContext('/home/isomux/.pw-li-bought', {
      headless: false, channel: 'chrome', viewport: null, timeout: 45000,
      proxy: { server: 'http://127.0.0.1:8899', bypass: 'res.public.onecdn.static.microsoft,*.static.microsoft' },
      args: ['--no-first-run', '--no-default-browser-check'],
    });
    const m = ctxM.pages()[0] || await ctxM.newPage();
    m.setDefaultTimeout(30000);
    await mailLogin(m);

    // 2) LinkedIn login
    ctxL = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
      headless: false, channel: 'chrome', viewport: null, timeout: 45000,
      proxy: { server: 'http://127.0.0.1:8899' },
      args: ['--no-first-run', '--no-default-browser-check'],
    });
    const l = ctxL.pages()[0] || await ctxL.newPage();
    l.setDefaultTimeout(30000);
    await l.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await l.waitForTimeout(4000);
    log('LI_PAGE', l.url(), '|', (await txt(l)).slice(0, 180));
    const le = await vis(l, 'input[type=email], #username');
    const lp = await vis(l, 'input[type=password], #password');
    if (le && lp) {
      await le.fill(EMAIL); await l.waitForTimeout(500);
      await lp.fill(PASS); await l.waitForTimeout(500);
      const sub = l.locator('button[type=submit]:visible, button[data-id="sign-in-form__submit-btn"]:visible').first();
      if (await sub.count()) await sub.click(); else await lp.press('Enter');
    } else {
      log('LI_NO_FORM');
    }
    await l.waitForTimeout(12000);
    let t = await txt(l);
    log('LI_AFTER', l.url(), '|', t.slice(0, 400));
    await l.screenshot({ path: '/tmp/final-li-after-login.png' });

    if (!/sent a code|verification code|input.*code/i.test(t) && !/checkpoint|challenge/i.test(l.url())) {
      log('LI_NO_OTP', l.url());
    } else {
      const code = await linkedInMail(m);
      log('LI_CODE', code);
      if (!code) throw new Error('no LinkedIn code mail');
      await l.bringToFront();
      const inputs = l.locator('input:visible');
      const nInputs = await inputs.count();
      log('LI_INPUTS', nInputs);
      let filled = false;
      for (let i = 0; i < nInputs; i++) {
        const el = inputs.nth(i);
        const type = await el.getAttribute('type').catch(() => '');
        if (type === 'text' || type === 'tel' || type === 'number' || type === null) {
          await el.fill(String(code)).catch(() => {});
          filled = true; break;
        }
      }
      if (!filled) { log('LI_NO_TEXT_INPUT'); }
      const sb = await vis(l, 'button[type=submit], button:has-text("Submit"), button:has-text("Verify")');
      if (sb) await sb.click().catch(() => {}); else await l.keyboard.press('Enter').catch(() => {});
      await l.waitForTimeout(14000);
      t = await txt(l);
      log('LI_SUBMIT', l.url(), '|', t.slice(0, 400));
      await l.screenshot({ path: '/tmp/final-li-submit.png' });
    }
    // 3) settle, handle interstitials minimally
    for (let i = 0; i < 10; i++) {
      t = await txt(l);
      if (/feed/i.test(l.url())) break;
      if (/add a phone|phone number/i.test(t) && /verify/i.test(t)) { log('LI_PHONE_WALL'); break; }
      const skip = await vis(l, 'button:has-text("Skip"), button:has-text("Not now"), button:has-text("Maybe later")');
      if (skip) { await skip.click().catch(() => {}); await l.waitForTimeout(3000); }
      await l.waitForTimeout(4000);
      log('LI_SETTLE', i, l.url(), '|', t.slice(0, 150));
    }
    await l.screenshot({ path: '/tmp/li-feed-final.png' });
    const c = await ctxL.cookies('https://www.linkedin.com');
    log('HAS_LI_AT', c.some(x => x.name === 'li_at'));
    log('LI_FINAL_URL', l.url());
    log('LI_FINAL_TITLE', await l.title());
    log('LI_FINAL_TEXT', (await txt(l)).slice(0, 600));
  } catch (e) { log('ERR', e.message); }
  if (ctxM) await ctxM.close().catch(() => {});
  if (ctxL) await ctxL.close().catch(() => {});
  log('DONE');
})();
