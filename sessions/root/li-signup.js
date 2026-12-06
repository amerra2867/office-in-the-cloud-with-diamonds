// LinkedIn SELF-REGISTRATION — one clean session, the cheap road (Road A').
// Persona: coherent with the office family (X: Hexen Sky / @hexenc3e916).
// Flow: /start/join -> email+password -> name -> email code (mail.tm) ->
// (phone if offered -> VoidMob number + reader) -> logged in. Screenshots at
// every step. Challenge solve loop = operator vision via command file.
// No relaunches; if a step mis-identifies, it stops with evidence.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const CMD = '/home/isomux/li-solve-cmd.json';
const LIVE = '/home/isomux/identity-shots/li-signup-live.png';
const STATEF = '/home/isomux/li-signup-state.json';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const readState = () => { try { return JSON.parse(fs.readFileSync(STATEF, 'utf8')); } catch { return {}; } };
fs.writeFileSync(CMD, JSON.stringify({}));

const PERSONA = { first: 'Hexen', last: 'Sky' };
const PASSWORD = 'Hx' + Math.random().toString(36).slice(2, 12) + '!7';

(async () => {
  const mail = JSON.parse(fs.readFileSync('/home/isomux/li-signup-mailbox.json', 'utf8'));
  fs.writeFileSync(STATEF, JSON.stringify({ stage: 'starting', address: mail.address, password: PASSWORD, at: new Date().toISOString() }));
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
  try {
    await p.goto('https://www.linkedin.com/signup/cold-join', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(6000);
    log('URL', p.url());
    log('BODY', (await body()).slice(0, 200).replace(/\n+/g, ' | '));
    await shot();

    // step: email + password (LinkedIn's two-field start)
    const emailSel = ['input[type=email]:visible', 'input[name*="email" i]:visible', 'input[type=text]:visible'].find(s => p.locator(s).count());
    if (!emailSel) { log('RESULT NO_EMAIL_FIELD'); await shot(); return; }
    await p.fill(emailSel, mail.address);
    // find a password field on the same step; if absent, Continue first
    let pwSel = ['input[type=password]:visible'].find(s => p.locator(s).count());
    if (pwSel) { await p.fill(pwSel, PASSWORD); }
    const c1 = p.locator('button:has-text("Continue"), button:has-text("Agree"), button[type=submit]').first();
    await c1.click({ timeout: 10000 }).catch(e => log('c1-err', e.message.slice(0, 60)));
    log('STEP1-SUBMITTED');
    await p.waitForTimeout(5000);
    await shot();

    // step: name (first/last)
    const nameInputs = p.locator('input:visible').filter({ hasNot: p.locator('xpath=self::input[@type="hidden"]') });
    const texts = p.locator('input[type=text]:visible, input:not([type]):visible');
    const nCount = await texts.count();
    log('NAME-INPUTS', nCount);
    if (nCount >= 2) {
      await texts.nth(0).fill(PERSONA.first, { timeout: 12000 });
      await texts.nth(1).fill(PERSONA.last, { timeout: 12000 });
      await p.locator('button:has-text("Continue"), button[type=submit]').first().click({ timeout: 10000 }).catch(e => log('c2-err', e.message.slice(0, 60)));
      log('NAME-SUBMITTED');
    } else { log('NO-NAME-STEP (may be single-form signup)'); }
    await p.waitForTimeout(6000);
    await shot();
    log('STATE', p.url(), (await body()).slice(0, 220).replace(/\n+/g, ' | '));

    // solve loop: any challenge the wizard raises (operator vision), until the
    // page shows the verification-code step or the feed (account created)
    const t0 = Date.now();
    while (Date.now() - t0 < 6 * 60000) {
      const txt = await body();
      const url = p.url();
      if (/verification|code/i.test(txt) && /sent/i.test(txt)) { log('CODE-STEP-REACHED'); break; }
      if (/\/feed|onboarding|mynetwork/i.test(url)) { log('ACCOUNT-CREATED', url); break; }
      let cmd = {}; try { cmd = JSON.parse(fs.readFileSync(CMD, 'utf8')); } catch { cmd = {}; }
      const fields = await p.evaluate(() => [...document.querySelectorAll('input,select,button')].length).catch(() => 0);
      if (fields > 0 && !/checkbox|verify/i.test(txt.slice(0, 80))) {
        // a form the wizard wants filled that the operator must handle
        log('FORM-PRESENT fields=' + fields, txt.slice(0, 160).replace(/\n+/g, ' | '));
        break;
      }
      for (const c of cmd.clicks || []) { await p.mouse.click(c.x, c.y).catch(() => {}); await p.waitForTimeout(600); }
      if ((cmd.clicks || []).length) { fs.writeFileSync(CMD, JSON.stringify({})); await p.waitForTimeout(2500); await shot(); continue; }
      if (cmd.done) { log('cmd done'); break; }
      await p.waitForTimeout(4000);
    }
    await shot();
    log('SIGNUP-SESSION-STATE', p.url(), (await body()).slice(0, 300).replace(/\n+/g, ' | '));
    // The email-code entry (if reached) happens in the NEXT turn: the code
    // arrives via mailtm-new.py wait; keep this session ALIVE? No - one clean
    // session ends here; the verification code will be entered by the follow-up
    // run only if LinkedIn keeps the wizard resumable. Record everything.
  } catch (e) {
    log('ERR', e.message.slice(0, 140));
    await shot();
  } finally {
    await ctx.close().catch(() => {});
    log('DONE');
  }
})();
