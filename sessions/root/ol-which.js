// Check which Microsoft account each existing authenticated profile holds (read-only).
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(...a);
const txt = async (p) => (await p.evaluate(() => document.body.innerText).catch(() => '')).replace(/\n+/g, ' | ');
(async () => {
  const profiles = ['/home/isomux/.pw-hotmail', '/home/isomux/.ol-profile'];
  for (const dir of profiles) {
    log('=== PROFILE', dir);
    let ctx;
    try {
      ctx = await chromium.launchPersistentContext(dir, {
        headless: false, channel: 'chrome', viewport: null, timeout: 45000,
        proxy: { server: 'http://127.0.0.1:8899' },
        args: ['--no-first-run', '--no-default-browser-check'],
      });
      const p = ctx.pages()[0] || await ctx.newPage();
      p.setDefaultTimeout(30000);
      await p.goto('https://outlook.live.com/mail/0/inbox', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(e => log('GOTO_ERR', e.message));
      let t = '';
      for (let i = 0; i < 10; i++) { await p.waitForTimeout(5000); t = await txt(p); if (t.length > 150) break; }
      log('URL', p.url());
      log('TEXT', t.slice(0, 700));
      await p.screenshot({ path: `/tmp/prof-${dir.split('/').pop()}.png` });
      const c = await ctx.cookies();
      log('AUTH', c.filter(x => /MSPAuth|RPSSecAuth|ANON|NAP/.test(x.name)).map(x => x.name + '@' + x.domain).join(','));
    } catch (e) { log('ERR', e.message); }
    if (ctx) await ctx.close().catch(() => {});
  }
  log('DONE');
})();
