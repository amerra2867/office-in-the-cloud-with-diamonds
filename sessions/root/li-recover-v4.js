// LinkedIn recovery v4 — the complete chain in ONE launch:
// /login (gate) -> [operator-vision solve loop if challenged] -> phone form ->
// VoidMob number (+15806085136, order SMSFPY670) -> SMS poll (VoidMob reader) ->
// code entry -> login form -> credentials -> classify. State: li-phone-state.json.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const { execSync } = require('child_process');
const fs = require('fs');
const CMD = '/home/isomux/li-solve-cmd.json';
const LIVE = '/home/isomux/identity-shots/li-gate-live.png';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE(), 'utf8')); } catch { return {}; } };
const STATEF = '/home/isomux/li-phone-state.json';
function STATE() { return STATEF; }
const sim = (args, timeoutMs) => execSync(`node /home/isomux/voidmob-read-verify.js ${args}`, { timeout: timeoutMs }).toString();

fs.writeFileSync(CMD, JSON.stringify({}));

(async () => {
  const cred = JSON.parse(fs.readFileSync('/home/isomux/identities/linkedin-bought.json', 'utf8'));
  const st = readState();
  const phone = (st.phone || '').replace(/^\+/, ''); // 15806085136
  log('PHONE-STAGED', phone.slice(0, 4) + '***', 'order', st.orderId);
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8899' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized', '--no-first-run',
           '--no-default-browser-check', '--disable-blink-features=AutomationControlled'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);
  const body = () => p.evaluate(() => document.body.innerText).catch(() => '');
  const shotLive = () => p.screenshot({ path: LIVE }).catch(() => {});
  try {
    await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(9000);
    log('URL', p.url());
    let fields = await p.evaluate(() => [...document.querySelectorAll('input,select,button')].length).catch(() => 0);
    let challenged = fields === 0 || /Quick security check/i.test(await body());
    log('STATE', challenged ? 'GATE-CHALLENGED' : 'form-or-login fields=' + fields);
    await shotLive();

    // solve loop (operator vision), auto-exits when fields appear
    let solved = !challenged;
    const t0 = Date.now();
    while (!solved && Date.now() - t0 < 8 * 60000) {
      let cmd = {};
      try { cmd = JSON.parse(fs.readFileSync(CMD, 'utf8')); } catch { cmd = {}; }
      fields = await p.evaluate(() => [...document.querySelectorAll('input,select,button')].length).catch(() => 0);
      if (fields > 0) { solved = true; log('AUTO-EXIT fields=' + fields); break; }
      for (const c of cmd.clicks || []) { await p.mouse.click(c.x, c.y).catch(() => {}); await p.waitForTimeout(600); }
      if ((cmd.clicks || []).length) log('APPLIED', cmd.clicks.length);
      if (cmd.done) { solved = fields > 0; log('cmd done, fields=' + fields); fs.writeFileSync(CMD, JSON.stringify({})); break; }
      if ((cmd.clicks || []).length) { fs.writeFileSync(CMD, JSON.stringify({})); await p.waitForTimeout(3000); await shotLive(); continue; }
      await p.waitForTimeout(4000);
    }
    log('SOLVE', solved ? 'passed' : 'timeout');

    // phone form: country select (United States) + number + Continue
    const txt = await body();
    log('PRE-PHONE', txt.slice(0, 200).replace(/\n+/g, ' | '));
    const sel = p.locator('select').first();
    if (await sel.count()) {
      const ok = await sel.evaluate((el) => {
        const opt = [...el.options].find(o => /united states|\+1\b|US$/i.test(o.label) || o.value === 'us' || o.value === 'US');
        if (opt) { el.value = opt.value; el.dispatchEvent(new Event('change', { bubbles: true })); return opt.label.slice(0, 40); }
        return null;
      }).catch(() => null);
      log('COUNTRY', ok || 'no US option matched');
    }
    await p.waitForTimeout(2000);
    let filled = false;
    try {
      const lbl = p.getByLabel(/phone number/i).first();
      if (await lbl.count()) { await lbl.fill(phone, { timeout: 12000 }); filled = true; log('FILL via label'); }
    } catch (e) { log('label fill err', e.message.slice(0, 50)); }
    if (!filled) {
      const telSel = ['input[type=tel]:visible', 'input[inputmode="tel"]:visible', 'input[name*="phone" i]:visible', 'input[type=text]:visible']
        .find(s => p.locator(s).count());
      if (!telSel) { log('RESULT NO_TEL_INPUT'); await shotLive(); return; }
      await p.fill(telSel, phone);
    }
    await p.waitForTimeout(1200);
    await p.locator('button:has-text("Continue"), button[type=submit]').first()
      .click({ timeout: 10000 }).catch(e => log('cont-err', e.message.slice(0, 60)));
    log('PHONE-SUBMITTED');
    fs.writeFileSync(STATEF, JSON.stringify({ ...st, stage: 'code_sent', at: new Date().toISOString() }));
    await p.waitForTimeout(6000);
    await shotLive();

    // SMS poll via the VoidMob reader (max ~8 min); accept only a code DIFFERENT from any stale one
    let prevCode = null;
    try { prevCode = fs.readFileSync('/tmp/voidmob-code.txt', 'utf8').trim(); } catch { prevCode = null; }
    if (prevCode) log('STALE-CODE-SET aside');
    let code = null;
    for (let i = 0; i < 16; i++) {
      await p.waitForTimeout(15000);
      try { sim('', 90000); } catch (e) { log('reader-err', String(e).slice(0, 50)); }
      try { code = fs.readFileSync('/tmp/voidmob-code.txt', 'utf8').trim(); } catch { code = null; }
      if (code && prevCode && code === prevCode) { code = null; log('POLL', i + 1, 'same as stale - waiting for the fresh one'); continue; }
      if (code) { log('CODE-ARRIVED len', code.length); break; }
      log('POLL', i + 1);
    }
    if (!code) { log('RESULT NO_SMS'); await shotLive(); return; }

    // enter the code
    // robust code entry: wait for any input to appear, dump, then fill by label or position
    let codeSel = null;
    for (let i = 0; i < 30 && !codeSel; i++) {
      await p.waitForTimeout(2000);
      codeSel = ['input[inputmode="numeric"]:visible', 'input[type=tel]:visible', 'input[type=text]:visible', 'form input:visible']
        .find(s => p.locator(s).count());
      if (!codeSel) log('waiting for code input', i + 1, (await body()).slice(0, 110).replace(/\n+/g, ' | '));
    }
    if (!codeSel) {
      log('FIELDS', await p.evaluate(() => [...document.querySelectorAll('input,select,button')].map(el => el.tagName + ':' + (el.type || '') + ':' + (el.id || '-')).slice(0, 15)).catch(() => []));
      log('RESULT NO_CODE_INPUT'); await shotLive(); return;
    }
    log('CODE-INPUT-SEL', codeSel);
    let codeFilled = false;
    try {
      const lbl = p.getByLabel(/code/i).first();
      if (await lbl.count()) { await lbl.fill(code, { timeout: 10000 }); codeFilled = true; log('CODE-FILL via label'); }
    } catch (e) { log('code label err', e.message.slice(0, 40)); }
    if (!codeFilled) await p.fill(codeSel, code);
    await p.waitForTimeout(1000);
    await p.keyboard.press('Enter');
    log('CODE-SUBMITTED (Enter)');
    await p.waitForTimeout(9000);
    await p.waitForTimeout(9000);
    await shotLive();

    // login form (post-gate) -> credentials
    const hasLogin = await p.locator('#session_key').count();
    log('LOGIN-FORM', hasLogin ? 'present' : 'absent', p.url());
    if (hasLogin) {
      await p.fill('#session_key', cred.login_email);
      await p.fill('#session_password', cred.password);
      await p.click('button[type=submit]');
      log('CREDENTIALS-SUBMITTED');
      await p.waitForTimeout(9000);
    }
    const finUrl = p.url(), finBody = await body();
    log('FINAL', finUrl, finBody.slice(0, 180).replace(/\n+/g, ' | '));
    if (!/checkpoint|challenge/i.test(finUrl) && (/\/feed/i.test(finUrl) || /Start a post/i.test(finBody))) {
      log('RESULT RECOVERED');
      await shotLive();
    } else {
      log('RESULT UNCLASSIFIED', finBody.slice(0, 250));
      await shotLive();
    }
  } catch (e) {
    log('ERR', e.message.slice(0, 140));
    await shotLive();
  } finally {
    await ctx.close().catch(() => {});
    log('DONE');
  }
})();
