const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const gs = JSON.parse(fs.readFileSync('/home/isomux/identities/gotosocial.json', 'utf8'));
const HOST = 'https://' + gs.host;

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-gs', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' }
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(60000);
  p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 160)); });
  p.on('response', r => { const u = r.url(); if (/settings|api\/v1|assets|\.js/.test(u)) console.log('RESP', r.status(), u.slice(0, 110)); });

  await p.goto(HOST + '/auth/sign_in', { waitUntil: 'domcontentloaded' });
  await sleep(1200);
  const pre = await p.evaluate(() => document.body.innerText);
  console.log('PRE_LOGIN_HAS_LOGIN_LINK', /\bLogin\b/.test(pre));
  await p.fill('input[name="username"]', gs.email);
  await p.fill('input[name="password"]', gs.password);
  await Promise.all([p.waitForLoadState('domcontentloaded'), p.press('input[name="password"]', 'Enter')]);
  await sleep(3000);
  console.log('POST_LOGIN_URL', p.url());

  await p.goto(HOST + '/settings', { waitUntil: 'domcontentloaded' });
  await sleep(8000);
  console.log('URL', p.url());
  const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ');
  console.log('BODY', txt.slice(0, 500));
  const h1 = await p.evaluate(() => document.documentElement.outerHTML.length);
  console.log('HTML_LEN', h1);
  await p.screenshot({ path: '/home/isomux/gs-settings.png', fullPage: true });
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
