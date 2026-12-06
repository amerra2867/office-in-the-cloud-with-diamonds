// Test a purchased LinkedIn account in a clean profile. Usage: node test-linkedin.js <email> <pass> <profileDir>
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const EMAIL = process.argv[2], PASS = process.argv[3], PROFILE = process.argv[4];
(async () => {
  if (!EMAIL || !PASS || !PROFILE) { console.log('USAGE'); process.exit(2); }
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1366, height: 900 }, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check', '--disable-blink-features=AutomationControlled'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  const result = { email: EMAIL, steps: [] };
  try {
    await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    await p.screenshot({ path: '/tmp/repl-li-1.png' });
    const em = p.locator('input[type=email]:visible').first();
    await em.fill(EMAIL);
    await p.locator('input[type=password]:visible').first().fill(PASS);
    await p.locator('input[type=password]:visible').first().press('Enter');
    log('SUBMITTED');
    await p.waitForTimeout(15000);
    let t = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ');
    log('STEP1', p.url(), '|', t.slice(0, 500));
    result.steps.push({ step: 'after-login', url: p.url(), text: t.slice(0, 900) });
    await p.screenshot({ path: '/tmp/repl-li-2.png' });

    // wait through intermediate screens
    for (let i = 0; i < 10; i++) {
      const gates = [];
      if (/Quick security check/i.test(t)) gates.push('phone-required');
      if (/security code|verification code|We.ve emailed|Enter the code|6-digit/i.test(t)) gates.push('email-code');
      if (/captcha|verify you.re human|security check/i.test(t) && !gates.length) gates.push('captcha-possible');
      if (/feed|Start a post|Home/i.test(t) && /linkedin\.com\/feed/.test(p.url())) gates.push('feed');
      log('LOOP', i, p.url(), JSON.stringify(gates));
      if (gates.includes('phone-required') || gates.includes('feed') || gates.includes('email-code')) break;
      if (/Continue|Next|Verify/i.test(t)) {
        // page might need a click to advance; don't click destructive, just observe
      }
      await p.waitForTimeout(5000);
      t = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ');
    }
    const gates = [];
    if (/Quick security check/i.test(t)) gates.push('phone-required');
    if (/security code|verification code|We.ve emailed|Enter the code/i.test(t)) gates.push('email-code-entry');
    if (/captcha|verify you.re human/i.test(t)) gates.push('captcha');
    if (/linkedin\.com\/feed/.test(p.url())) gates.push('feed');
    if (/Something went wrong|couldn.t find your account|incorrect/i.test(t)) gates.push('bad-credentials');
    result.steps.push({ step: 'final', url: p.url(), gates, text: t.slice(0, 1500) });
    log('RESULT', JSON.stringify(result, null, 1));
    await p.screenshot({ path: '/tmp/repl-li-final.png', fullPage: false });
    const c = await ctx.cookies('https://www.linkedin.com');
    log('HAS_LI_AT', c.some(x => x.name === 'li_at'));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
