const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const gs = JSON.parse(fs.readFileSync('/home/isomux/identities/gotosocial.json', 'utf8'));
const HOST = 'https://' + gs.host;

// session cookie from the curl login jar
const jar = fs.readFileSync('/tmp/gs_token_jar.txt', 'utf8');
let sess = null;
for (const line of jar.split('\n')) {
  if (line.includes('gotosocial-')) {
    const parts = line.split('\t');
    sess = parts[parts.length - 1].trim();
  }
}
if (!sess) { console.error('NO SESSION COOKIE'); process.exit(1); }

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-gs', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' }
  });
  await ctx.addCookies([{ name: 'gotosocial-bar.rowanhexen.com', value: sess, domain: 'bar.rowanhexen.com', path: '/', httpOnly: true, secure: true }]);
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(60000);
  p.on('response', r => { const u = r.url(); if (u.includes('/api/')) console.log('API', r.request().method(), r.status(), u.replace(HOST, '').slice(0, 90)); });

  await p.goto(HOST + '/settings', { waitUntil: 'domcontentloaded' });
  await sleep(6000);
  console.log('URL', p.url());
  const body = (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ');
  console.log('BODY', body.slice(0, 600));
  const links = await p.evaluate(() => [...document.querySelectorAll('a')].map(a => a.getAttribute('href')).filter(h => h && h.startsWith('/')).slice(0, 40));
  console.log('LINKS', JSON.stringify(links));
  await p.screenshot({ path: '/home/isomux/gs-settings.png', fullPage: true });
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
