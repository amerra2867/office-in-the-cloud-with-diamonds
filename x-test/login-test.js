#!/usr/bin/env node
/* login-test.js — one live X login attempt, fully instrumented.
 *
 *   node login-test.js --profile <dir> [--proxy http://127.0.0.1:8899] [--fresh]
 *                      [--wrong-totp] [--tag label] [--shot <png>]
 *
 * Prints ONE json line: {ok, stage, url, reason, ms, tag}
 * stage: home | totp | challenge | password | username | error | exception
 * Exit 0 when the home timeline rendered.
 */
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const arg = (name, def = null) => {
  const i = process.argv.indexOf('--' + name);
  if (i === -1) return def;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
};
const has = (name) => process.argv.includes('--' + name);

const cred = JSON.parse(fs.readFileSync('/home/isomux/identities/x.json', 'utf8'));
const profile = String(arg('profile', '/home/isomux/.pw-x-test'));
const proxy = arg('proxy', null);
const tag = String(arg('tag', path.basename(profile)));
const shot = arg('shot', null);
const fresh = has('fresh');
const wrongTotp = has('wrong-totp');
const totpRetry = has('totp-retry');

const t0 = Date.now();
const out = { ok: false, stage: 'exception', url: null, reason: '', ms: 0, tag, steps: [] };
const step = async (name, p) => { try { out.steps.push({ n: name, u: p.url(), t: (await bodyText(p)).slice(0, 120) }); } catch {} };

function totp() {
  const code = execFileSync('python3', ['/home/isomux/bin/totp.py', '--secret', cred.totp_secret], { encoding: 'utf8' }).trim();
  if (wrongTotp) return String((Number(code) + 1) % 1000000).padStart(6, '0');
  return code;
}
const bodyText = async (p) => { try { return (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').trim(); } catch { return ''; } };
const visible = async (p, sel, ms = 2000) => { try { return await p.locator(sel).first().isVisible({ timeout: ms }); } catch { return false; } };

async function dismissCookies(p) {
  for (const t of [/accept all cook/i, /alles akzeptieren/i, /accept all/i]) {
    const b = p.getByRole('button', { name: t }).first();
    try { if (await b.isVisible({ timeout: 1500 })) { await b.click(); await sleep(800); return true; } } catch {}
  }
  return false;
}

async function homeRendered(p) {
  for (let i = 0; i < 6; i++) {
    if (await visible(p, '[data-testid="SideNav_AccountSwitcher_Button"]', 800)) {
      const n = await p.locator('[data-testid="cellInnerDiv"], article').count().catch(() => 0);
      if (n > 0) return true;
    }
    await sleep(2500);
  }
  return false;
}

(async () => {
  let ctx, page;
  const done = async () => {
    out.ms = Date.now() - t0;
    try { if (shot && page) await page.screenshot({ path: shot }); } catch {}
    console.log(JSON.stringify(out));
    try { if (ctx) await ctx.close(); } catch {}
    process.exit(out.ok ? 0 : 1);
  };

  try {
    if (fresh) fs.rmSync(profile, { recursive: true, force: true });
    const opts = {
      channel: 'chrome', headless: false, viewport: null,
      locale: 'en-US',
      args: ['--no-sandbox', '--lang=en-US', '--start-maximized', '--disable-blink-features=AutomationControlled'],
      env: { ...process.env, DISPLAY: ':99' },
    };
    if (proxy) opts.proxy = { server: proxy };
    ctx = await chromium.launchPersistentContext(profile, opts);
    page = ctx.pages()[0] || (await ctx.newPage());
    page.setDefaultTimeout(45000);

    await page.goto('https://x.com/home', { waitUntil: 'domcontentloaded' });
    await sleep(5000);
    await dismissCookies(page);

    if (/\/home/.test(page.url()) && (await visible(page, '[data-testid="SideNav_AccountSwitcher_Button"]', 3000))) {
      out.url = page.url();
      out.ok = await homeRendered(page);
      out.stage = out.ok ? 'home' : 'error';
      if (!out.ok) out.reason = 'home url but no timeline';
      return done();
    }

    await page.goto('https://x.com/i/flow/login', { waitUntil: 'domcontentloaded' });
    await sleep(5000);
    await step('login-page', page);
    await dismissCookies(page);

    // username field: 2026-12 layout uses name="username_or_email"
    const userSel = 'input[name="username_or_email"], input[name="text"][autocomplete*="username"], input[autocomplete="username webauthn"]';
    const user = page.locator(userSel).first();
    let filled = false;
    for (let i = 0; i < 4 && !filled; i++) {
      if (await user.isVisible({ timeout: 6000 }).catch(() => false)) {
        await user.click();
        await user.fill(cred.handle.replace(/^@/, ''));
        await sleep(600);
        const v = await user.inputValue().catch(() => '');
        filled = v.length > 2;
      }
      if (!filled) await sleep(2500);
    }
    if (!filled) { out.stage = 'username'; out.reason = 'username field would not hold a value: ' + (await bodyText(page)).slice(0, 140); return done(); }

    // X may require Continue; Enter works only when focus is inside the form
    const cont = page.getByRole('button', { name: /^continue$/i }).first();
    if (await cont.isVisible({ timeout: 2000 }).catch(() => false)) { await cont.click().catch(() => {}); }
    else { await page.keyboard.press('Enter'); }
    await sleep(4000);
    await dismissCookies(page);
    await step('after-username', page);

    let txt = await bodyText(page);
    if (/unusual activity|enter your phone number or email/i.test(txt)) {
      out.stage = 'challenge'; out.reason = 'unusual-activity gate: ' + txt.slice(0, 140); return done();
    }

    const pw = page.locator('input[name="password"], input[type="password"]').first();
    if (!(await pw.isVisible({ timeout: 9000 }).catch(() => false))) {
      out.stage = 'password'; out.reason = 'no password field: ' + txt.slice(0, 160); return done();
    }
    await pw.click(); await pw.fill(cred.password);
    await sleep(500);
    const cont2 = page.getByRole('button', { name: /^(log in|sign in|continue)$/i }).first();
    if (await cont2.isVisible({ timeout: 2000 }).catch(() => false)) await cont2.click().catch(() => {});
    else await page.keyboard.press('Enter');
    await sleep(8000);
    await step('after-password', page);

    txt = await bodyText(page);
    if (/verification code|authentication code|two-factor|confirm your identity|enter the code|check your (email|phone)/i.test(txt)) {
      const codeIn = page.locator('input[data-testid="ocfEnterTextTextInput"], input[autocomplete="one-time-code"], input[name="text"]').first();
      if (await codeIn.isVisible({ timeout: 6000 }).catch(() => false)) {
        if (totpRetry) {
          // what a human typo looks like: submit a wrong code, expect the error, then correct it
          await codeIn.click();
          await codeIn.fill(String((Number(totp()) + 1) % 1000000).padStart(6, '0'));
          await page.keyboard.press('Enter');
          await sleep(4000);
          const afterWrong = await bodyText(page);
          out.steps.push({ n: 'after-wrong-code', u: page.url(), t: afterWrong.slice(0, 140) });
          const again = page.locator('input[data-testid="ocfEnterTextTextInput"], input[autocomplete="one-time-code"], input[name="text"]').first();
          if (!(await again.isVisible({ timeout: 5000 }).catch(() => false))) {
            out.stage = 'totp'; out.reason = 'no retry field after a wrong code: ' + afterWrong.slice(0, 120); return done();
          }
          await again.click(); await again.fill(totp());
          await page.keyboard.press('Enter');
          await sleep(8000);
          await step('after-correct-code', page);
          txt = await bodyText(page);
        } else {
        await codeIn.click(); await codeIn.fill(totp());
        await page.keyboard.press('Enter');
        await sleep(8000);
        await step('after-totp', page);
        txt = await bodyText(page);
        if (wrongTotp) { out.stage = 'totp'; out.reason = 'wrong code outcome: ' + txt.slice(0, 120); return done(); }
        }
      } else { out.stage = 'totp'; out.reason = '2FA prompt but no code input: ' + txt.slice(0, 120); return done(); }
    }

    if (/confirm with face|confirm you.re a human|captcha|verify you are human|arkose/i.test(txt)) {
      out.stage = 'challenge'; out.reason = 'human challenge: ' + txt.slice(0, 140); return done();
    }
    if (/wrong password|incorrect|account suspended|locked|doesn.t exist|couldn.t find/i.test(txt)) {
      out.stage = 'error'; out.reason = txt.slice(0, 160); return done();
    }

    await page.goto('https://x.com/home', { waitUntil: 'domcontentloaded' });
    await sleep(6000);
    await step('home-after-login', page);
    out.url = page.url();
    out.ok = await homeRendered(page);
    out.stage = out.ok ? 'home' : 'error';
    if (!out.ok) out.reason = 'no timeline: ' + (await bodyText(page)).slice(0, 160);
    return done();
  } catch (e) {
    out.stage = 'exception'; out.reason = String(e).split('\n')[0].slice(0, 200); return done();
  }
})();
