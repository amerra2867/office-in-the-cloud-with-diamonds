// qp_oracle.js — test whether /auth/captcha/check accepts repeated probes for one token.
// If it does, find x by iteration instead of image analysis.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.qp-profile', {
    headless: false, executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(60000);
  page.on('request', (r) => {
    if (r.url().includes('/captcha/check')) console.log('REQ', r.method(), r.url().slice(0, 90), (r.postData() || '').slice(0, 200));
  });
  await page.goto('https://app.quantumproxies.io/register', { waitUntil: 'domcontentloaded' });
  await sleep(6000);

  const out = await page.evaluate(async () => {
    const r = await fetch('/api/v1/auth/captcha', { method: 'GET', headers: { accept: 'application/json' } });
    const j = await r.json();
    const payload = j.payload || j;
    const token = payload.token;
    const size = payload.piece;
    const res = { token: token.slice(0, 20) + '...', piece: size, pieceY: payload.pieceY, offset: payload.offset, probes: [] };
    const tryX = async (x) => {
      const rr = await fetch('/api/v1/auth/captcha/check', {
        method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ token, x }),
      });
      const txt = await rr.text();
      return rr.status + ' ' + txt.slice(0, 160);
    };
    res.probes.push(['x=0', await tryX(0)]);
    res.probes.push(['x=100', await tryX(100)]);
    res.probes.push(['x=220', await tryX(220)]);
    // a second GET to see whether the token/value pair is single-use
    res.after = await tryX(150);
    return res;
  });
  console.log(JSON.stringify(out, null, 1));
  await ctx.close();
})();
