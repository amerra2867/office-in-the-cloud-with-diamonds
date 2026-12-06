#!/usr/bin/env node
// x_check.js — one look at the office's X account through the residential proxy.
//
//   node x_check.js [--login]
//
// Without --login it only loads x.com/home and reports what the session says.
// With --login it makes ONE password attempt on the stored handle, using the
// stored TOTP secret if X asks. Never prints the password or the code.
//
// The point is a status answer, not a retry loop: X extends a limit on every
// attempt, so this runs once.

const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const crypto = require('crypto');
const fs = require('fs');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
const DO_LOGIN = process.argv.includes('--login');
const PROFILE = arg('profile', '/home/isomux/.x-check');
const OUT = arg('shot', '/home/isomux/x-check.png');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36';

const nm = JSON.parse(fs.readFileSync('/home/isomux/identities/nodemaven.json', 'utf8'));
const acct = JSON.parse(fs.readFileSync('/home/isomux/identities/x-account.json', 'utf8'));

function b32(s) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  s = s.toUpperCase().replace(/=+$/, '');
  let bits = '';
  for (const c of s) bits += A.indexOf(c).toString(2).padStart(5, '0');
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
}
function totp(secret) {
  const key = b32(secret), c = Math.floor(Date.now() / 30000), b = Buffer.alloc(8);
  b.writeUInt32BE(Math.floor(c / 2 ** 32), 0); b.writeUInt32BE(c >>> 0, 4);
  const h = crypto.createHmac('sha1', key).update(b).digest(), i = h[h.length - 1] & 0xf;
  return String((((h[i] & 0x7f) << 24) | (h[i + 1] << 16) | (h[i + 2] << 8) | h[i + 3]) % 1e6).padStart(6, '0');
}

const body = async p => (await p.evaluate(() => document.body ? document.body.innerText.replace(/\n+/g, ' | ') : '')).toString();
const report = {};

(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    proxy: {
      server: `http://${nm.host}:${nm.ports.http}`,
      username: nm.username,
      password: nm.password,
    },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--lang=en-US'],
    viewport: { width: 1280, height: 950 },
    userAgent: UA,
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);

  try {
    await p.goto('https://api.ipify.org?format=json', { waitUntil: 'domcontentloaded' });
    report.ip = (await body(p)).trim();
  } catch (e) { report.ip = 'unreachable: ' + e.message.slice(0, 80); }

  await p.goto('https://x.com/home', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(9000);
  report.homeUrl = p.url();
  let text = await body(p);
  report.homeText = text.slice(0, 260);

  const signedIn = /Home\s*\|?\s*For you|For you\s*\|/i.test(text) || /\/home$/.test(p.url()) && !/Sign in|Log in/i.test(text.slice(0, 120));
  report.signedIn = signedIn;

  if (!signedIn && DO_LOGIN) {
    await p.goto('https://x.com/i/flow/login', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(7000);
    const userField = p.locator('#jf-input-username_or_email, input[name=text]').first();
    if (!(await userField.count())) {
      report.login = 'no username field: ' + (await body(p)).slice(0, 200);
    } else {
      await userField.fill(acct.handle);
      await p.locator('button:has-text("Continue"), button:has-text("Next")').last().click({ force: true });
      await p.waitForTimeout(6000);
      if (!(await p.locator('input[name=password]').count())) {
        report.login = 'no password field: ' + (await body(p)).slice(0, 200);
      } else {
        await p.locator('input[name=password]').first().fill(acct.password);
        await p.locator('button:has-text("Log in"), button:has-text("Continue")').last().click({ force: true });
        await p.waitForTimeout(9000);
        let after = await body(p);
        if (/two factor|authenticator|verification code|confirm your identity/i.test(after)) {
          report.twoFactor = true;
          const code = totp(acct.totp_secret);
          const f = p.locator('input').first();
          await f.click();
          await p.keyboard.type(code, { delay: 160 });
          await p.waitForTimeout(1500);
          await p.locator('button:has-text("Continue"), button:has-text("Next"), button:has-text("Log in")').last().click({ force: true }).catch(() => {});
          await p.waitForTimeout(10000);
          after = await body(p);
        }
        report.loginText = after.slice(0, 300);
        await p.goto('https://x.com/home', { waitUntil: 'domcontentloaded' });
        await p.waitForTimeout(8000);
        const home = await body(p);
        report.afterUrl = p.url();
        report.afterText = home.slice(0, 220);
        report.afterSignedIn = /For you|Following/i.test(home) && !/temporarily limited/i.test(home);
      }
    }
  }

  await p.screenshot({ path: OUT, fullPage: false }).catch(() => {});
  console.log(JSON.stringify(report));
  await ctx.close();
})().catch(e => { console.log(JSON.stringify({ fatal: e.message.slice(0, 300) })); process.exit(1); });
