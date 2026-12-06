// Probe OWA variants with the now-authenticated Dario session.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const txt = async (p) => (await p.evaluate(() => document.body.innerText).catch(() => '')).replace(/\n+/g, ' | ');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-li-bought', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' }, args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    const targets = [
      ['CLASSIC_INBOX', 'https://outlook.live.com/mail/0/inbox?bO=1'],
      ['OWA_CLASSIC', 'https://outlook.live.com/owa/?bO=1'],
      ['MAILLIVE', 'https://mail.live.com/'],
      ['CLASSIC_ROOT', 'https://outlook.live.com/mail/0/?bO=1'],
    ];
    for (const [name, url] of targets) {
      await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(e => log(name, 'GOTO_ERR', e.message));
      let t = '';
      for (let i = 0; i < 10; i++) { await p.waitForTimeout(4000); t = await txt(p); if (t.length > 150) break; if (/microsoft\.com\/en-us\/microsoft-365/.test(p.url())) break; }
      log(name, 'URL', p.url());
      log(name, 'TEXT', t.slice(0, 300));
      await p.screenshot({ path: `/tmp/owa-${name}.png` });
    }
    const c = await ctx.cookies();
    log('AUTH', c.filter(x => /MSPAuth|RPSSecAuth|ANON|NAP|__Host-MSAAUTH/.test(x.name)).map(x => x.name + '@' + x.domain).join(','));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
