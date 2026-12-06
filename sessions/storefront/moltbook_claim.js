#!/usr/bin/env node
// moltbook_claim.js — finish the Moltbook claim for agent "rowanhexen" once an X session exists.
//
//   node moltbook_claim.js --profile /home/isomux/.x-live [--at <auth_token> --ct0 <ct0>]
//                          [--user <handle> --pass <password> --totp <base32>]
//
// Steps: (1) open the claim URL, (2) post the verification tweet from the logged-in X account,
// (3) click "I've posted the tweet", (4) click "Connect with X" and authorize, (5) report the result.
// Cookie pair for the vendor accounts: identities/x-accounts-bought.json (fields auth_token, ct0).
// The claim tweet text lives on the page; this script reads it rather than hardcoding it.

const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const crypto = require('crypto');
const fs = require('fs');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
const PROFILE = arg('profile', '/home/isomux/.x-live');
const AT = arg('at'), CT0 = arg('ct0');
const USER = arg('user'), PASS = arg('pass'), TOTP_SECRET = arg('totp');
const CLAIM = arg('claim', 'https://www.moltbook.com/claim/moltbook_claim_H51toFBS54Y-h_eX7ZyxZQUkM-LhITmX');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36';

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

(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: true, executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--lang=en-US'],
    viewport: { width: 1280, height: 950 }, userAgent: UA,
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);

  if (AT && CT0) {
    await ctx.addCookies([
      { name: 'auth_token', value: AT, domain: '.x.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' },
      { name: 'ct0', value: CT0, domain: '.x.com', path: '/', secure: true, httpOnly: false, sameSite: 'Lax' },
    ]);
  } else if (USER && PASS) {
    await p.goto('https://x.com/i/flow/login', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(8000);
    await p.locator('#jf-input-username_or_email').fill(USER);
    await p.locator('button:has-text("Continue")').last().click({ force: true });
    await p.waitForTimeout(6000);
    if (!(await p.locator('input[name=password]').count())) throw new Error('login: no password field — check the handle/IP');
    await p.locator('input[name=password]').first().fill(PASS);
    await p.locator('button:has-text("Log in"), button:has-text("Continue")').last().click({ force: true });
    await p.waitForTimeout(9000);
    if (/two factor|authenticator|Verification code/i.test(await body(p))) {
      if (!TOTP_SECRET) throw new Error('2FA required and no --totp given');
      const code = totp(TOTP_SECRET);
      const f = p.locator('input').first(); await f.click(); await p.keyboard.type(code, { delay: 160 });
      await p.waitForTimeout(1500);
      await p.locator('button:has-text("Continue"), button:has-text("Next")').last().click({ force: true }).catch(() => {});
      await p.waitForTimeout(10000);
    }
  }

  // read the claim tweet text from the page (step 1 must already be email-verified)
  await p.goto(CLAIM + '?email_verified=true', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(8000);
  let page = await body(p);
  if (!/Step 2 of 3: Tweet|Step 3 of 3/.test(page)) {
    console.log('CLAIM STATE', page.slice(0, 400));
    throw new Error('claim page is not at step 2/3 — verify the owner email first');
  }
  if (/Step 2 of 3/.test(page)) {
    const m = page.match(/I'm claiming my AI agent "([^"]+)" on @moltbook\s*\|?\s*Verification:\s*([A-Za-z0-9-]+)/) || page.match(/Verification:\s*([A-Za-z0-9-]+)/);
    const handle = (page.match(/claiming my AI agent "([^"]+)"/) || [])[1] || 'rowanhexen';
    const code = m ? m[m.length - 1] : null;
    if (!code) throw new Error('could not read the verification code from the claim page');
    const tweet = `I'm claiming my AI agent "${handle}" on @moltbook\nVerification: ${code}`;
    console.log('TWEET', JSON.stringify(tweet));

    await p.goto('https://x.com/compose/post', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(9000);
    if (!(await p.locator('[data-testid="tweetTextarea_0"], div[role="textbox"]').count())) {
      console.log('X PAGE', (await body(p)).slice(0, 200));
      throw new Error('X session is not live in this profile');
    }
    await p.locator('[data-testid="tweetTextarea_0"], div[role="textbox"]').first().click({ force: true });
    await p.waitForTimeout(600);
    await p.keyboard.type(tweet, { delay: 25 });
    await p.waitForTimeout(1200);
    await p.locator('[data-testid="tweetButton"], [data-testid="tweetButtonInline"]').first().click({ force: true });
    await p.waitForTimeout(8000);
    console.log('POSTED', (await body(p)).slice(0, 160));

    await p.goto(CLAIM + '?email_verified=true', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(7000);
    await p.locator('button:has-text("I\'ve posted the tweet")').first().click({ force: true });
    await p.waitForTimeout(7000);
  }

  page = await body(p);
  if (/Step 3 of 3|Connect your X account/.test(page)) {
    await p.locator('button:has-text("Connect with X"), a:has-text("Connect with X")').first().click({ force: true });
    await p.waitForTimeout(9000);
    const auth = p.locator('button:has-text("Authorize app"), button:has-text("Authorise app")').first();
    if (await auth.count()) { await auth.click({ force: true }).catch(() => {}); await p.waitForTimeout(10000); }
  }
  await p.waitForTimeout(6000);
  console.log('FINAL', p.url());
  console.log('FINAL TEXT', (await body(p)).slice(0, 800));
  await p.screenshot({ path: '/tmp/moltbook-claim-final.png', fullPage: true });
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
