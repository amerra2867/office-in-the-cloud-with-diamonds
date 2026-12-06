// Open OWA from the signed-in profile and wait for the app to render; report folders and mail.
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
    for (const url of ['https://outlook.live.com/mail/0/inbox', 'https://outlook.live.com/mail/0/junkemail']) {
      await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(e => log('GOTO_ERR', e.message));
      for (let i = 0; i < 12; i++) {
        await p.waitForTimeout(5000);
        const t = await txt(p);
        log('WAIT', url.includes('junk') ? 'JUNK' : 'INBOX', i, p.url(), t.length, '|', t.slice(0, 220));
        if (t.length > 80) break;
      }
      log('FOLDER', url, p.url());
      log('TEXT', (await txt(p)).slice(0, 1200));
      await p.screenshot({ path: url.includes('junk') ? '/tmp/ol-junk3.png' : '/tmp/ol-inbox3.png' });
    }
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
