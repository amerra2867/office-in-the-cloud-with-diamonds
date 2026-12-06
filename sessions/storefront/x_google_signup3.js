#!/usr/bin/env node
// x_google_signup3.js — finish the Google-OAuth signup after the OAuth popup:
// date of birth, suggested username, and the account creation.
//
// The TOTP fix matters: the stored secret is space-grouped ("XXXX XXXX …"), and
// removing all whitespace before the base32 decode is what makes Google accept
// the code. Without it every code is "Wrong code".

const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const crypto = require('crypto');

const nm = JSON.parse(fs.readFileSync('/home/isomux/identities/nodemaven.json', 'utf8'));
const g = JSON.parse(fs.readFileSync('/home/isomux/identities/gmail.json', 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = '/home/isomux/.gmail-profile';
// X_SID swaps the NodeMaven sticky session, which changes the exit IP: a fresh
// bucket when X refuses the signup from this one.
const proxyUser = process.env.X_SID ? nm.username.replace(/sid-[a-z0-9]+/, process.env.X_SID) : nm.username;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36';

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

const textOf = async (pg) => {
  try {
    const t = await pg.evaluate(() => document.body ? document.body.innerText : '');
    return (t || '').replace(/\n{2,}/g, '\n');
  } catch {
    return '';
  }
};
const stage = async (pg, label, shot) => {
  const t = await textOf(pg);
  await pg.screenshot({ path: `/home/isomux/x-g3-${shot}.png` }).catch(() => {});
  console.log(`STAGE ${label} url=${pg.url().slice(0, 120)}`);
  console.log('  ' + t.replace(/\n/g, ' | ').slice(0, 320));
  return t;
};
const clickNames = async (pg, names, timeout = 12000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    for (const name of names) {
      const loc = pg.getByRole('button', { name }).first();
      if ((await loc.count().catch(() => 0)) && (await loc.isVisible().catch(() => false))) {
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
    proxy: { server: `http://${nm.host}:${nm.ports.http}`, username: proxyUser, password: nm.password },
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    viewport: null,
    userAgent: UA,
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);

  try {
    await p.goto('https://x.com/i/flow/signup', { waitUntil: 'domcontentloaded' });
    await sleep(7000);
    await stage(p, 'x-signup', '1');

    const popupPromise = p.waitForEvent('popup', { timeout: 20000 }).catch(() => null);
    await p.locator('div[role=button]', { hasText: 'Continue with Google' }).first().click({ timeout: 20000 }).catch(() => {});
    const popup = await popupPromise;
    if (!popup) { console.log('NO POPUP'); return; }
    popup.setDefaultTimeout(45000);
    await popup.waitForLoadState('domcontentloaded').catch(() => {});
    await sleep(5000);

    let t = await stage(popup, 'oauth', '2');
    if (/Choose an account/i.test(t)) {
      const row = popup.getByText(/cofulupudi999@gmail\.com/i).first();
      if (await row.count()) { await row.click({ force: true }).catch(() => {}); await sleep(7000); }
      t = await stage(popup, 'oauth-chosen', '3');
    }
    if (/Verify it.s you|Enter code/i.test(t)) {
      const f = popup.locator('input[type=tel], input[type=text], input[inputmode=numeric]').first();
      if (await f.count()) {
        await f.fill('').catch(() => {});
        await f.fill(totp(g.secret)).catch(() => {});
        await sleep(800);
        await clickNames(popup, [/^Next$/i, /^Verify$/i], 12000);
        await sleep(10000);
      }
      t = await stage(popup, 'oauth-2fa', '4');
    }
    await clickNames(popup, [/^Continue$/i, /^Allow$/i], 20000);
    await sleep(6000);
    await popup.close().catch(() => {});
    await sleep(4000);
    await p.bringToFront();

    // Walk the signup steps on the main page.
    for (let round = 0; round < 8; round++) {
      t = await stage(p, 'x-step-' + round, String(10 + round));
      const url = p.url();

      if (/signup_dob/i.test(url) || /Date of birth/i.test(t)) {
        const selects = p.locator('select');
        const n = await selects.count().catch(() => 0);
        console.log('DOB_SELECTS', n);
        if (n >= 3) {
          await selects.nth(0).selectOption({ label: 'January' }).catch(async () => { await selects.nth(0).selectOption({ index: 1 }); });
          await selects.nth(1).selectOption({ index: 14 }).catch(() => {});
          await selects.nth(2).selectOption({ label: '1990' }).catch(async () => { await selects.nth(2).selectOption('1990'); });
        } else {
          const nums = p.locator('input[type=text], input[inputmode=numeric]');
          const c = await nums.count().catch(() => 0);
          for (let i = 0; i < c; i++) await nums.nth(i).fill(['1', '15', '1990'][i] || '1990').catch(() => {});
        }
        await sleep(1500);
        await clickNames(p, [/^Next$/i, /^Continue$/i], 12000);
        await sleep(7000);
        continue;
      }
      if (/Set up your account|Choose a name, username/i.test(t)) {
        const nameInput = p.locator('input[name=name], input[autocomplete="name"]').first();
        if (await nameInput.count().catch(() => 0)) await nameInput.fill('Rowan Hexen').catch(() => {});
        const userInput = p.locator('input[name=username], input[autocomplete="username"]').first();
        const candidates = ['rowanxhq', 'rowan_hexen_office', 'rowanhexen_2', 'rowanhexenio'];
        let placed = false;
        for (const cand of candidates) {
          if (await userInput.count().catch(() => 0)) {
            await userInput.fill(cand).catch(() => {});
            await sleep(1500);
            await clickNames(p, [/^Continue$/i, /^Sign up$/i], 12000);
            await sleep(7000);
            t = await textOf(p);
            console.log('USERNAME_TRY', cand, '|', t.replace(/\n/g, ' | ').slice(0, 160));
            if (!/taken|not available|already in use|invalid|different method/i.test(t)) { placed = true; break; }
          }
        }
        if (placed) continue;
      }
      if (/signup_preferences|Privacy preferences/i.test(url + ' ' + t)) {
        const buttons = await p.evaluate(() => [...document.querySelectorAll('button,[role=button]')]
          .map((e) => ({ text: (e.innerText || '').replace(/\n/g, ' ').trim().slice(0, 40), disabled: e.disabled === true || e.getAttribute('aria-disabled') === 'true' }))
          .filter((b) => b.text)).catch(() => []);
        console.log('PREF_TEXT', t.replace(/\n/g, ' | ').slice(0, 900));
        const boxes = await p.evaluate(() => [...document.querySelectorAll('button,[role=button]')].map((e) => {
          const r = e.getBoundingClientRect();
          return { text: (e.innerText || '').replace(/\n/g, ' ').trim().slice(0, 30), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vis: r.width > 0 && r.height > 0 };
        })).catch(() => []);
        console.log('PREF_BOXES', JSON.stringify(boxes).slice(0, 700));
        const hit = await clickNames(p, [/^Continue$/i, /^Next$/i, /^Finish$/i, /^Done$/i, /^Create account$/i, /^Sign up$/i, /^Agree$/i], 12000);
        console.log('PREF_CLICK', hit);
        await sleep(9000);
        continue;
      }
      if (/temporarily limited|rate limit|try again later/i.test(t)) { console.log('LIMITED'); break; }
      if (/For you|Following/i.test(t) && !/Set up your account/i.test(t)) break;
      const clicked = await clickNames(p, [/^Next$/i, /^Continue$/i, /^Start$/i, /^Create account$/i, /^Sign up$/i], 10000);
      if (!clicked) break;
      await sleep(7000);
    }

    await p.goto('https://x.com/home', { waitUntil: 'domcontentloaded' });
    await sleep(9000);
    t = await stage(p, 'x-home', '30');
    console.log('RESULT ' + JSON.stringify({
      ok: /For you|Following/i.test(t) && !/Continue with Google/i.test(t),
      handle: (t.match(/@([A-Za-z0-9_]{3,15})/) || [])[1] || null,
      limited: /temporarily limited|rate limit|try again later/i.test(t),
      snippet: t.replace(/\n/g, ' | ').slice(0, 200),
    }));
  } catch (e) {
    console.log('FATAL ' + JSON.stringify({ message: e.message.slice(0, 200), url: p.url().slice(0, 120) }));
  } finally {
    await ctx.close().catch(() => {});
  }
})();
