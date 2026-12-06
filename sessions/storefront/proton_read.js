// proton_read.js — open the nth/newest Proton conversation matching a text needle and print it.
//   node proton_read.js "<needle>" [--links]
// Prints SUBJ / FROM / DATE / BODY, then links if asked. Screenshot to /tmp/proton-read.png
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

const needle = (process.argv[2] || '').toLowerCase();
const wantLinks = process.argv.includes('--links');

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.proton-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(45000);
  // The office account is u/1; u/0 is a different (absent) user and the page
  // answers with the 'requires Javascript' shell. 16s is the working wait.
  await page.goto('https://mail.proton.me/u/1/inbox', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(16000);

  // this build tags each row as data-testid="message-item:<subject>"
  const items = page.locator('[data-testid^="message-item:"]');
  const n = await items.count();
  let target = -1;
  for (let i = 0; i < n; i++) {
    const t = (await items.nth(i).innerText().catch(() => '') || '').toLowerCase();
    if (!needle || t.includes(needle)) { target = i; break; }
  }
  if (target < 0) { console.log('NOT FOUND among ' + n + ' inbox rows'); await ctx.close(); return; }

  await items.nth(target).click();
  await page.waitForTimeout(7000);
  await page.screenshot({ path: '/tmp/proton-read.png' });

  // the message body renders inside a sandboxed iframe; read that frame's DOM
  let bodyText = '', links = [];
  for (const f of page.frames()) {
    if (f === page.mainFrame()) continue;
    const t = await f.evaluate(() => (document.body && document.body.innerText) || '').catch(() => '');
    if (t && t.length > (bodyText.length)) { bodyText = t; }
    const ls = await f.evaluate(() => [...document.querySelectorAll('a')].map(a => a.href).filter(h => h && !h.startsWith('mailto:'))).catch(() => []);
    if (ls.length) links = ls;
  }
  const info = await page.evaluate(() => {
    const grab = (sels) => { for (const s of sels) { const e = document.querySelector(s); if (e && (e.innerText || '').trim()) return (e.innerText || '').trim(); } return ''; };
    return {
      subject: grab(['[data-testid="message-header:subject"]', 'h1']),
      from: grab(['[data-testid="message-header:sender"]', '.message-header .sender']),
      date: grab(['[data-testid="message-header:date"]', '.message-header time']),
    };
  });
  info.body = bodyText.slice(0, 4000);
  info.links = links.slice(0, 12);
  console.log('SUBJ ' + info.subject);
  console.log('FROM ' + info.from);
  console.log('DATE ' + info.date);
  console.log('BODY ' + info.body.replace(/\n{2,}/g, '\n'));
  if (wantLinks) console.log('LINKS ' + JSON.stringify(info.links, null, 1));
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
