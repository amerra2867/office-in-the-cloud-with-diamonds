// Test a purchased Hotmail/Outlook mailbox in a clean profile. Usage: node test-mailbox.js <email> <pass> <profileDir>
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const EMAIL = process.argv[2], PASS = process.argv[3], PROFILE = process.argv[4];
const ENTRY = 'https://login.live.com/login.srf?wa=wsignin1.0&wreply=https%3A%2F%2Foutlook.live.com%2Fowa%2F';
const txt = async (p) => (await p.evaluate(() => document.body.innerText).catch(() => '')).replace(/\n+/g, ' | ');
async function vis(p, sel) {
  const l = p.locator(sel); const n = await l.count().catch(() => 0);
  for (let i = 0; i < n; i++) { const x = l.nth(i); if (await x.isVisible().catch(() => false)) return x; }
  return null;
}
(async () => {
  if (!EMAIL || !PASS || !PROFILE) { console.log('USAGE'); process.exit(2); }
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899', bypass: 'res.public.onecdn.static.microsoft,*.static.microsoft' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  const result = { email: EMAIL, steps: [] };
  try {
    await p.goto(ENTRY, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    let t = await txt(p);
    log('STEP0', p.url(), '|', t.slice(0, 200));
    result.steps.push({ step: 'entry', url: p.url(), text: t.slice(0, 300) });
    if (/Email or phone/i.test(t)) {
      const em = await vis(p, '#i0116, input[type=email]');
      if (em) { await em.fill(EMAIL); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(5000); }
    } else if (await vis(p, '#i0116, input[type=email]')) {
      const em = await vis(p, '#i0116, input[type=email]');
      await em.fill(EMAIL); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(5000);
    }
    t = await txt(p); log('STEP_EMAIL', p.url(), '|', t.slice(0, 300));
    result.steps.push({ step: 'after-email', url: p.url(), text: t.slice(0, 500) });
    await p.screenshot({ path: '/tmp/repl-mail-1.png' });

    // Some anti-takeover screens offer "Use your password" instead of the password field.
    if (!(await vis(p, '#i0118, input[type=password]')) && /Use your password/i.test(t)) {
      const up = p.getByText(/Use your password/i).first();
      if (await up.count()) { await up.click(); await p.waitForTimeout(5000); log('USED_PASSWORD_LINK'); }
    }
    t = await txt(p);
    if (/password/i.test(t) || await vis(p, '#i0118, input[type=password]')) {
      const pw = await vis(p, '#i0118, input[type=password]');
      if (pw) { await pw.fill(PASS); await (await vis(p, '#idSIButton9, button[type=submit]')).click(); await p.waitForTimeout(9000); }
    }
    t = await txt(p); log('STEP_PASS', p.url(), '|', t.slice(0, 500));
    result.steps.push({ step: 'after-password', url: p.url(), text: t.slice(0, 900) });
    await p.screenshot({ path: '/tmp/repl-mail-2.png' });

    // gates: wrong password, protect account, add email, stay signed in, inbox
    for (let i = 0; i < 15; i++) {
      t = await txt(p);
      if (/Stay signed in/i.test(t)) {
        const yes = await vis(p, '#idSIButton9'); if (yes) { await yes.click(); log('STAY_YES'); }
        await p.waitForTimeout(5000); continue;
      }
      if (/outlook\.live\.com\/(mail|owa)/.test(p.url()) && t.length > 300) { log('INBOX_CANDIDATE'); break; }
      await p.waitForTimeout(4000);
    }
    t = await txt(p);
    const gates = [];
    if (/Help protect your account/i.test(t)) gates.push('help-protect-account');
    if (/Add an email|recovery email|alternate email/i.test(t)) gates.push('add-recovery-email');
    if (/Verify your email/i.test(t) && /We.ll send a code to/i.test(t)) gates.push('recovery-code-verification');
    if (/phone/i.test(t) && /verify|protect/i.test(t)) gates.push('phone-gate-mention');
    if (/incorrect password|account doesn't exist|try again/i.test(t)) gates.push('bad-credentials');
    if (/code/i.test(t) && /enter|sent/i.test(t)) gates.push('email-code-entry');
    result.steps.push({ step: 'final', url: p.url(), gates, text: t.slice(0, 1500) });
    log('RESULT', JSON.stringify(result, null, 1));
    await p.screenshot({ path: '/tmp/repl-mail-final.png', fullPage: false });
    const c = await ctx.cookies();
    result.cookies = c.filter(x => /MSPAuth|RPSSecAuth|ANON|NAP|__Host-MSAAUTH|OutlookSession/.test(x.name)).map(x => x.name);
    log('COOKIES', JSON.stringify(result.cookies));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
