// Phase 1: satisfy Microsoft's mandatory recovery-email gate on the Dario mailbox
// using the controlled Reaper mailbox, verify the code, and land in Dario's OWA inbox.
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
async function readNewestMSCode(p) {
  // refresh inbox, find newest Microsoft account/security mail, open it, return {code, subject}
  for (let attempt = 0; attempt < 8; attempt++) {
    await p.goto('https://outlook.live.com/mail/0/inbox', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(7000);
    const rows = await p.evaluate(() => [...document.querySelectorAll('[role=option]')].map(e => (e.innerText || '').replace(/\n+/g, ' | ').slice(0, 220)));
    const idx = rows.findIndex(r => /Microsoft account/i.test(r) && /code|verify|security|sign-in/i.test(r));
    log('MAIL_SCAN', attempt, 'rows', rows.length, 'msIdx', idx, '|', (rows[idx] || rows[0] || '').slice(0, 160));
    if (idx >= 0) {
      const row = p.locator('[role=option]').nth(idx);
      await row.click().catch(() => {});
      await p.waitForTimeout(4000);
      const body = await txt(p);
      await p.screenshot({ path: '/tmp/reaper-mscode.png' });
      const m = body.match(/(?:code|Code)[^0-9]{0,60}(\d{6,8})/) || body.match(/\b(\d{7})\b/);
      log('MS_MAIL_BODY', body.slice(0, 500));
      if (m) return { code: m[1], subject: rows[idx] };
    }
    await p.waitForTimeout(7000);
  }
  return null;
}
(async () => {
  let ctxA, ctxB;
  try {
    // Context A: Dario login + add-email page
    ctxA = await chromium.launchPersistentContext('/home/isomux/.pw-li-bought', {
      headless: false, channel: 'chrome', viewport: null, timeout: 45000,
      proxy: { server: 'http://127.0.0.1:8899' }, args: ['--no-first-run', '--no-default-browser-check'],
    });
    const a = ctxA.pages()[0] || await ctxA.newPage();
    a.setDefaultTimeout(30000);
    await a.goto(ENTRY, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await a.waitForTimeout(4000);
    let em = await vis(a, '#i0116, input[type=email]');
    if (em) { await em.fill(EMAIL); await (await vis(a, '#idSIButton9, button[type=submit]')).click(); await a.waitForTimeout(5000); }
    let pw = await vis(a, '#i0118, input[type=password]');
    if (pw) { await pw.fill(PASS); await (await vis(a, '#idSIButton9, button[type=submit]')).click(); await a.waitForTimeout(9000); }
    log('A_URL', a.url());
    const add = await vis(a, 'button:has-text("Add email")');
    if (!add) { log('NO_ADD_BUTTON', (await txt(a)).slice(0, 300)); throw new Error('add email button missing'); }
    await add.click();
    await a.waitForTimeout(4000);
    log('A_ADD_PAGE', a.url(), '|', (await txt(a)).slice(0, 300));
    const ae = await vis(a, 'input[type=email], input[name=email], #i0116, input[type=text]');
    if (!ae) throw new Error('no email input on add page');
    await ae.fill(RECOVERY);
    const nxt = await vis(a, '#idSIButton9, button[type=submit], button:has-text("Next")');
    if (nxt) await nxt.click(); else await ae.press('Enter');
    await a.waitForTimeout(7000);
    log('A_AFTER_ADD', a.url(), '|', (await txt(a)).slice(0, 400));
    await a.screenshot({ path: '/tmp/dario-after-add.png' });

    // Context B: Reaper inbox -> newest Microsoft code
    ctxB = await chromium.launchPersistentContext('/home/isomux/.pw-hotmail', {
      headless: false, channel: 'chrome', viewport: null, timeout: 45000,
      proxy: { server: 'http://127.0.0.1:8899' }, args: ['--no-first-run', '--no-default-browser-check'],
    });
    const b = ctxB.pages()[0] || await ctxB.newPage();
    b.setDefaultTimeout(30000);
    const found = await readNewestMSCode(b);
    if (!found) { log('NO_MS_CODE'); throw new Error('no Microsoft code mail'); }
    log('FOUND_CODE', found.code);

    // Back to A: enter code if asked
    const codeInput = await vis(a, 'input[type=text], input[name=code], input[inputmode=numeric]');
    if (codeInput) {
      await codeInput.fill(String(found.code));
      const nb = await vis(a, '#idSIButton9, button[type=submit], button:has-text("Next"), button:has-text("Verify")');
      if (nb) await nb.click(); else await codeInput.press('Enter');
      await a.waitForTimeout(9000);
      log('A_AFTER_CODE', a.url(), '|', (await txt(a)).slice(0, 400));
      await a.screenshot({ path: '/tmp/dario-after-code.png' });
    } else {
      log('A_NO_CODE_INPUT', (await txt(a)).slice(0, 400));
    }
    // wait for OWA
    for (let i = 0; i < 8; i++) {
      await a.waitForTimeout(5000);
      log('A_WAIT', i, a.url(), '|', (await txt(a)).slice(0, 180));
      if (/outlook\.live\.com\/mail/.test(a.url())) break;
    }
    await a.screenshot({ path: '/tmp/dario-final.png' });
    const c = await ctxA.cookies();
    log('AUTH_A', c.filter(x => /MSPAuth|RPSSecAuth|ANON|NAP/.test(x.name)).map(x => x.name + '@' + x.domain).join(','));
  } catch (e) { log('ERR', e.message); }
  if (ctxA) await ctxA.close().catch(() => {});
  if (ctxB) await ctxB.close().catch(() => {});
  log('DONE');
})();
