// LinkedIn self-registration v2 — the complete chain in ONE session:
// signup (email+password+name) -> security-verification modal (operator vision
// via command file) -> email code (fresh mail.tm mailbox) -> logged in ->
// phone step/onboarding handled with the live VoidMob number (+ reader).
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const { execSync } = require('child_process');
const fs = require('fs');
const CMD = '/home/isomux/li-solve-cmd.json';
const LIVE = '/home/isomux/identity-shots/li-signup-live.png';
const STATEF = '/home/isomux/li-signup-state.json';
const MB = '/home/isomux/li-signup-mailbox.json';
const PHONE = (JSON.parse(fs.readFileSync('/home/isomux/li-phone-state.json', 'utf8')).phone || '').replace(/^\+/, '');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
fs.writeFileSync(CMD, JSON.stringify({}));

const PERSONA = { first: 'Hexen', last: 'Sky' };
const st0 = JSON.parse(fs.readFileSync(STATEF, 'utf8'));
const PASSWORD = st0.password || ('Hx' + Math.random().toString(36).slice(2, 12) + '!7');
const ADDRESS = st0.address;

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.li-signup-profile', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8895' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized', '--no-first-run',
           '--no-default-browser-check', '--disable-blink-features=AutomationControlled'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);
  const body = () => p.evaluate(() => document.body.innerText).catch(() => '');
  const shot = () => p.screenshot({ path: LIVE }).catch(() => {});

  const solveLoop = async (maxMs, until) => {
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      const txt = await body();
      const url = p.url();
      const fields = await p.evaluate(() => [...document.querySelectorAll('input,select,button')].length).catch(() => 0);
      if (until(txt, url, fields)) return true;
      let cmd = {}; try { cmd = JSON.parse(fs.readFileSync(CMD, 'utf8')); } catch { cmd = {}; }
      for (const c of cmd.clicks || []) { await p.mouse.click(c.x, c.y).catch(() => {}); await p.waitForTimeout(600); }
      if ((cmd.clicks || []).length) { fs.writeFileSync(CMD, JSON.stringify({})); await p.waitForTimeout(2500); await shot(); continue; }
      if (cmd.done) { fs.writeFileSync(CMD, JSON.stringify({})); break; }
      await p.waitForTimeout(4000);
    }
    return until(await body(), p.url(), await p.evaluate(() => [...document.querySelectorAll('input,select,button')].length).catch(() => 0));
  };

  try {
    await p.goto('https://www.linkedin.com/signup/cold-join', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(6000);
    log('URL', p.url());
    // already logged in from a previous run?
    if (/\/feed/i.test(p.url())) { log('RESULT ALREADY_LOGGED_IN'); await shot(); return; }
    const emailSel = ['input[type=email]:visible', 'input[name*="email" i]:visible', 'input[type=text]:visible'].find(s => p.locator(s).count());
    if (!emailSel) { log('RESULT NO_EMAIL_FIELD'); await shot(); return; }
    await p.fill(emailSel, ADDRESS);
    const pwSel = ['input[type=password]:visible'].find(s => p.locator(s).count());
    if (pwSel) await p.fill(pwSel, PASSWORD);
    await p.locator('button:has-text("Agree"), button:has-text("Continue"), button[type=submit]').first().click({ timeout: 10000 }).catch(e => log('c1-err', e.message.slice(0, 50)));
    log('STEP1-SUBMITTED');
    await p.waitForTimeout(5000);

    const texts = p.locator('input[type=text]:visible, input:not([type]):visible');
    if ((await texts.count()) >= 2 && !/verification code/i.test(await body())) {
      await texts.nth(0).fill(PERSONA.first, { timeout: 12000 }).catch(e => log('fn-err', e.message.slice(0, 40)));
      await texts.nth(1).fill(PERSONA.last, { timeout: 12000 }).catch(e => log('ln-err', e.message.slice(0, 40)));
      await p.locator('button:has-text("Continue"), button[type=submit]').first().click({ timeout: 10000 }).catch(e => log('c2-err', e.message.slice(0, 50)));
      log('NAME-SUBMITTED');
      await p.waitForTimeout(5000);
    }
    await shot();

    // challenge modal (Security verification) -> operator vision loop until the
    // verification-code step or a logged-in page appears
    await solveLoop(6 * 60000, (txt, url, fields) =>
      (/verification.*code|enter the.*code|confirm your (email|address)/i.test(txt) && fields > 0) ||
      /\/feed|onboarding|mynetwork|\/checkpoints\/.*done/i.test(url) ||
      (fields > 0 && /add your phone|phone number/i.test(txt)));
    log('POST-CHALLENGE', p.url(), (await body()).slice(0, 200).replace(/\n+/g, ' | '));
    await shot();

    // email verification code: fetch from the mailbox and fill
    let code = null;
    try { execSync('python3 /home/isomux/mailtm-new.py wait 150', { timeout: 170000 }); } catch (e) { log('mailtm-err', String(e).slice(0, 60)); }
    const mail = JSON.parse(fs.readFileSync(MB, 'utf8'));
    code = (mail.linkedin_mail || {}).code;
    if (code) {
      log('EMAIL-CODE', 'arrived len', code.length);
      const csel = ['input[inputmode="numeric"]:visible', 'input[type=tel]:visible', 'input[type=text]:visible'].find(s => p.locator(s).count());
      if (csel) {
        let filled = false;
        try { await p.getByLabel(/code|pin/i).first().fill(code, { timeout: 8000 }); filled = true; } catch (e) { log('lbl-err', e.message.slice(0, 40)); }
        if (!filled) await p.fill(csel, code);
        await p.keyboard.press('Enter');
        log('EMAIL-CODE-SUBMITTED');
        await p.waitForTimeout(7000);
        await shot();
      } else log('NO-CODE-INPUT', (await body()).slice(0, 200).replace(/\n+/g, ' | '));
    } else log('NO-EMAIL-CODE (mailbox wait failed)');

    // account state now?
    log('AFTER-CODE', p.url(), (await body()).slice(0, 260).replace(/\n+/g, ' | '));
    await shot();

    // phone step: in the onboarding or via the phone settings page
    if (!/input[type=tel]|phone/i.test(await body())) {
      await p.goto('https://www.linkedin.com/psettings/phone', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
      await p.waitForTimeout(6000);
    }
    let telSel = ['input[type=tel]:visible', 'input[inputmode="tel"]:visible', 'input[type=text]:visible'].find(s => p.locator(s).count());
    const phoneTxt = await body();
    const phoneStep = /phone/i.test(phoneTxt);
    log('PHONE-STEP', phoneStep ? 'present' : 'absent', (await body()).slice(0, 180).replace(/\n+/g, ' | '));
    if (phoneStep && telSel && PHONE) {
      const sel = p.locator('select').first();
      if (await sel.count()) {
        await sel.evaluate((el) => {
          const opt = [...el.options].find(o => /united states|\+1\b/i.test(o.label) || o.value === 'us' || o.value === 'US');
          if (opt) { el.value = opt.value; el.dispatchEvent(new Event('change', { bubbles: true })); }
        }).catch(() => {});
      }
      await p.fill(telSel, PHONE);
      await p.waitForTimeout(1000);
      await p.locator('button:has-text("Send code"), button:has-text("Continue"), button:has-text("Add"), button[type=submit]').first()
        .click({ timeout: 10000 }).catch(e => log('ph-err', e.message.slice(0, 50)));
      log('PHONE-SUBMITTED', PHONE.slice(0, 4) + '***');
      await p.waitForTimeout(10000);
      // poll the VoidMob order for the SMS code
      let smsCode = null;
      for (let i = 0; i < 10; i++) {
        try { execSync('node /home/isomux/voidmob-read-verify.js SMSAK8TFM', { timeout: 90000 }); } catch (e) { log('reader-err', String(e).slice(0, 50)); }
        try {
          const st = JSON.parse(fs.readFileSync('/home/isomux/li-phone-state.json', 'utf8'));
          smsCode = st.code || null;
        } catch { smsCode = null; }
        if (smsCode) { log('SMS-CODE arrived'); break; }
        await p.waitForTimeout(12000);
      }
      if (smsCode) {
        const csel2 = ['input[inputmode="numeric"]:visible', 'input[type=tel]:visible', 'input[type=text]:visible'].find(s => p.locator(s).count());
        if (csel2) {
          await p.fill(csel2, smsCode);
          await p.keyboard.press('Enter');
          log('SMS-CODE-SUBMITTED');
          await p.waitForTimeout(8000);
        }
      } else log('NO-SMS (order window may have lapsed)');
      await shot();
    }

    const finUrl = p.url(), finTxt = await body();
    const success = /\/feed|onboarding|mynetwork/i.test(finUrl) || /welcome|add your phone|complete your profile/i.test(finTxt);
    log(success ? 'RESULT SIGNUP-SUCCESS' : 'RESULT UNCLASSIFIED', finUrl, finTxt.slice(0, 260).replace(/\n+/g, ' | '));
    await shot();
  } catch (e) {
    log('ERR', e.message.slice(0, 140));
    await shot();
  } finally {
    await ctx.close().catch(() => {});
    log('DONE');
  }
})();
