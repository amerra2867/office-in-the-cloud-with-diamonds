#!/usr/bin/env node
// x_google_signup2.js — the Google-OAuth signup, using the profile that already
// holds the office Google session (.gmail-profile), so the OAuth popup lands on
// the account chooser instead of a login form.
//
//   node x_google_signup2.js
//
// Step-wise and one-shot: it prints every screen it sees and stops at anything
// it does not recognize. X extends its signup limit on each failed attempt.

const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');

const nm = JSON.parse(fs.readFileSync('/home/isomux/identities/nodemaven.json', 'utf8'));
const g = JSON.parse(fs.readFileSync('/home/isomux/identities/gmail.json', 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const crypto = require('crypto');
function b32(s) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  s = s.toUpperCase().replace(/[\s=]+/g, '');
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
const PROFILE = process.env.X_PROFILE || '/home/isomux/.gmail-profile';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36';

const textOf = async (pg) => ((await pg.evaluate(() => document.body ? document.body.innerText : '')) || '').replace(/\n{2,}/g, '\n');
const stage = async (pg, label, shot) => {
  const t = await textOf(pg).catch(() => '(no body)');
  await pg.screenshot({ path: `/home/isomux/x-g2-${shot}.png` }).catch(() => {});
  console.log(`STAGE ${label} url=${pg.url()}`);
  console.log('  ' + t.replace(/\n/g, ' | ').slice(0, 400));
  return t;
};
const clickNames = async (pg, names, timeout = 15000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    for (const name of names) {
      const loc = pg.getByRole('button', { name }).first();
      if (await loc.count() && await loc.isVisible().catch(() => false)) {
        await loc.click({ force: true }).catch(() => {});
        return name;
      }
    }
    await sleep(700);
  }
  return null;
};

(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: false,
    executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    proxy: { server: `http://${nm.host}:${nm.ports.http}`, username: nm.username, password: nm.password },
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    viewport: null,
    userAgent: UA,
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);

  try {
    await p.goto('https://api.ipify.org?format=json', { waitUntil: 'domcontentloaded' });
    console.log('EGRESS', ((await textOf(p)) || '').trim());

    await p.goto('https://x.com/i/flow/signup', { waitUntil: 'domcontentloaded' });
    await sleep(7000);
    await stage(p, 'x-signup', '1');

    // Google Identity button: a div with role=button. It opens the OAuth popup.
    const gbtn = p.locator('div[role=button]', { hasText: 'Continue with Google' }).first();
    const popupPromise = p.waitForEvent('popup', { timeout: 15000 }).catch(() => null);
    await gbtn.click({ timeout: 20000 }).catch((e) => console.log('google click', e.message.slice(0, 60)));
    const popup = await popupPromise;

    if (popup) {
      popup.setDefaultTimeout(45000);
      await popup.waitForLoadState('domcontentloaded').catch(() => {});
      await sleep(5000);
      let t = await stage(popup, 'oauth-chooser', '2');

      // The account chooser lists the signed-in account; click its row.
      if (/Choose an account/i.test(t)) {
        const row = popup.getByText(/cofulupudi999@gmail\.com/i).first();
        if (await row.count()) { await row.click({ force: true }).catch(() => {}); await sleep(7000); }
        t = await stage(popup, 'oauth-after-choose', '3');
      }
      // "Verify it's you" — the Google Authenticator code for the office Gmail.
      if (/Verify it.s you|Enter code|verification code/i.test(t)) {
        const field = popup.locator('input[type=tel], input[type=text], input[type=password], input[inputmode=numeric]').first();
        if (await field.count()) {
          const code = totp(g.secret);
          await field.click().catch(() => {});
          await field.fill('').catch(() => {});
          await field.fill(code).catch(async () => { await popup.keyboard.type(code, { delay: 90 }); });
          const got = (await field.inputValue().catch(() => '')) || '';
          console.log('2FA_CODE_LEN', got.length);
          await sleep(900);
          await clickNames(popup, [/^Next$/i, /^Verify$/i], 15000);
          await sleep(9000);
        }
        t = await stage(popup, 'oauth-2fa', '4');
      }
      if (!/consent|allow|continue/i.test(t)) { await sleep(6000); t = await stage(popup, 'oauth-wait', '4b'); }
      await clickNames(popup, [/^Continue$/i, /^Allow$/i, /^Next$/i], 25000);
      await sleep(8000);
      await stage(popup, 'oauth-after-consent', '5');
      await popup.waitForEvent('close', { timeout: 30000 }).catch(() => {});
      await sleep(2000);
    } else {
      await stage(p, 'no-popup', '6');
    }

    await p.bringToFront();
    let t = await stage(p, 'x-after-oauth', '7');

    // "Set up your account": suggested handle, then Next; then any remaining steps.
    for (let round = 0; round < 5; round++) {
      if (/For you|Home/i.test(t) && !/Set up your account|Create your account/i.test(t)) break;
      const clicked = await clickNames(p, [/^Next$/i, /^Continue$/i, /^Start$/i, /^Create account$/i, /^Sign up$/i], 15000);
      if (!clicked) break;
      await sleep(7000);
      t = await stage(p, 'x-setup-' + round, String(10 + round));
    }

    await p.goto('https://x.com/home', { waitUntil: 'domcontentloaded' });
    await sleep(9000);
    t = await stage(p, 'x-home', '20');
    const handle = (t.match(/@([A-Za-z0-9_]{3,15})/) || [])[1] || null;
    console.log('RESULT ' + JSON.stringify({
      ok: /For you|Following/i.test(t) && !/Continue with Google|temporarily limited/i.test(t),
      handle,
      limited: /temporarily limited|rate limit|try again later|already have an account/i.test(t),
      snippet: t.replace(/\n/g, ' | ').slice(0, 220),
    }));
  } catch (e) {
    console.log('FATAL ' + JSON.stringify({ message: e.message.slice(0, 200), url: p.url() }));
  } finally {
    await ctx.close().catch(() => {});
  }
})();
