// Probe Microsoft auth state: account portal, mail.live.com, old OWA, then cookie inventory.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const txt = async (p) => (await p.evaluate(() => document.body.innerText).catch(() => '')).replace(/\n+/g, ' | ');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-li-bought', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    const targets = [
      ['ACCOUNT', 'https://account.microsoft.com/'],
      ['MAILLIVE', 'https://mail.live.com/'],
      ['OWA', 'https://outlook.live.com/owa/'],
      ['MAIL0', 'https://outlook.live.com/mail/0/'],
    ];
    for (const [name, url] of targets) {
      await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(e => log(name, 'GOTO_ERR', e.message));
      await p.waitForTimeout(12000);
      log(name, 'URL', p.url());
      log(name, 'TEXT', (await txt(p)).slice(0, 300));
      await p.screenshot({ path: `/tmp/ol-probe-${name}.png` });
    }
    const c = await ctx.cookies();
    const by = {};
    for (const x of c) { if (/live\.com|microsoft|outlook|msn/.test(x.domain)) (by[x.domain] ||= []).push(x.name + (x.httpOnly ? '*' : '')); }
    log('COOKIES', JSON.stringify(by).slice(0, 1500));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
