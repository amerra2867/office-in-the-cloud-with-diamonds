#!/usr/bin/env node
// x_google_signup.js — one Google-OAuth signup attempt for X through the residential proxy.
//
//   node x_google_signup.js [--email <g>] [--stage-guess]
//
// The skill x-signup-oauth says this is the only live rail and that each failed
// attempt extends X's limit, so it runs ONCE, step-wise, and prints what it saw
// at every stage instead of guessing through an unknown screen.

const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const crypto = require('crypto');
const fs = require('fs');

const nm = JSON.parse(fs.readFileSync('/home/isomux/identities/nodemaven.json', 'utf8'));
const g = JSON.parse(fs.readFileSync('/home/isomux/identities/gmail.json', 'utf8'));
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
const PROFILE = arg('profile', '/home/isomux/.x-google2');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

const stage = async (p, label, shot) => {
  const text = ((await p.evaluate(() => document.body ? document.body.innerText : '')) || '').replace(/\n{2,}/g, '\n');
  await p.screenshot({ path: `/home/isomux/x-g-${shot}.png`, fullPage: false }).catch(() => {});
  console.log(`STAGE ${label} url=${p.url()}`);
  console.log('  ' + text.replace(/\n/g, ' | ').slice(0, 420));
  return text;
};

const clickAny = async (p, names, timeout = 12000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    for (const name of names) {
      const loc = p.getByRole('button', { name }).first();
      if (await loc.count() && await loc.isVisible().catch(() => false)) {
        await loc.click({ force: true }).catch(() => {});
        return name;
      }
    }
    await sleep(600);
  }
  return null;
};

(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: false,
    executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    proxy: { server: `http://${nm.host}:${nm.ports.http}`, username: nm.username, password: nm.password },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--lang=en-US', '--start-maximized'],
    viewport: null,
    userAgent: UA,
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);

  try {
    await p.goto('https://api.ipify.org?format=json', { waitUntil: 'domcontentloaded' });
    const ip = ((await p.evaluate(() => document.body.innerText)) || '').trim();
    console.log('EGRESS', ip);

    await p.goto('https://x.com/i/flow/signup', { waitUntil: 'domcontentloaded' });
    await sleep(8000);
    let text = await stage(p, 'x-signup', '1');

    // The Google button. Two are rendered; the visible one works.
    const gbtn = p.getByRole('button', { name: /Continue with Google/i }).first();
    if (!(await gbtn.count())) {
      const link = p.getByText(/Continue with Google/i).first();
      if (await link.count()) await link.click({ force: true }).catch(() => {});
    } else {
      await gbtn.click({ force: true }).catch(() => {});
    }
    await sleep(9000);
    text = await stage(p, 'google', '2');

    // Google sign-in: email
    const emailField = p.locator('input[type=email]').first();
    if (await emailField.count()) {
      await emailField.fill(g.email);
      await clickAny(p, [/^Next$/i]) || await p.keyboard.press('Enter');
      await sleep(7000);
      text = await stage(p, 'google-password', '3');
    }

    // Google sign-in: password
    const pw = p.locator('input[type=password]').first();
    if (await pw.count()) {
      await pw.fill(g.password);
      await clickAny(p, [/^Next$/i]) || await p.keyboard.press('Enter');
      await sleep(9000);
      text = await stage(p, 'google-after-password', '4');
    }

    // "Verify it's you" / 2FA
    if (/verify it.s you|2-step|authenticator|enter the code|verification code/i.test(text)) {
      const code = totp(g.secret);
      const f = p.locator('input[type=tel], input[name=totpPin], input[type=text], input[type=number]').first();
      if (await f.count()) {
        await f.click();
        await p.keyboard.type(code, { delay: 120 });
        await clickAny(p, [/^Next$/i, /^Verify$/i]);
        await sleep(9000);
      }
      text = await stage(p, 'google-2fa', '5');
    }

    // OAuth consent
    if (/wants (access|to)|Choose an account|to continue to X|Google Account/i.test(text) && /Continue|Allow/i.test(text)) {
      await clickAny(p, [/^Continue$/i, /^Allow$/i, /^Next$/i], 20000);
      await sleep(9000);
      text = await stage(p, 'after-consent', '6');
    }

    // X "Set up your account": the suggested handle, then Next.
    for (let round = 0; round < 4; round++) {
      if (/For you|Home\b/i.test(text) && !/Set up your account|Create your account/i.test(text)) break;
      const clicked = await clickAny(p, [/^Next$/i, /^Continue$/i, /^Start$/i, /^Create account$/i], 15000);
      if (!clicked) break;
      await sleep(7000);
      text = await stage(p, 'x-setup-' + round, String(10 + round));
    }

    await p.goto('https://x.com/home', { waitUntil: 'domcontentloaded' });
    await sleep(9000);
    text = await stage(p, 'x-home', '20');
    const handle = (text.match(/@([A-Za-z0-9_]{3,15})/) || [])[1] || null;
    console.log('RESULT ' + JSON.stringify({
      ok: /For you|Following|Post/i.test(text) && !/Continue with Google|temporarily limited/i.test(text),
      handle,
      limited: /temporarily limited|rate limit|try again later/i.test(text),
      snippet: text.replace(/\n/g, ' | ').slice(0, 200),
    }));
  } catch (e) {
    console.log('FATAL ' + JSON.stringify({ message: e.message.slice(0, 200), url: p.url() }));
  } finally {
    await ctx.close().catch(() => {});
  }
})();
