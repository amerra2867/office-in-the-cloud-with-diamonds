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

  await p.goto(HOST + '/auth/sign_in', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  const body0 = await p.evaluate(() => document.body.innerText);
  if (!/sign out|logout|settings/i.test(body0)) {
    await p.fill('input[name="username"]', gs.email);
    await p.fill('input[name="password"]', gs.password);
    await Promise.all([p.waitForLoadState('domcontentloaded'), p.press('input[name="password"]', 'Enter')]);
    await sleep(2500);
  }
  console.log('AFTER_LOGIN_URL', p.url());

  await p.goto(HOST + '/settings/applications', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const txt = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ');
  console.log('APPS_PAGE', txt.slice(0, 700));
  const links = await p.evaluate(() => [...document.querySelectorAll('a')].map(a => ({ t: (a.innerText || '').trim(), h: a.getAttribute('href') })).filter(x => x.t).slice(0, 30));
  console.log('LINKS', JSON.stringify(links).slice(0, 900));
  await p.screenshot({ path: '/home/isomux/gs-settings.png', fullPage: true });
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
