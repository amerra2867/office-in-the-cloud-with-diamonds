// LinkedIn account recovery — order #379835 (identities/linkedin-bought.json).
// ONE launch: login -> reCAPTCHA wait -> submit -> if the phone gate stands,
// buy a LinkedIn activation through the funded 5sim rail (signed-in .pw-5sim
// profile via 5sim-via-browser.js), attach the number, poll the SMS, enter the
// code. No relaunch cycles, no profile edits. Credentials read at runtime,
// never printed. State: /home/isomux/li-phone-state.json.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const { execSync } = require('child_process');
const fs = require('fs');
const STATE = '/home/isomux/li-phone-state.json';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return {}; } };
const sim = (args, timeoutMs) => execSync(`node /home/isomux/5sim-via-browser.js ${args}`, { timeout: timeoutMs }).toString();

(async () => {
  fs.writeFileSync(STATE, JSON.stringify({ stage: 'starting', at: new Date().toISOString() }));
  const cred = JSON.parse(fs.readFileSync('/home/isomux/identities/linkedin-bought.json', 'utf8'));
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8899' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized', '--no-first-run',
           '--no-default-browser-check', '--disable-blink-features=AutomationControlled'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);
  const shot = (n) => p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-li-recover-' + n + '.png' }).catch(e => log('shotfail', e.message.slice(0, 50)));
  const bodyText = () => p.evaluate(() => document.body.innerText).catch(() => '');
  try {
    // 0. exit-IP proof
    await p.goto('https://api.ipify.org?format=json', { waitUntil: 'domcontentloaded', timeout: 30000 });
    log('EXIT', (await bodyText()).slice(0, 60));

    // 1. already logged in?
    await p.goto('https://www.linkedin.com/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(4000);
    let url = p.url(), body = await bodyText();
    log('LAND', url, body.slice(0, 110).replace(/\n+/g, ' | '));
    if (!/login|checkpoint|authwall/i.test(url) && /feed|Start a post/i.test(body)) {
      log('RESULT', 'ALREADY_LOGGED_IN');
      await shot('already-in');
      return;
    }

    // 2. login — single submit
    await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(3000);
    const fr = p.frameLocator('iframe[title*="reCAPTCHA"], iframe[src*="recaptcha"]').first();
    if (await fr.locator('#recaptcha-anchor').count()) {
      await fr.locator('#recaptcha-anchor').click({ timeout: 10000 }).catch(e => log('anchor-err', e.message.slice(0, 60)));
      await p.waitForTimeout(9000);
    }
    await p.fill('#session_key', cred.login_email);
    await p.fill('#session_password', cred.password);
    await p.click('button[type=submit]');
    log('SUBMITTED');
    await p.waitForTimeout(7000);
    url = p.url(); body = await bodyText();
    log('AFTER-LOGIN', url, body.slice(0, 160).replace(/\n+/g, ' | '));
    await shot('after-login');

    if (!/checkpoint|challenge|security|phone|verify/i.test(body) && !/checkpoint/i.test(url)) {
      // no gate — plain success path
      if (/\/feed/i.test(url) || /Start a post/i.test(body)) {
        log('RESULT', 'LOGGED_IN_NO_GATE');
        await shot('feed');
        return;
      }
      log('RESULT', 'UNCLASSIFIED_AFTER_LOGIN');
      await shot('unclassified');
      return;
    }

    // 3. phone gate — buy a LinkedIn-capable number on the funded rail
    log('GATE-CONFIRMED', body.slice(0, 200).replace(/\n+/g, ' | '));
    await shot('gate');
    fs.writeFileSync(STATE, JSON.stringify({ stage: 'buying', at: new Date().toISOString() }));
    let simOut;
    try { simOut = sim('buy linkedin', 150000); } catch (e) { simOut = 'buy subprocess error: ' + String(e).slice(0, 100); }
    log('SIM', simOut.slice(0, 200));
    let st = readState();
    if (st.stage !== 'bought' || !st.phone) {
      log('RESULT', 'BUY_FAILED', JSON.stringify(st).slice(0, 250));
      await shot('buy-failed');
      return;
    }
    const phone = st.phone;
    log('ATTACHING', 'phone ' + phone.slice(0, 5) + '*** (id ' + st.id + ')');

    // 4. fill the gate: country select (best effort) + phone input
    const telSel = ['input[type=tel]', 'input[name*="phone" i]', 'input[id*="phone" i]', 'input[inputmode="tel"]']
      .find(s => p.locator(s).count());
    if (!telSel) { log('RESULT', 'NO_TEL_INPUT', body.slice(0, 250)); await shot('no-tel'); return; }
    const dial = phone.replace(/^\+/, '').slice(0, 3);
    const sel = p.locator('select').first();
    if (await sel.count()) {
      const ok = await sel.evaluate((el, pre) => {
        const opt = [...el.options].find(o => o.value && o.value.includes(pre) || o.label && o.label.includes(pre));
        if (opt) { el.value = opt.value; el.dispatchEvent(new Event('change', { bubbles: true })); return opt.label.slice(0, 40); }
        return null;
      }, dial).catch(() => null);
      log('COUNTRY-SELECT', ok || 'no match (left default)');
    }
    await p.fill(telSel, phone.replace(/^\+/, ''));
    await p.waitForTimeout(1500);
    const btn = p.locator('button[type=submit], button:has-text("Continue"), button:has-text("Submit"), button:has-text("Next")').first();
    await btn.click({ timeout: 10000 }).catch(e => log('btn-err', e.message.slice(0, 60)));
    log('PHONE-SUBMITTED');
    fs.writeFileSync(STATE, JSON.stringify({ ...st, stage: 'code_sent', at: new Date().toISOString() }));
    await p.waitForTimeout(6000);
    await shot('code-step');

    // 5. poll the SMS on the funded rail (max ~4 min), then enter the code
    for (let i = 0; i < 14; i++) {
      await p.waitForTimeout(10000);
      try { sim('check ' + st.id, 60000); } catch (e) { log('check-err', String(e).slice(0, 60)); }
      st = readState();
      if (st.stage === 'code' && st.code) {
        log('CODE-ARRIVED', 'length', st.code.length);
        break;
      }
      log('POLL', i + 1, 'no code yet');
    }
    if (!(st.stage === 'code' && st.code)) {
      log('RESULT', 'NO_SMS', JSON.stringify(st).slice(0, 250));
      await shot('no-sms');
      return;
    }
    const codeSel = ['input[inputmode="numeric"]', 'input[name*="code" i]', 'input[id*="code" i]', 'input[type=text]']
      .find(s => p.locator(s).count());
    if (!codeSel) { log('RESULT', 'NO_CODE_INPUT'); await shot('no-code-input'); return; }
    await p.fill(codeSel, st.code);
    await p.waitForTimeout(1000);
    const btn2 = p.locator('button[type=submit], button:has-text("Submit"), button:has-text("Continue"), button:has-text("Verify")').first();
    await btn2.click({ timeout: 10000 }).catch(e => log('btn2-err', e.message.slice(0, 60)));
    log('CODE-SUBMITTED');
    await p.waitForTimeout(9000);
    url = p.url(); body = await bodyText();
    log('FINAL', url, body.slice(0, 160).replace(/\n+/g, ' | '));
    if (!/checkpoint|challenge/i.test(url) && (/\/feed/i.test(url) || /Start a post/i.test(body))) {
      log('RESULT', 'RECOVERED');
      await shot('recovered-feed');
    } else {
      log('RESULT', 'POST_CODE_UNCLASSIFIED', body.slice(0, 250));
      await shot('post-code');
    }
    try { sim('finish ' + st.id, 90000); } catch (e) { log('finish-err', String(e).slice(0, 60)); }
  } catch (e) {
    log('ERR', e.message.slice(0, 140));
    await shot('error').catch(() => {});
  } finally {
    await ctx.close().catch(() => {});
    log('DONE');
  }
})();
