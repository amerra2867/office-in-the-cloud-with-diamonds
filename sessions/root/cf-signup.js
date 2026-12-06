// Cloudflare signup — driver pattern (operator vision via command file).
// Flow: dash.cloudflare.com/sign-up -> email+password -> Turnstile (self-solves)
// -> email verify (code via the gmail reader) -> onboarding (skip payment/free)
// -> dashboard. Then the operator creates the API token; this script stops at
// the dashboard and reports the state.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const CMD = '/home/isomux/li-solve-cmd.json';
const LIVE = '/home/isomux/identity-shots/cf-live.png';
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
fs.writeFileSync(CMD, JSON.stringify({}));

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-cf', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    proxy: { server: 'http://127.0.0.1:8895' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox','--lang=en-US','--start-maximized','--no-first-run','--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);
  const body = () => p.evaluate(() => document.body.innerText).catch(() => '');
  const shot = () => p.screenshot({ path: LIVE }).catch(() => {});

  const solve = async (maxMs, until) => {
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      const txt = await body();
      if (until(txt, p.url())) return true;
      let cmd = {}; try { cmd = JSON.parse(fs.readFileSync(CMD, 'utf8')); } catch { cmd = {}; }
      for (const c of cmd.clicks || []) { await p.mouse.click(c.x, c.y).catch(() => {}); await p.waitForTimeout(600); }
      if ((cmd.clicks || []).length) { fs.writeFileSync(CMD, JSON.stringify({})); await p.waitForTimeout(2000); await shot(); continue; }
      if (cmd.done) { fs.writeFileSync(CMD, JSON.stringify({})); break; }
      await p.waitForTimeout(4000);
    }
    return until(await body(), p.url());
  };

  try {
    await p.goto('https://dash.cloudflare.com/sign-up', { waitUntil: 'domcontentloaded', timeout: 60000 });
    log('URL', p.url().slice(0, 80));
    const email = 'cofulupudi999@gmail.com';
    const PASS = 'Cf' + Math.random().toString(36).slice(2, 12) + '!9';
    const vi = p.locator('input:visible');
    let n = 0;
    for (let i = 0; i < 30; i++) {
      n = await vi.count();
      if (n >= 2) break;
      await p.waitForTimeout(2000); log('waiting for the form inputs', i + 1, 'have', n);
    }
    if (n < 2) { log('NO-EMAIL-FIELD', (await body()).slice(0, 200).replace(/\n+/g, ' | ')); await shot(); return; }
    await vi.nth(0).fill(email);
    await vi.nth(1).fill(PASS);
    // Turnstile self-solves; wait for its token then submit
    await p.waitForTimeout(15000);
    fs.writeFileSync('/home/isomux/cf-state.json', JSON.stringify({ email, password: PASS }));
    await p.locator('button[type=submit]').first()
      .click({ timeout: 10000 }).catch(e => log('submit-err', e.message.slice(0, 50)));
    log('SUBMITTED');
    await p.waitForTimeout(6000);
    await shot();

    // wait until the dashboard or the verify-email step (operator eyes for anything else)
    const reached = await solve(5 * 60000, (txt, url) =>
      /\/dashboard|overview|getting started|home/i.test(url) ||
      /verify your email|check your email|verification code|validate/i.test(txt));
    log('REACHED', p.url().slice(0, 90), (await body()).slice(0, 220).replace(/\n+/g, ' | '));
    await shot();

    // email verification: run the gmail reader, then enter the code if the page asks
    if (/verify|code/i.test(await body())) {
      try { execSync('node /home/isomux/gmail-read-cf.js', { timeout: 150000 }); } catch (e) { log('gmail-err', String(e).slice(0, 60)); }
      const cfv = JSON.parse(fs.readFileSync('/home/isomux/.cf-verify', 'utf8'));
      log('VERIFY-MAIL', cfv.code ? 'code' : 'no code', cfv.link ? 'link' : 'no link');
      if (cfv.code) {
        const csel = ['input[inputmode="numeric"]:visible', 'input[type=tel]:visible', 'input[type=text]:visible'].find(s => p.locator(s).count());
        if (csel) { await p.fill(csel, cfv.code); await p.keyboard.press('Enter'); log('CODE-ENTERED'); await p.waitForTimeout(8000); await shot(); }
      } else if (cfv.link) { await p.goto(cfv.link, { timeout: 45000 }).catch(() => {}); await p.waitForTimeout(8000); await shot(); }
    }
    log('FINAL', p.url().slice(0, 100), (await body()).slice(0, 260).replace(/\n+/g, ' | '));
    await shot();
  } catch (e) { log('ERR', e.message.slice(0, 130)); await shot(); }
  finally { await ctx.close().catch(() => {}); log('DONE'); }
})();
